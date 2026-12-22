<?php

/**
 * @package Corex\Forms
 */

declare(strict_types=1);

namespace Corex\Forms;

defined('ABSPATH') || exit;

use Corex\Blocks\BlockMap;
use Corex\Blocks\DynamicBlockRegistrar;
use Corex\Container\ContainerInterface;
use Corex\Events\ListenerProvider;
use Corex\Foundation\ServiceProvider;
use Corex\Forms\Block\FormBlockRenderer;
use Corex\Forms\Block\FlowBlockRenderer;
use Corex\Forms\Block\ProtectedFormRegistry;
use Corex\Forms\Block\SiteModeNotice;
use Corex\Forms\Catalog\FormCatalog;
use Corex\Forms\Catalog\SubmissionCounts;
use Corex\Forms\Forms\ContactForm;
use Corex\Forms\Flow\FlowRepository;
use Corex\Forms\Flow\FlowService;
use Corex\Forms\Flow\FlowStore;
use Corex\Forms\Flow\FlowActionRegistry;
use Corex\Forms\Flow\FlowBehaviorRegistries;
use Corex\Forms\Flow\FlowController;
use Corex\Forms\Flow\FlowControllerServices;
use Corex\Forms\Flow\FlowConfigurationValidator;
use Corex\Forms\Flow\FlowExtensionCatalog;
use Corex\Forms\Flow\FlowRestGateway;
use Corex\Forms\Flow\FlowRestMapper;
use Corex\Forms\Flow\FlowRestInputMapper;
use Corex\Forms\Flow\FlowRestPresenter;
use Corex\Forms\Flow\EmailVariableRegistry;
use Corex\Forms\Flow\WpFlowStore;
use Corex\Forms\Listeners\SendEmailListener;
use Corex\Forms\Listeners\StoreSubmissionListener;
use Corex\Forms\Schema\SchemaResolver;
use Corex\Forms\Schema\FieldTypeRegistry;
use Corex\Forms\Routing\AssignedAccess;
use Corex\Forms\Routing\AssigneeResolver;
use Corex\Forms\Routing\FlowOwnerUpgrade;
use Corex\Forms\Routing\RoutedRecipients;
use Corex\Forms\Routing\RoutingDirectory;
use Corex\Forms\Routing\RoutingOwnerLabel;
use Corex\Forms\Routing\RoutingPreview;
use Corex\Forms\Routing\RoutingService;
use Corex\Forms\Routing\RoutingTargetRegistry;
use Corex\Forms\Routing\Teams\TeamController;
use Corex\Forms\Routing\Teams\TeamService;
use Corex\Forms\Routing\Teams\TeamStore;
use Corex\Forms\Routing\Teams\WpTeamStore;
use Corex\Forms\Routing\WpRoutingDirectory;
use Corex\Forms\Flow\EmailVariableValues;
use Corex\Forms\Flow\FlowExtensionHooks;
use Corex\Forms\Flow\FlowNoticeText;
use Corex\Forms\Flow\FlowResponseCounter;
use Corex\Forms\Flow\FlowStatusResolver;
use Corex\Forms\Submission\PageReference;
use Corex\Forms\Submission\Stages\ActionsStage;
use Corex\Forms\Submission\FormSubmissionService;
use Corex\Forms\Submission\FormSubmissionPipeline;
use Corex\Forms\Submission\FlowEmailSender;
use Corex\Forms\Submission\NotificationDispatcher;
use Corex\Forms\Submission\FlowEmailAddressResolver;
use Corex\Forms\Submission\FormChallengeContextFactory;
use Corex\Forms\Submission\FlowSchemaFactory;
use Corex\Forms\Submission\FlowTestService;
use Corex\Forms\Submission\FlowSubmissionController;
use Corex\Forms\Submission\FlowVisitorSubmissionService;
use Corex\Forms\Submission\FormSubmittedEvent;
use Corex\Forms\Submission\FormsListController;
use Corex\Forms\Submission\SubmissionChallenge;
use Corex\Forms\Submission\SubmissionRepository;
use Corex\Forms\Submission\SubmitController;
use Corex\Forms\Submission\Stages\EmailStage;
use Corex\Forms\Submission\Stages\InboxStage;
use Corex\Forms\Submission\Stages\ProtectionStage;
use Corex\Forms\Submission\Stages\RoutingStage;
use Corex\Forms\Submission\Stages\StorageStage;
use Corex\Forms\Submission\Stages\TimelineStage;
use Corex\Forms\Submission\Stages\ValidationStage;
use Corex\Forms\Validation\RuleRegistry;
use Corex\Forms\Validation\Validator;
use Corex\Forms\Success\SuccessStateRegistry;
use Corex\Support\BootLogger;
use Corex\Support\Config\ConfigInterface;
use Corex\Http\ClientAddress;
use Corex\Mail\EmailLanguage;
use Corex\Mail\Mailer;
use Corex\Mail\RoutedMailer;
use Corex\Mail\MailTemplateCatalog;
use Corex\Security\ChallengeSettings;
use Corex\Security\ChallengeVerifier;
use Corex\Security\Upload\AttachmentStorage;
use Corex\Security\Upload\AttachmentStore;
use Corex\Security\Upload\UploadValidator;
use Throwable;

