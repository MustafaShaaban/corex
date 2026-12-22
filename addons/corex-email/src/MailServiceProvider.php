<?php

/**
 * @package Corex\Email
 */

declare(strict_types=1);

namespace Corex\Email;

defined('ABSPATH') || exit;

use Corex\Access\AbilityCheck;
use Corex\Access\SiteAdministration;
use Corex\Container\ContainerInterface;
use Corex\Email\Driver\MailDriver;
use Corex\Email\Driver\WpMailDriver;
use Corex\Email\Capture\CapturedEmailRepository;
use Corex\Email\Delivery\DeliveryPolicy;
use Corex\Email\Delivery\EmailAttemptRepository;
use Corex\Email\Delivery\MailOutcome;
use Corex\Email\Design\EmailBrandSource;
use Corex\Email\Design\EmailDesign;
use Corex\Email\Design\EmailFrame;
use Corex\Email\Design\ReplyComposer;
use Corex\Email\Design\SiteEmailBrand;
use Corex\Email\Design\SiteEmailDesign;
use Corex\Email\Design\StandardEmailDesign;
use Corex\Email\Log\EmailLogRepository;
use Corex\Email\Log\EmailLogStore;
use Corex\Email\Recipients\RecipientResolver;
use Corex\Email\Recipients\UserDirectory;
use Corex\Email\Recipients\WpUserDirectory;
use Corex\Email\Security\HeaderGuard;
use Corex\Email\Routing\EmailRouteDispatcher;
use Corex\Email\Routing\EmailRouteMessageFactory;
use Corex\Email\Routing\EmailRouteRepository;
use Corex\Email\Routing\EmailRouteService;
use Corex\Email\Studio\EmailDeliveryContextFactory;
use Corex\Email\Studio\EmailLayoutRepository;
use Corex\Email\Studio\EmailPartialRepository;
use Corex\Email\Studio\EmailStudioController;
use Corex\Email\Studio\EmailStudioSubmissionGateway;
use Corex\Email\Studio\EmailStudioRepositories;
use Corex\Email\Studio\EmailStudioService;
use Corex\Email\Studio\EmailStudioStore;
use Corex\Email\Studio\EmailTemplateRepository;
use Corex\Email\Studio\EmailTemplateCatalog;
use Corex\Email\Studio\EmailTemplateService;
use Corex\Email\Studio\EmailSampleValues;
use Corex\Email\Studio\EmailVariableCatalog;
use Corex\Email\Studio\WpEmailStudioStore;
use Corex\Email\Template\TemplateRegistry;
use Corex\Email\Template\TemplateRenderer;
use Corex\Email\Templates\ContactNotificationTemplate;
use Corex\Email\Queue\ActionSchedulerDispatcher;
use Corex\Email\Queue\CronMailDispatcher;
use Corex\Email\Queue\MailQueueDispatcher;
use Corex\Email\Queue\MailQueueGate;
use Corex\Email\Queue\QueuedMailer;
use Corex\Foundation\ServiceProvider;
use Corex\Mail\EmailLanguage;
use Corex\Mail\Mailer;
use Corex\Mail\RoutedMailer;
use Corex\Mail\MailTemplateCatalog;
use Corex\Mail\SubmissionEmailGateway;
use Corex\Support\BootLogger;
use Corex\Support\Config\ConfigInterface;
use Corex\Support\Config\FeatureFlags;
use Corex\Support\Options\LoadedOptions;

/**
 * Boots the mail engine: binds the headless cores (renderer, header guard, recipient
 * resolver) and the boundary (driver, log repository, user directory + the
 * MailService), binds the corex-core Mailer seam to this engine, and on the boot pass
 * registers the email-log CPT and the default templates.
 */
final class MailServiceProvider extends ServiceProvider
{
    /**
     * Holds the version of the Email Studio defaults a site has installed. Compared on `init` of
     * every request, so it is stored where WordPress loads it with the site's options.
     */
    public const STUDIO_DEFAULTS_OPTION = 'corex_email_studio_defaults_version';

    private const STUDIO_DEFAULTS_VERSION = '4';

    /** The defaults version from which a template's own From is sent (spec 120). */
    private const STUDIO_SENDERS_VERSION = '4';