/**
 * Boots the forms engine: binds the headless cores (schema resolver, validator,
 * rule registry) and the submission lifecycle (registry, service, repository,
 * listeners, controller), then on the boot pass wires the WordPress boundary —
 * the registered forms, their listeners, the submission CPT, and the REST route.
 */
final class FormsServiceProvider extends ServiceProvider
{
    /**
     * What a form may accept when its own field does not narrow it (spec 081).
     *
     * Documents and images, nothing executable. A framework whose default upload policy accepted
     * whatever the server's mime map allowed would be handing every site a file-drop endpoint it
     * did not ask for, and the first person to notice would be whoever found the webshell.
     *
     * @var array<string,list<string>>
     */
    private const UPLOAD_TYPES = [
        'application/pdf' => ['pdf'],
        'image/jpeg' => ['jpg', 'jpeg'],
        'image/png' => ['png'],
        'image/webp' => ['webp'],
        'application/msword' => ['doc'],
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document' => ['docx'],
    ];

    /** 10 MB. A field's `max_size:` can ask for less, not for more: the store checks this one. */
    private const UPLOAD_MAX_BYTES = 10 * 1024 * 1024;

    public function register(): void
    {
        $this->container->singleton(RuleRegistry::class);
        $this->container->singleton(FieldTypeRegistry::class);
        $this->container->singleton(RoutingService::class);
        $this->container->singleton(FlowActionRegistry::class);
        $this->container->singleton(EmailVariableRegistry::class);
        $this->container->singleton(SuccessStateRegistry::class);
        $this->container->singleton(FlowBehaviorRegistries::class);
        // Routing to people (spec 122): teams, the site's directory, and who a target assigns.
        $this->container->singleton(RoutingTargetRegistry::class);
        $this->container->singleton(WpTeamStore::class);
        $this->container->singleton(TeamStore::class, static fn (ContainerInterface $c): TeamStore => $c->make(WpTeamStore::class));
        $this->container->singleton(TeamService::class);
        $this->container->singleton(WpRoutingDirectory::class);
        $this->container->singleton(RoutingDirectory::class, static fn (ContainerInterface $c): RoutingDirectory => $c->make(WpRoutingDirectory::class));
        $this->container->singleton(AssigneeResolver::class);
        $this->container->singleton(RoutedRecipients::class);
        $this->container->singleton(RoutingOwnerLabel::class);
        $this->container->singleton(RoutingPreview::class);
        $this->container->singleton(TeamController::class);
        $this->container->singleton(AssignedAccess::class);
        $this->container->singleton(FlowOwnerUpgrade::class);
        $this->container->singleton(FlowExtensionHooks::class);
        $this->container->singleton(EmailVariableValues::class);
        $this->container->singleton(PageReference::class);
        $this->container->singleton(FlowNoticeText::class);
        $this->container->singleton(FlowResponseCounter::class, static fn (ContainerInterface $c): FlowResponseCounter => $c->make(SubmissionRepository::class));
        $this->container->singleton(FlowStatusResolver::class);
        $this->container->singleton(
            FlowExtensionCatalog::class,
            static fn (ContainerInterface $c): FlowExtensionCatalog => new FlowExtensionCatalog(
                $c->make(FieldTypeRegistry::class),
                $c->make(RuleRegistry::class),
                $c->make(FlowBehaviorRegistries::class),
                $c->make(RoutingTargetRegistry::class),
                $c->make(RoutingDirectory::class),
                $c->make(TeamService::class),
                $c->has(MailTemplateCatalog::class) ? $c->make(MailTemplateCatalog::class) : null,
            ),
        );
        $this->container->singleton(FlowRestGateway::class);
        $this->container->singleton(FlowRestInputMapper::class);
        $this->container->singleton(FlowRestPresenter::class);
        $this->container->singleton(FlowRestMapper::class);
        $this->container->singleton(WpFlowStore::class);
        $this->container->singleton(
            FlowStore::class,
            static fn (ContainerInterface $c): FlowStore => $c->make(WpFlowStore::class),
        );
        $this->container->singleton(FlowRepository::class);
        $this->container->singleton(
            FlowConfigurationValidator::class,
            static fn (ContainerInterface $c): FlowConfigurationValidator => new FlowConfigurationValidator(
                $c->make(FieldTypeRegistry::class),
                $c->make(RuleRegistry::class),
                $c->make(SuccessStateRegistry::class),
                $c->has(MailTemplateCatalog::class) ? $c->make(MailTemplateCatalog::class) : null,
                $c->make(FlowActionRegistry::class),
                $c->make(EmailVariableRegistry::class),
            ),
        );
        // The emails a new flow starts with, where CoreX Mail ships them (spec 120).
        $this->container->singleton(
            \Corex\Forms\Flow\DefaultFlowEmails::class,
            static fn (ContainerInterface $c): \Corex\Forms\Flow\DefaultFlowEmails => new \Corex\Forms\Flow\DefaultFlowEmails(
                $c->has(MailTemplateCatalog::class) ? $c->make(MailTemplateCatalog::class) : null,
            ),
        );
        // Which templates a flow binds, for Email Studio's warnings (spec 120).
        $this->container->singleton(
            \Corex\Mail\MailTemplateUsage::class,
            static fn (ContainerInterface $c): \Corex\Mail\MailTemplateUsage => $c->make(\Corex\Forms\Flow\FlowTemplateUsage::class),
        );
        $this->container->singleton(
            FlowService::class,
            static fn (ContainerInterface $c): FlowService => new FlowService(
                $c->make(FlowRepository::class),
                $c->make(FlowConfigurationValidator::class),
                $c->make(FlowNoticeText::class),
                $c->make(FlowStatusResolver::class),
                $c->make(\Corex\Forms\Flow\DefaultFlowEmails::class),
            ),
        );
        $this->container->singleton(FlowControllerServices::class);
        $this->container->singleton(FlowController::class);

        $this->container->singleton(
            SchemaResolver::class,
            static fn (ContainerInterface $c): SchemaResolver => new SchemaResolver($c->make(RuleRegistry::class)),
        );

        $this->container->singleton(
            Validator::class,
            static fn (ContainerInterface $c): Validator => new Validator($c->make(RuleRegistry::class)),
        );

        // Submission lifecycle — autowired from the bindings above plus the core
        // event seam, data layer, and middleware pipeline.
        $this->container->singleton(FormRegistry::class);

        // The one list of every form CoreX knows about, whatever its source (spec 074, FR-1).
        // Bound here rather than in corex-config because both of its inputs live in this plugin;
        // the submission counter is optional, so a consumer that has none still gets a catalog —
        // it just reports each count as unavailable rather than inventing a zero.
        $this->container->singleton(
            FormCatalog::class,
            static fn (ContainerInterface $c): FormCatalog => new FormCatalog(
                $c->make(FlowRepository::class),
                $c->make(FormRegistry::class),
                $c->has(SubmissionCounts::class) ? $c->make(SubmissionCounts::class) : null,
            ),
        );

        $this->container->singleton(SubmissionRepository::class);
        $this->container->singleton(FlowSchemaFactory::class);
        $this->container->singleton(FlowEmailAddressResolver::class);
        $this->container->singleton(ValidationStage::class);
        $this->container->singleton(
            FormChallengeContextFactory::class,
            static fn (ContainerInterface $c): FormChallengeContextFactory => new FormChallengeContextFactory(
                new ChallengeSettings($c->make(ConfigInterface::class)),
                $c->make(ClientAddress::class),
            ),
        );
        // The verifier is the captcha add-on's, and the add-on is optional: without it a form is
        // guarded by the trap field and the check answers "not configured" (Principle IX).
        $this->container->singleton(
            SubmissionChallenge::class,
            static fn (ContainerInterface $c): SubmissionChallenge => new SubmissionChallenge(
                $c->has(ChallengeVerifier::class) ? $c->make(ChallengeVerifier::class) : null,
                $c->make(FormChallengeContextFactory::class),
            ),
        );
        $this->container->singleton(ProtectionStage::class);
        $this->container->singleton(StorageStage::class);
        $this->container->singleton(RoutingStage::class);
        // Works out a flow email's recipients again for the inbox's resend (spec 112, FR-032a).
        $this->container->singleton(
            \Corex\Mail\SubmissionEmailRecipients::class,
            static fn (ContainerInterface $c): \Corex\Forms\Submission\FlowSubmissionEmailRecipients =>
                $c->make(\Corex\Forms\Submission\FlowSubmissionEmailRecipients::class),
        );
        $this->container->singleton(
            FlowEmailSender::class,
            static fn (ContainerInterface $c): FlowEmailSender => new FlowEmailSender(
                $c->has(RoutedMailer::class) ? $c->make(RoutedMailer::class) : null,
                $c->make(FlowEmailAddressResolver::class),
            ),
        );
        // The shared detect-and-defer ladder: its optional mailers are resolved conditionally so a
        // site without CoreX Mail still reaches the wp_mail() floor (FR-017).
        $this->container->singleton(
            NotificationDispatcher::class,
            static fn (ContainerInterface $c): NotificationDispatcher => new NotificationDispatcher(
                $c->make(EmailLanguage::class),
                $c->has(RoutedMailer::class) ? $c->make(RoutedMailer::class) : null,
                $c->has(Mailer::class) ? $c->make(Mailer::class) : null,
                $c->make(\Corex\Mail\Capture\MailPath::class),
            ),
        );
        $this->container->singleton(
            EmailStage::class,
            static fn (ContainerInterface $c): EmailStage => new EmailStage(
                $c->make(FlowEmailSender::class),
                $c->make(SubmissionRepository::class),
                $c->make(NotificationDispatcher::class),
                $c->make(FlowEmailAddressResolver::class),
                $c->make(\Corex\Forms\Flow\EmailVariableValues::class),
                // corex-config's inbox, where a stored submission is read (spec 120).
                $c->has(\Corex\Mail\SubmissionAddress::class) ? $c->make(\Corex\Mail\SubmissionAddress::class) : null,
            ),
        );
        $this->container->singleton(InboxStage::class);
        $this->container->singleton(TimelineStage::class);
        $this->container->singleton(ActionsStage::class);
        $this->container->singleton(
            FormSubmissionPipeline::class,
            static fn (ContainerInterface $c): FormSubmissionPipeline => new FormSubmissionPipeline(
                [
                    $c->make(ValidationStage::class),
                    $c->make(ProtectionStage::class),
                    $c->make(StorageStage::class),
                    $c->make(RoutingStage::class),
                    // The assignment and the routing timeline come before the emails, so an email
                    // that cannot be sent never leaves a submission assigned to nobody (FR-008).
                    $c->make(InboxStage::class),
                    $c->make(TimelineStage::class),
                    $c->make(EmailStage::class),
                    // Last: an action sees what was kept and cannot stop any of it (spec 122, FR-022).
                    $c->make(ActionsStage::class),
                ],
                // A failed email is recorded and the actions still run (spec 122, FR-022).
                continueAfterFailure: ['email'],
            ),
        );
        $this->container->singleton(FlowTestService::class);
        $this->container->singleton(FlowVisitorSubmissionService::class);
        $this->container->singleton(FlowSubmissionController::class);
        // The submission persistence seam (spec 045): the post-meta repository is the default driver.
        $this->container->singleton(
            \Corex\Forms\Submission\SubmissionStore::class,
            static fn (ContainerInterface $c): SubmissionRepository => $c->make(SubmissionRepository::class),
        );
        $this->container->singleton(StoreSubmissionListener::class);
        $this->container->singleton(
            SendEmailListener::class,
            static fn (ContainerInterface $c): SendEmailListener => new SendEmailListener(
                $c->make(NotificationDispatcher::class),
                $c->make(ConfigInterface::class),
                $c->make(\Corex\Forms\Submission\UploadedFileNames::class),
                // The inbox is the admin plugin's. Without it there is nowhere to point.
                $c->has(\Corex\Mail\SubmissionAddress::class) ? $c->make(\Corex\Mail\SubmissionAddress::class) : null,
                $c->make(\Corex\Forms\Listeners\NotificationStyle::class),
            ),
        );
        $this->container->singleton(\Corex\Forms\Listeners\NotificationStyle::class);
        $this->container->singleton(\Corex\Forms\Submission\UploadedFileNames::class);
        // The attachment store is built here rather than autowired: it needs an UploadValidator,
        // and that needs an allow-list and a size cap, which are policy rather than dependencies.
        // The list is deliberately narrow, and it is the outer limit: a field's `mime:` narrows it
        // for that field and cannot add to it, because the store is built once, here, and holds
        // every file to this list whatever the field declared. A framework that accepted anything
        // by default would be handing every site an upload endpoint they did not ask for (spec
        // 081). This comment said `mime:` widened the list until 2026-10-09, and nothing did.
        $this->container->singleton(
            AttachmentStorage::class,
            static fn (): AttachmentStorage => new AttachmentStore(
                new UploadValidator(self::UPLOAD_TYPES, self::UPLOAD_MAX_BYTES),
            ),
        );
        $this->container->singleton(
            FormSubmissionService::class,
            static fn (ContainerInterface $c): FormSubmissionService => new FormSubmissionService(
                $c->make(\Corex\Forms\FormRegistry::class),
                $c->make(\Corex\Forms\Schema\SchemaResolver::class),
                $c->make(\Corex\Forms\Validation\Validator::class),
                $c->make(\Corex\Events\EventDispatcher::class),
                $c->make(AttachmentStorage::class),
                $c->make(SubmissionChallenge::class),
                // Its history is only for submissions it stored: another store's numbers are its own.
                $c->make(\Corex\Forms\Submission\SubmissionStore::class) instanceof SubmissionRepository
                    ? $c->make(SubmissionRepository::class)
                    : null,
            ),
        );
        $this->container->singleton(SubmitController::class);
        $this->container->singleton(FormsListController::class);
        // Request-scoped: one registry per page render, shared between the renderer that declares
        // protected forms and the captcha asset controller that reads them at footer time.
        $this->container->singleton(ProtectedFormRegistry::class);
        // What the site's mode tells a visitor at a flow (spec 124, FR-021).
        $this->container->singleton(SiteModeNotice::class);
        $this->container->singleton(FlowBlockRenderer::class);
        $this->container->singleton(FormBlockRenderer::class);
    }