    public function register(): void
    {
        $this->container->singleton(TemplateRegistry::class);
        $this->container->singleton(HeaderGuard::class);
        $this->container->singleton(DeliveryPolicy::class);

        $this->container->singleton(WpEmailStudioStore::class);
        $this->container->singleton(
            EmailStudioStore::class,
            static fn (ContainerInterface $c): EmailStudioStore => $c->make(WpEmailStudioStore::class),
        );
        $this->container->singleton(EmailTemplateRepository::class);
        $this->container->singleton(EmailTemplateCatalog::class);
        $this->container->singleton(
            MailTemplateCatalog::class,
            static fn (ContainerInterface $c): MailTemplateCatalog => $c->make(EmailTemplateCatalog::class),
        );
        $this->container->singleton(EmailLayoutRepository::class);
        $this->container->singleton(EmailPartialRepository::class);
        $this->container->singleton(CapturedEmailRepository::class);
        $this->container->singleton(EmailAttemptRepository::class);
        $this->container->singleton(EmailRouteRepository::class);
        // Every variable a template can use, by the emails that supply it (spec 120).
        $this->container->singleton(
            EmailVariableCatalog::class,
            static function (ContainerInterface $c): EmailVariableCatalog {
                $defaults = self::defaultMailConfig();
                $schema = $c->make(ConfigInterface::class)->get('mail.variables', $defaults['variables'] ?? []);

                // Another plugin may declare variables of its own: the forms engine declares the
                // email variables developers register for flow emails (spec 122, FR-023). They are
                // registered on `init`, and this catalog is built before it, so the list is asked
                // for when a template is first checked or drawn.
                return new EmailVariableCatalog(static function () use ($schema): array {
                    $declared = apply_filters('corex_email_variable_schema', is_array($schema) ? $schema : []);

                    return is_array($declared) ? $declared : [];
                });
            },
        );
        $this->container->singleton(EmailSampleValues::class);
        $this->container->singleton(
            EmailTemplateService::class,
            static fn (ContainerInterface $c): EmailTemplateService => new EmailTemplateService(
                $c->make(EmailVariableCatalog::class),
                $c->make(EmailPartialRepository::class),
                $c->make(EmailFrame::class),
                $c->make(EmailLanguage::class),
                $c->make(\Corex\Email\Security\AddressGuard::class),
            ),
        );

        // What an email is drawn from, and in. One design and one source of the site's brand,
        // for every email that is drawn through them (spec 106): a reply first.
        $this->container->singleton(SiteEmailBrand::class);
        $this->container->singleton(
            EmailBrandSource::class,
            static fn (ContainerInterface $c): SiteEmailBrand => $c->make(SiteEmailBrand::class),
        );
        // The site's own design where it gives one that works, the standard one otherwise.
        $this->container->singleton(StandardEmailDesign::class);
        $this->container->singleton(SiteEmailDesign::class);
        $this->container->singleton(
            EmailDesign::class,
            static fn (ContainerInterface $c): SiteEmailDesign => $c->make(SiteEmailDesign::class),
        );
        $this->container->singleton(ReplyComposer::class);

        // The one frame every email CoreX draws is in (spec 120). The brand is asked for when an
        // email is drawn, never when the frame is made: the container can make it during
        // `plugins_loaded`, before WordPress knows which way the site's text runs (DECISIONS #351).
        $this->container->singleton(
            EmailFrame::class,
            static fn (ContainerInterface $c): EmailFrame => new EmailFrame(
                $c->make(EmailDesign::class),
                $c->make(EmailBrandSource::class),
                static fn (): string => (string) get_privacy_policy_url(),
                $c->make(EmailLanguage::class),
            ),
        );

        $this->container->singleton(
            TemplateRenderer::class,
            static fn (ContainerInterface $c): TemplateRenderer => new TemplateRenderer(
                $c->make(EmailFrame::class),
                $c->make(EmailLanguage::class),
            ),
        );

        $this->container->singleton(UserDirectory::class, WpUserDirectory::class);

        $this->container->singleton(
            RecipientResolver::class,
            static fn (ContainerInterface $c): RecipientResolver => new RecipientResolver($c->make(UserDirectory::class)),
        );

        $this->container->singleton(
            MailDriver::class,
            static fn (ContainerInterface $c): MailDriver => new WpMailDriver($c->make(ConfigInterface::class)),
        );

        // EmailLogRepository autowires its data-layer dependencies (field driver, hydrator, executor).
        $this->container->singleton(EmailLogStore::class, EmailLogRepository::class);

        $this->container->singleton(
            MailService::class,
            static fn (ContainerInterface $c): MailService => new MailService(
                $c->make(MailDriver::class),
                $c->make(EmailLogStore::class),
                $c->make(HeaderGuard::class),
                $c->make(BootLogger::class),
                $c->make(\Corex\Mail\Capture\MailGate::class),
                $c->make(\Corex\Mail\Capture\MailPath::class),
            ),
        );

        $this->container->singleton(
            \Corex\Email\Capture\CaptureRetention::class,
            static fn (ContainerInterface $c): \Corex\Email\Capture\CaptureRetention =>
                new \Corex\Email\Capture\CaptureRetention(
                    $c->make(WpEmailStudioStore::class),
                    $c->make(\Corex\Email\Log\WpEmailLogPruning::class),
                    $c->make(BootLogger::class),
                ),
        );

        // The gate asks the provider question as Email Studio asks it (spec 113, FR-011).
        $this->container->singleton(
            \Corex\Mail\Capture\MailProviderCheck::class,
            static fn (ContainerInterface $c): \Corex\Mail\Capture\MailProviderCheck =>
                $c->make(\Corex\Email\Studio\EmailDeliveryContextFactory::class),
        );

        // What the mail gate captures or holds is kept in Email Studio's capture log (spec 113).
        $this->container->singleton(
            \Corex\Mail\Capture\MailCaptureStore::class,
            static fn (ContainerInterface $c): \Corex\Mail\Capture\MailCaptureStore =>
                new \Corex\Email\Capture\CaptureStoreAdapter($c->make(CapturedEmailRepository::class)),
        );

        // The immediate engine (sends inline). The queue worker also uses this.
        $this->container->singleton(
            RequestMailer::class,
            static fn (ContainerInterface $c): RequestMailer => new RequestMailer(
                $c->make(TemplateRegistry::class),
                $c->make(TemplateRenderer::class),
                $c->make(RecipientResolver::class),
                $c->make(MailService::class),
                \Corex\Mail\MessageId::hostOf((string) home_url('/')),
                $c->make(\Corex\Mail\Capture\MailPath::class),
            ),
        );

        $this->container->singleton(
            MailQueueDispatcher::class,
            static function (ContainerInterface $c): MailQueueDispatcher {
                $actionScheduler = new ActionSchedulerDispatcher($c->make(RequestMailer::class));

                return $actionScheduler->available()
                    ? $actionScheduler
                    : new CronMailDispatcher($c->make(RequestMailer::class));
            },
        );

        // The corex-core Mailer seam → the queued decorator (detect-and-defer for Forms,
        // etc.). It queues only when the mail_queue flag is on, through Action Scheduler
        // where that is installed and WP-Cron where it is not; otherwise it sends inline.
        $this->container->singleton(
            Mailer::class,
            static fn (ContainerInterface $c): Mailer => new QueuedMailer(
                $c->make(RequestMailer::class),
                new MailQueueGate($c->make(FeatureFlags::class)),
                $c->make(MailQueueDispatcher::class),
            ),
        );

        $this->container->singleton(
            EmailStudioService::class,
            static function (ContainerInterface $c): EmailStudioService {
                return new EmailStudioService(
                    $c->make(DeliveryPolicy::class),
                    $c->make(CapturedEmailRepository::class),
                    $c->make(EmailAttemptRepository::class),
                    $c->make(MailDriver::class),
                    $c->make(EmailTemplateService::class),
                    'wp-mail',
                    $c->make(\Corex\Events\EventDispatcher::class),
                    \Corex\Mail\MessageId::hostOf((string) home_url('/')),
                    $c->make(\Corex\Mail\Capture\MailPath::class),
                    $c->make(\Corex\Mail\Capture\MailHold::class),
                    $c->make(HeaderGuard::class),
                );
            },
        );
        $this->container->singleton(
            EmailRouteService::class,
            static fn (ContainerInterface $c): EmailRouteService => new EmailRouteService(
                $c->make(EmailRouteRepository::class),
                new EmailRouteDispatcher(
                    new EmailRouteMessageFactory(
                        $c->make(EmailTemplateRepository::class),
                        $c->make(EmailTemplateService::class),
                        $c->make(EmailLayoutRepository::class),
                    ),
                    $c->make(EmailStudioService::class),
                    $c->make(\Corex\Email\Studio\EmailDeliveryContextFactory::class),
                ),
            ),
        );
        $this->container->singleton(
            RoutedMailer::class,
            static fn (ContainerInterface $c): RoutedMailer => $c->make(EmailRouteService::class),
        );
        $this->container->singleton(EmailStudioRepositories::class);
        // The templates CoreX ships, and the ones CoreX code sends by slug (spec 120).
        $this->container->singleton(\Corex\Email\Studio\DefaultEmailTemplates::class);
        $this->container->singleton(
            \Corex\Email\Studio\EmailTemplateWarnings::class,
            static fn (ContainerInterface $c): \Corex\Email\Studio\EmailTemplateWarnings => new \Corex\Email\Studio\EmailTemplateWarnings(
                $c->make(EmailTemplateService::class),
                $c->make(\Corex\Email\Studio\DefaultEmailTemplates::class),
                $c->make(EmailRouteRepository::class),
                // Bound by corex-forms, whose flows bind templates; asked only where it is active.
                $c->has(\Corex\Mail\MailTemplateUsage::class) ? $c->make(\Corex\Mail\MailTemplateUsage::class) : null,
            ),
        );
        $this->container->singleton(\Corex\Email\Studio\EmailTemplatePreview::class);
        $this->container->singleton(
            \Corex\Mail\DesignedEmails::class,
            static fn (ContainerInterface $c): \Corex\Mail\DesignedEmails => new \Corex\Email\Studio\StudioDesignedEmails(
                $c->make(EmailStudioRepositories::class),
                $c->make(EmailTemplateService::class),
                $c->make(\Corex\Email\Studio\DefaultEmailTemplates::class),
                $c->make(MailService::class),
                $c->make(\Corex\Mail\Capture\MailPath::class),
                $c->make(\Corex\Events\EventDispatcher::class),
                // corex-config keeps the activity log; without it, the failure is still announced.
                $c->has(\Corex\Activity\ActivityRepository::class) ? $c->make(\Corex\Activity\ActivityService::class) : null,
            ),
        );
        $this->container->singleton(EmailStudioSubmissionGateway::class);
        $this->container->singleton(
            SubmissionEmailGateway::class,
            static fn (ContainerInterface $c): EmailStudioSubmissionGateway => $c->make(EmailStudioSubmissionGateway::class),
        );
        // What a deleted submission's emails leave behind here goes with it (spec 105).
        $this->container->singleton(
            \Corex\Mail\SubmissionEmailRecords::class,
            static fn (ContainerInterface $c): \Corex\Email\Studio\EmailStudioSubmissionRecords =>
                new \Corex\Email\Studio\EmailStudioSubmissionRecords($c->make(WpEmailStudioStore::class)),
        );
        // Built here rather than wired by type, because who administers the site is answered by
        // corex-config, which may not be there (Principle IX).
        $this->container->singleton(
            EmailStudioController::class,
            static fn (ContainerInterface $c): EmailStudioController => new EmailStudioController(
                $c->make(EmailStudioRepositories::class),
                $c->make(EmailStudioService::class),
                $c->make(EmailTemplateService::class),
                $c->make(EmailDeliveryContextFactory::class),
                $c->make(MailOutcome::class),
                $c->make(AbilityCheck::class),
                $c->has(SiteAdministration::class) ? $c->make(SiteAdministration::class) : null,
                // Spec 120: the preview and test send, the defaults' reset, the save warnings.
                preview: $c->make(\Corex\Email\Studio\EmailTemplatePreview::class),
                defaults: $c->make(\Corex\Email\Studio\DefaultEmailTemplates::class),
                warnings: $c->make(\Corex\Email\Studio\EmailTemplateWarnings::class),
            ),
        );
    }