    public function boot(): void
    {
        $this->registerForms();
        $this->registerListeners();

        add_action('init', [$this, 'registerSubmissionPostType']);
        // Once, the first time this release runs: how code-defined forms notify (FR-023).
        $this->container->make(\Corex\Support\Options\LoadedOptions::class)->register(\Corex\Forms\Listeners\NotificationStyle::OPTION, '');
        add_action('init', function (): void {
            $this->container->make(\Corex\Forms\Listeners\NotificationStyle::class)->settle(
                fn (): bool => $this->container->make(SubmissionRepository::class)->any(),
            );
        }, 20);
        add_action('init', [$this, 'registerFlowPostType']);
        add_action('init', [$this, 'registerFormBlock']);
        // The documented hooks, read once every plugin has had `init` to add to them (spec 122).
        add_action('init', fn () => $this->container->make(FlowExtensionHooks::class)->register(), 20);
        add_filter('corex_email_variable_schema', [$this, 'declareEmailVariables']);
        $this->container->make(AssignedAccess::class)->register();
        $this->container->make(FlowOwnerUpgrade::class)->register();

        add_action('rest_api_init', function (): void {
            $this->container->make(SubmitController::class)->register();
            $this->container->make(FormsListController::class)->register();
            $this->container->make(FlowController::class)->register();
            $this->container->make(FlowSubmissionController::class)->register();
            $this->container->make(TeamController::class)->register();
        });
    }