    public function boot(): void
    {
        add_action('init', [$this, 'registerEmailLogPostType']);
        add_action('init', [$this, 'registerEmailStudio']);
        add_action('rest_api_init', [$this, 'registerEmailStudioRoutes']);
        $this->container->make(LoadedOptions::class)->register(self::STUDIO_DEFAULTS_OPTION, '');
        $this->container->make(LoadedOptions::class)->register(\Corex\Email\Studio\DefaultEmailTemplates::STATE_OPTION, '');
        $this->container->make(LoadedOptions::class)->register(\Corex\Email\Studio\DefaultEmailTemplates::INSTALLED_OPTION, []);

        $this->container->make(TemplateRegistry::class)->register(
            $this->container->make(ContactNotificationTemplate::class),
        );
        $this->container->make(TemplateRegistry::class)->register(
            $this->container->make(\Corex\Email\Templates\FormNotificationTemplate::class),
        );

        // Hook the queue worker LAZILY. Resolving the dispatcher here (plugins_loaded)
        // would eagerly build the mail stack (RequestMailer → TemplateRenderer → EmailFrame
        // → the site's design) and load the `corex` textdomain before `init`, the
        // "translation triggered too early" notice. The handler resolves the dispatcher
        // only when a queued send actually fires (during queue processing, after init).
        add_action(MailQueueDispatcher::HOOK, [$this, 'runQueuedSend'], 10, 1);

        // Captured and held emails are deleted after their 30 days (spec 113, FR-020), the mail log
        // and delivery records after their 180 (DECISIONS #794).
        $this->container->make(\Corex\Email\Capture\CaptureRetention::class)->register();
    }

    /**
     * Process one queued mail send, through whichever dispatcher is bound. Resolves it
     * lazily so boot never builds the mail stack.
     *
     * @param array<string,mixed> $payload
     */
    public function runQueuedSend(array $payload): void
    {
        $this->container->make(MailQueueDispatcher::class)->handle($payload);
    }

    /**
     * The non-public audit store for email sends.
     */
    public function registerEmailLogPostType(): void
    {
        register_post_type('corex_email_log', [
            'label'           => __('Email Log', 'corex'),
            'public'          => false,
            'show_ui'         => false,
            'supports'        => ['title'],
            'capability_type' => 'post',
        ]);
    }

    /**
     * Register private Studio persistence and idempotently install the layouts, partials and
     * templates CoreX ships.
     */
    public function registerEmailStudio(): void
    {
        $this->container->make(WpEmailStudioStore::class)->registerPostType();
        $templates = $this->container->make(\Corex\Email\Studio\DefaultEmailTemplates::class);
        $installedVersion = (string) get_option(self::STUDIO_DEFAULTS_OPTION, '');
        if ($installedVersion === self::STUDIO_DEFAULTS_VERSION && $templates->installed()) {
            return;
        }

        // What is stored here is named, and in three partials worded, by CoreX, and the words go
        // out in the site's emails. They are written in the site's language, not in that of
        // whoever's request happens to be the first to reach `init` (DECISIONS #362).
        // A site that had Email Studio before spec 120 never sent a template's From: its
        // templates keep the site's sender until they are saved again (DECISIONS #453, amended
        // 2026-11-11). Before the defaults go in, which use their own.
        if ($installedVersion !== '' && version_compare($installedVersion, self::STUDIO_SENDERS_VERSION, '<')) {
            $this->container->make(EmailTemplateRepository::class)->keepSiteSender();
        }

        $this->container->make(EmailLanguage::class)->during(function () use ($templates, $installedVersion): void {
            $now = new \DateTimeImmutable('now');
            $this->container->make(EmailLayoutRepository::class)->installDefaults(
                class_exists('WooCommerce'),
                get_current_user_id(),
                $now,
            );
            $this->container->make(EmailPartialRepository::class)->installDefaults(get_current_user_id(), $now);
            // Active on a site that had no Email Studio defaults before; drafts on one upgraded
            // to this release, so that nothing it sends changes (spec 120, story 4).
            $templates->install($installedVersion === '', self::templateAuthor(), $now);
        });
        LoadedOptions::store(self::STUDIO_DEFAULTS_OPTION, self::STUDIO_DEFAULTS_VERSION);
    }

    /**
     * Who a shipped template is recorded as made by: whoever is signed in, otherwise the site's
     * first administrator. `init` can run with nobody signed in, and a template needs a person.
     */
    private static function templateAuthor(): int
    {
        $current = get_current_user_id();
        if ($current > 0) {
            return $current;
        }
        $administrators = get_users(['role' => 'administrator', 'number' => 1, 'orderby' => 'ID', 'order' => 'ASC', 'fields' => 'ID']);

        return max(1, (int) ($administrators[0] ?? 1));
    }

    public function registerEmailStudioRoutes(): void
    {
        $this->container->make(EmailStudioController::class)->register();
    }

    /** @return array<string,mixed> */
    private static function defaultMailConfig(): array
    {
        $defaults = require dirname(__DIR__) . '/config/mail.php';

        return is_array($defaults) ? $defaults : [];
    }
}