    /**
     * Registered email variables join Email Studio's variable list, so a template can use them
     * (spec 122, FR-023). They are filled in when a flow email is sent.
     *
     * @param mixed $schema The variables declared so far, key => ['type', 'label'].
     * @return array<string,array{type:string,label:string}>
     */
    public function declareEmailVariables(mixed $schema): array
    {
        $schema = is_array($schema) ? $schema : [];
        foreach ($this->container->make(EmailVariableRegistry::class)->definitions() as $definition) {
            // Supplied by every flow's email (spec 120's catalog lists it with them).
            $schema[$definition['key']] ??= ['type' => 'text', 'label' => $definition['label'], 'emails' => ['form']];
        }

        return $schema;
    }

    /**
     * Discover and register the form block. Its view script + style are declared in
     * block.json, so WordPress loads them only on pages where the block renders (FR-014).
     */
    public function registerFormBlock(): void
    {
        $registrar = $this->container->make(DynamicBlockRegistrar::class);
        $built = dirname(__DIR__) . '/build/blocks';
        $blocksDir = is_dir($built) ? $built : __DIR__ . '/Block/blocks';

        foreach ($this->container->make(BlockMap::class)->discover($blocksDir) as $block) {
            $registrar->register($block);
        }
    }

    /**
     * The non-public store for submissions. Querying/admin viewing is out of scope.
     */
    public function registerSubmissionPostType(): void
    {
        register_post_type('corex_submission', [
            'label'           => __('Form Submissions', 'corex'),
            'public'          => false,
            'show_ui'         => false,
            'supports'        => ['title'],
            'capability_type' => 'post',
        ]);
    }

    public function registerFlowPostType(): void
    {
        $this->container->make(WpFlowStore::class)->registerPostType();
    }

    private function registerForms(): void
    {
        $this->container->make(FormRegistry::class)->register($this->container->make(ContactForm::class));
    }

    /**
     * One listener on the shared event, which runs the listeners of the form that was actually
     * submitted.
     *
     * This used to walk every registered form at boot and register each distinct listener id once,
     * **deduplicated across all forms**, onto the shared `FormSubmittedEvent`. The resulting list
     * was global: as soon as any one form declared a listener, that listener ran for every
     * submission on the site. `Form::listeners()` documents itself as overridable, and overriding
     * it to *remove* a listener did nothing at all — a site replacing the built-in notification
     * with its own sent two emails per submission. Reported from a real build (issue #138, item 1).
     *
     * Resolution stays lazy for the reason the original was: the listener graph reaches the mail
     * stack, including the optional Email Studio router, and building it at boot loads translations
     * before `init`. Listeners are singletons, so a listener shared by several forms is still
     * constructed once.
     *
     * A slug with no registered `Form` — a database-defined flow rather than a code-defined form —
     * matches nothing and is skipped, which is the correct answer rather than a fallback to
     * "everything".
     *
     * Best-effort one listener at a time: a listener that throws, or that the container cannot make, is
     * logged and the form's next one still runs. The dispatcher sees this whole list as one listener, so
     * without this a failed email would also skip whatever the form does after it.
     */
    private function registerListeners(): void
    {
        $container = $this->container;

        $this->container->make(ListenerProvider::class)->listen(
            FormSubmittedEvent::class,
            static function (FormSubmittedEvent $event) use ($container): void {
                $form = $container->make(FormRegistry::class)->find($event->formSlug);

                if ($form === null) {
                    return;
                }

                foreach ($form->listeners() as $listenerId) {
                    try {
                        ($container->make($listenerId))($event);
                    } catch (Throwable $e) {
                        $container->make(BootLogger::class)->error(
                            sprintf('Listener %s of form %s failed: %s', $listenerId, $event->formSlug, $e->getMessage()),
                        );
                    }
                }
            },
        );
    }
}
