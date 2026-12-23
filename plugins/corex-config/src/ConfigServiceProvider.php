<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config;

defined('ABSPATH') || exit;

use Corex\Config\Addons\AddonsScreen;
use Corex\Config\AdminUi\CorexAdminAssets;
use Corex\Config\AdminUi\ScreenHelp;
use Corex\Config\AdminUi\ScreenNotices;
use Corex\Config\Addons\KitActivationNotice;
use Corex\Config\Activity\ActivityTable;
use Corex\Config\Activity\ActivityController;
use Corex\Config\Activity\WpActivityRepository;
use Corex\Config\Access\AbilityCompatibility;
use Corex\Config\Access\AccessController;
use Corex\Config\Access\AccessRequestRepository;
use Corex\Config\Access\AccessService;
use Corex\Config\Access\AccessTables;
use Corex\Config\Access\RolePluginCompatibility;
use Corex\Config\Access\RoleAbilityRepository;
use Corex\Config\Access\WpAccessUserDirectory;
use Corex\Config\Blog\AuthorAnalyticsService;
use Corex\Config\Blog\BlogAnalyticsService;
use Corex\Config\Blog\BlogProController;
use Corex\Config\Blog\BlogProServices;
use Corex\Config\Blog\CommentModerationService;
use Corex\Config\Blog\EditorialWorkflowService;
use Corex\Config\Blog\EditorialWorkflowStore;
use Corex\Config\Blog\ReadingEventRepository;
use Corex\Config\Blog\ReadingEventStore;
use Corex\Config\Blog\ReadingEventTable;
use Corex\Config\Blog\SocialSharingService;
use Corex\Config\Blog\SocialSharingSettingsStore;
use Corex\Config\Blog\WpEditorialWorkflowStore;
use Corex\Config\Blog\WpSocialSharingSettingsStore;
use Corex\Config\Jobs\ActionSchedulerJobDispatcher;
use Corex\Config\Jobs\CronJobDispatcher;
use Corex\Config\Jobs\JobController;
use Corex\Config\Jobs\JobRunner;
use Corex\Config\Jobs\JobTable;
use Corex\Config\Jobs\WpJobRepository;
use Corex\Config\Branding\AdminBranding;
use Corex\Config\Branding\BrandingService;
use Corex\Config\Data\DataAdminScreen;
use Corex\Config\Data\DataManagementController;
use Corex\Config\Releases\InstalledRelease;
use Corex\Config\Releases\ReleaseCaller;
use Corex\Config\Releases\ReleaseCompletion;
use Corex\Config\Releases\ReleaseContentHash;
use Corex\Config\Releases\ReleaseDesk;
use Corex\Config\Releases\ReleaseDowngrades;
use Corex\Config\Releases\ReleaseFinisher;
use Corex\Config\Releases\ReleaseHostFacts;
use Corex\Config\Releases\ReleaseInstallation;
use Corex\Config\Releases\ReleaseJournal;
use Corex\Config\Releases\ReleaseLeftovers;
use Corex\Config\Releases\ReleaseMaintenance;
use Corex\Config\Releases\ReleaseOverview;
use Corex\Config\Releases\ReleasePackageInspector;
use Corex\Config\Releases\ReleaseRecord;
use Corex\Config\Releases\ReleaseRecoveryPlugin;
use Corex\Config\Releases\ReleaseRestGateway;
use Corex\Config\Releases\ReleaseReturn;
use Corex\Config\Releases\ReleaseSafeguards;
use Corex\Config\Releases\ReleasesController;
use Corex\Config\Releases\ReleasesScreen;
use Corex\Config\Releases\ReleaseStaging;
use Corex\Config\Releases\ReleaseSteps;
use Corex\Config\Releases\ReleaseStore;
use Corex\Config\Releases\ReleaseSwap;
use Corex\Config\Releases\ReleaseTableCopier;
use Corex\Config\Releases\ReleaseTableCopies;
use Corex\Config\Releases\ReleaseUpkeep;
use Corex\Config\Releases\ReleaseUpload;
use Corex\Config\Releases\WpReleaseTableCopier;
use Corex\Config\Data\DataManagementServices;
use Corex\Config\Data\DataRestGateway;
use Corex\Config\Data\DataAccessPolicy;
use Corex\Config\Data\DataMutationPreviewStore;
use Corex\Config\Data\DataMutationService;
use Corex\Config\Data\DataQueryService;
use Corex\Config\Data\DataRegistry;
use Corex\Config\Data\DataSourceService;
use Corex\Config\Data\SubmissionsReader;
use Corex\Config\Data\SubmissionsSource;
use Corex\Config\Data\TableDataSource;
use Corex\Config\Data\WpSubmissionsReader;
use Corex\Config\Data\WpTableDataReader;
use Corex\Config\Data\WpTableDataWriter;
use Corex\Config\Data\WritableTableDataSource;
use Corex\Config\DataModels\WpMigrationTableRunner;
use Corex\Config\Data\WpDataAccessPolicy;
use Corex\Config\Data\WpDataMutationPreviewStore;
use Corex\Config\DataModels\DataModelsCatalog;
use Corex\Config\DataModels\DataModelsScreen;
use Corex\Config\DataModels\DataImportJobHandler;
use Corex\Config\DataModels\DataImportJobQueue;
use Corex\Config\DataModels\DataImportService;
use Corex\Config\DataModels\DataImportStore;
use Corex\Config\DataModels\WpDataImportJobQueue;
use Corex\Config\DataModels\WpDataImportStore;
use Corex\Config\DataModels\DataExportJobHandler;
use Corex\Config\DataModels\DataExportJobQueue;
use Corex\Config\DataModels\DataExportService;
use Corex\Config\DataModels\DataExportStore;
use Corex\Config\DataModels\WpDataExportJobQueue;
use Corex\Config\DataModels\WpDataExportStore;
use Corex\Config\DataModels\MigrationJobHandler;
use Corex\Config\DataModels\MigrationJobQueue;
use Corex\Config\DataModels\MigrationPreviewStore;
use Corex\Config\DataModels\MigrationRunStore;
use Corex\Config\DataModels\MigrationService;
use Corex\Config\DataModels\WpMigrationJobQueue;
use Corex\Config\DataModels\WpMigrationPreviewStore;
use Corex\Config\DataModels\WpMigrationRunStore;
use Corex\Config\Email\EmailStudioScreen;
use Corex\Config\Forms\FormsFlowsScreen;
use Corex\Config\Security\OperationsSecurityScreen;
use Corex\Config\Options\OptionPageRegistry;
use Corex\Config\Options\OptionPageScreen;
use Corex\Config\Submissions\SubmissionAccessPolicy;
use Corex\Config\Submissions\SubmissionBulkPreviewStore;
use Corex\Config\Submissions\SubmissionBulkService;
use Corex\Config\Submissions\SubmissionExportJobHandler;
use Corex\Config\Submissions\SubmissionExportJobQueue;
use Corex\Config\Submissions\SubmissionExportService;
use Corex\Config\Submissions\SubmissionExportSource;
use Corex\Config\Submissions\SubmissionExportStore;
use Corex\Config\Submissions\SubmissionEmailService;
use Corex\Config\Submissions\SubmissionControllerServices;
use Corex\Config\Submissions\SubmissionInboxReader;
use Corex\Config\Submissions\SubmissionQueryService;
use Corex\Config\Submissions\SubmissionRestGateway;
use Corex\Config\Submissions\SubmissionTimelineRepository;
use Corex\Config\Submissions\SubmissionTimelineStore;
use Corex\Config\Submissions\SubmissionWorkflowService;
use Corex\Config\Submissions\SubmissionWorkflowStore;
use Corex\Config\Submissions\SubmissionsInboxScreen;
use Corex\Config\Submissions\SubmissionsController;
use Corex\Config\Submissions\WpSubmissionAccessPolicy;
use Corex\Config\Submissions\WpSubmissionBulkPreviewStore;
use Corex\Config\Submissions\WpSubmissionExportJobQueue;
use Corex\Config\Submissions\WpSubmissionExportStore;
use Corex\Config\Retention\SubmissionRetentionStore;
use Corex\Database\Schema\ManagedTables;
use Corex\Database\Schema\Migrator;
use Corex\Database\Schema\SchemaComponent;
use Corex\Database\Schema\SchemaMigrator;
use Corex\Database\Schema\SchemaRegistry;
use Corex\Config\Insights\InsightRegistry;
use Corex\Config\Insights\InsightStore;
use Corex\Config\Insights\InsightWidgetFacts;
use Corex\Config\Insights\InsightWidgets;
use Corex\Config\Insights\InsightsController;
use Corex\Config\Insights\InsightsScreen;
use Corex\Config\Operations\OperationsModeStore;
use Corex\Config\Insights\Normalizers\CloudflareNormalizer;
use Corex\Config\Insights\Normalizers\PsiNormalizer;
use Corex\Config\Insights\Providers\PerformanceProvider;
use Corex\Config\Insights\Providers\ReadinessProvider;
use Corex\Config\Insights\ReadinessScorer;
use Corex\Config\Insights\SiteUrlReachability;
use Corex\Config\Settings\AdminDashboard;
use Corex\Config\Settings\FieldSections;
use Corex\Config\Settings\SettingsRegistry;
use Corex\Container\ContainerInterface;
use Corex\Foundation\ServiceProvider;
use Corex\Support\Config\ConfigInterface;
use Corex\Activity\ActivityRepository;
use Corex\Activity\ActivityService;
use Corex\Access\AccessPolicy;
use Corex\Access\AccessRequestStore;
use Corex\Access\AccessUserDirectory;
use Corex\Access\CorexAbilityCatalog;
use Corex\Access\RoleAbilityStore;
use Corex\Jobs\JobDispatcher;
use Corex\Jobs\JobHandlerRegistry;
use Corex\Jobs\JobRepository;
use Corex\Jobs\JobService;
use Corex\Multisite\SiteScope;
use Corex\Mail\SubmissionEmailGateway;
use Corex\Mail\UnavailableSubmissionEmailGateway;

/**
 * The corex-config provider: Corex's product branding (and, later, the settings UI).
 * Registers the admin-branding hooks on boot.
 */
final class ConfigServiceProvider extends ServiceProvider
{
    private const FOUNDATION_SCHEMA_OPTION  = 'corex_product_foundation_schema_version';
    // 4: the access requests table keeps a grant's expiry and how it ended (spec 112).
    // 5: lockout notices stored before keep no typed username or address (spec 124, FR-020): no
    //    table changes, one data step.
    private const FOUNDATION_SCHEMA_VERSION = '5';

    public function register(): void
    {
        // The built-in settings screen autowires SettingsForm, which depends on the FieldSections
        // seam (spec 039) — bind it to the concrete SettingsRegistry so it resolves. (Option pages
        // construct SettingsForm explicitly with their own FieldSections, so they don't need this.)
        $this->container->bind(
            FieldSections::class,
            static fn (ContainerInterface $c): FieldSections => $c->make(SettingsRegistry::class),
        );

        $this->container->singleton(
            BrandingService::class,
            static function (ContainerInterface $c): BrandingService {
                $branding = new BrandingService(
                    $c->make(ConfigInterface::class),
                    // The approved Core X lockups in fixed colours, for a dark and for a light card
                    // (see assets/brand/logo-manifest.json; spec 134, FR-020). A per-site
                    // `brand.logo_url` override still wins, so client identity is unaffected.
                    static fn (): string => plugins_url(
                        'assets/brand/corex-lockup-dark.svg',
                        dirname(__DIR__) . '/corex-config.php',
                    ),
                    static fn (): string => plugins_url(
                        'assets/brand/corex-lockup-light.svg',
                        dirname(__DIR__) . '/corex-config.php',
                    ),
                );
                $c->make(SiteScope::class)->register($branding);

                return $branding;
            },
        );

        $this->container->singleton(AdminBranding::class);
        $this->container->singleton(\Corex\Config\AdminUi\PersonalAppearance::class);
        $this->container->singleton(
            \Corex\Config\AdminUi\Search\AdminSearch::class,
            static fn (ContainerInterface $c): \Corex\Config\AdminUi\Search\AdminSearch => new \Corex\Config\AdminUi\Search\AdminSearch([
                $c->make(\Corex\Config\AdminUi\Search\SettingsSource::class),
                $c->make(\Corex\Config\AdminUi\Search\FormsSource::class),
                $c->make(\Corex\Config\AdminUi\Search\SubmissionsSource::class),
            ]),
        );
        $this->container->singleton(
            CorexAdminAssets::class,
            static fn ($c): CorexAdminAssets => new CorexAdminAssets(
                $c->make(\Corex\Support\DateTime\AdminDateTime::class),
            ),
        );

        // The shared append-only activity stream (spec 068) is the authoritative audit source for
        // every CoreX product area. Persistence remains behind the core repository contract.
        $this->container->singleton(ActivityTable::class);
        $this->container->singleton(\Corex\Config\Notifications\NotificationTable::class);
        $this->container->singleton(\Corex\Config\Notifications\NotificationUserStateTable::class);
        $this->container->singleton(ActivityController::class);
        $this->container->singleton(WpActivityRepository::class);
        $this->container->singleton(
            ActivityRepository::class,
            static fn (ContainerInterface $c): ActivityRepository => $c->make(WpActivityRepository::class),
        );
        $this->container->singleton(
            ActivityService::class,
            static fn (ContainerInterface $c): ActivityService => new ActivityService(
                $c->make(ActivityRepository::class),
            ),
        );
        $this->container->singleton(\Corex\Config\Notifications\WpNotificationRepository::class);
        $this->container->singleton(
            \Corex\Notifications\NotificationRepository::class,
            static fn (ContainerInterface $c): \Corex\Notifications\NotificationRepository => $c->make(\Corex\Config\Notifications\WpNotificationRepository::class),
        );
        // The one-time rewrite of lockout notices stored before spec 124 (FR-020): a data step of
        // the product foundation's schema, version 5.
        $this->container->singleton(
            \Corex\Config\Notifications\Lockouts\LockoutNoticeStore::class,
            \Corex\Config\Notifications\Lockouts\WpLockoutNoticeStore::class,
        );
        $this->container->singleton(\Corex\Config\Notifications\Lockouts\LockoutNoticeRewrite::class);
        $this->container->singleton(
            \Corex\Notifications\NotificationService::class,
            static fn (ContainerInterface $c): \Corex\Notifications\NotificationService => new \Corex\Config\Notifications\NotificationServiceImpl(
                $c->make(\Corex\Notifications\NotificationRepository::class),
            ),
        );
        // The dependency-aware boot seam for notification producers (spec 072 FR-014). Concrete
        // producers add themselves to this registry at boot; register() wires up only the available
        // ones. Kept as a singleton so every producer registers against the same instance.
        $this->container->singleton(\Corex\Notifications\NotificationProducerRegistry::class);

        // Per-user notification preferences live in user meta (spec 072 FR-020) — per-user, low-volume,
        // WordPress-native data, so no custom table.
        $this->container->singleton(
            \Corex\Notifications\NotificationPreferenceStore::class,
            static fn (ContainerInterface $c): \Corex\Notifications\NotificationPreferenceStore => $c->make(\Corex\Config\Notifications\WpNotificationPreferenceStore::class),
        );

        // Retention: the notification store as a PrunableStore, swept by the framework's first
        // recurring job (spec 072 FR-022). RetentionSweep is seeded with the stores it prunes.
        $this->container->singleton(
            \Corex\Config\Retention\NotificationRetention::class,
            static fn (ContainerInterface $c): \Corex\Config\Retention\NotificationRetention => new \Corex\Config\Retention\NotificationRetention(
                $c->make(\Corex\Notifications\NotificationRepository::class),
            ),
        );
        $this->container->singleton(
            \Corex\Config\Retention\RetentionSweep::class,
            static fn (ContainerInterface $c): \Corex\Config\Retention\RetentionSweep => new \Corex\Config\Retention\RetentionSweep([
                $c->make(\Corex\Config\Retention\NotificationRetention::class),
                $c->make(\Corex\Config\Submissions\SubmissionExportRetention::class),
                $c->make(\Corex\Config\DataModels\DataExportRetention::class),
                $c->make(\Corex\Config\Submissions\SubmissionTrashRetention::class),
                // Sign-in records, with the login settings' window (spec 124, FR-019).
                $c->make(\Corex\Config\Security\LoginProtection\LoginAttemptRetention::class),
                $c->make(\Corex\Config\Activity\ActivityRetention::class),
                $c->make(\Corex\Config\Blog\ReadingEventRetention::class),
            ]),
        );
        $this->container->singleton(\Corex\Config\Retention\RetentionScheduler::class);
        $this->container->singleton(\Corex\Config\Security\LoginProtection\LoginAttemptRetention::class);

        $this->container->singleton(
            CorexAbilityCatalog::class,
            static fn (): CorexAbilityCatalog => CorexAbilityCatalog::defaults(),
        );
        $this->container->singleton(
            AccessPolicy::class,
            static fn (ContainerInterface $c): AccessPolicy => new AccessPolicy(
                $c->make(CorexAbilityCatalog::class),
            ),
        );
        $this->container->singleton(
            \Corex\Access\RequestableAbilities::class,
            static fn (ContainerInterface $c): \Corex\Access\RequestableAbilities => new \Corex\Access\RequestableAbilities(
                $c->make(CorexAbilityCatalog::class),
            ),
        );
        $this->container->singleton(AccessTables::class);
        $this->container->singleton(RoleAbilityRepository::class);
        $this->container->singleton(
            RoleAbilityStore::class,
            static fn (ContainerInterface $c): RoleAbilityStore => $c->make(RoleAbilityRepository::class),
        );
        $this->container->singleton(AccessRequestRepository::class);
        $this->container->singleton(
            AccessRequestStore::class,
            static fn (ContainerInterface $c): AccessRequestStore => $c->make(AccessRequestRepository::class),
        );
        $this->container->singleton(WpAccessUserDirectory::class);
        $this->container->singleton(
            AccessUserDirectory::class,
            static fn (ContainerInterface $c): AccessUserDirectory => $c->make(WpAccessUserDirectory::class),
        );
        $this->container->singleton(
            AccessService::class,
            static fn (ContainerInterface $c): AccessService => new AccessService(
                $c->make(CorexAbilityCatalog::class),
                $c->make(AccessPolicy::class),
                $c->make(RoleAbilityStore::class),
                $c->make(AccessRequestStore::class),
                $c->make(AccessUserDirectory::class),
                $c->make(ActivityService::class),
                $c->make(\Corex\Access\RequestableAbilities::class),
                $c->has(\Corex\Mail\RoutedMailer::class) ? $c->make(\Corex\Mail\RoutedMailer::class) : null,
                $c->make(\Corex\Events\EventDispatcher::class),
                $c->make(\Corex\Access\SiteAdministration::class),
            ),
        );
        // Which roles administer the site: their members hold every CoreX ability (spec 117, ACC-D11).
        $this->container->singleton(
            \Corex\Access\SiteAdministration::class,
            static fn (): \Corex\Access\SiteAdministration => new \Corex\Config\Access\WpSiteAdministration(),
        );
        $this->container->singleton(AbilityCompatibility::class);
        $this->container->singleton(RolePluginCompatibility::class);
        $this->container->singleton(\Corex\Config\Access\PendingAccessRequests::class);
        $this->container->singleton(
            \Corex\Config\Access\AccessGrantService::class,
            static fn (ContainerInterface $c): \Corex\Config\Access\AccessGrantService => new \Corex\Config\Access\AccessGrantService(
                $c->make(AccessRequestStore::class),
                $c->make(AccessUserDirectory::class),
                $c->make(AccessService::class),
                $c->make(\Corex\Access\RequestableAbilities::class),
                $c->make(ActivityService::class),
                $c->make(\Corex\Events\EventDispatcher::class),
            ),
        );
        $this->container->singleton(\Corex\Config\Access\AccessGrantPresenter::class);
        $this->container->singleton(\Corex\Config\Access\AccessGrantScheduler::class);
        $this->container->singleton(AccessController::class);

        // Spec 079: the denied surface renders its own state — already requested, or the form,
        // plain or carrying the last submission's problem. AdminPage lives in corex-core and is
        // resolved by several screens through the container, so the reader is bound onto it here
        // rather than passed at each call site.
        $this->container->singleton(\Corex\Config\Access\AccessRequestFlash::class);
        $this->container->singleton(
            \Corex\Access\AccessRequestSurfaceState::class,
            static fn (ContainerInterface $c): \Corex\Access\AccessRequestSurfaceState
                => new \Corex\Config\Access\CurrentUserAccessRequests(
                    $c->make(AccessRequestStore::class),
                    $c->make(\Corex\Config\Access\AccessRequestFlash::class),
                ),
        );
        // Spec 133: what the frame says about this site (unread counts, the mode, the bell).
        $this->container->singleton(\Corex\Config\Notifications\NotificationBell::class);
        $this->container->singleton(
            \Corex\Admin\Frame\FrameSignals::class,
            \Corex\Config\AdminUi\SiteFrameSignals::class,
        );
        $this->container->singleton(
            \Corex\Admin\AdminPage::class,
            static fn (ContainerInterface $c): \Corex\Admin\AdminPage => new \Corex\Admin\AdminPage(
                $c->make(\Corex\Access\AccessRequestSurfaceState::class),
                $c->make(\Corex\Access\RequestableAbilities::class),
                $c->make(\Corex\Admin\Frame\Rail::class),
                $c->make(\Corex\Admin\Frame\TopBar::class),
            ),
        );
        $this->container->singleton(\Corex\Config\Access\AccessRequestFormController::class);

        $this->container->singleton(JobTable::class);
        $this->container->singleton(WpJobRepository::class);
        $this->container->singleton(
            JobRepository::class,
            static fn (ContainerInterface $c): JobRepository => $c->make(WpJobRepository::class),
        );
        $this->container->singleton(ActionSchedulerJobDispatcher::class);
        $this->container->singleton(CronJobDispatcher::class);
        $this->container->singleton(
            JobDispatcher::class,
            static function (ContainerInterface $c): JobDispatcher {
                $actionScheduler = $c->make(ActionSchedulerJobDispatcher::class);

                return $actionScheduler->available()
                    ? $actionScheduler
                    : $c->make(CronJobDispatcher::class);
            },
        );
        $this->container->singleton(JobHandlerRegistry::class);
        $this->container->singleton(
            JobService::class,
            static fn (ContainerInterface $c): JobService => new JobService(
                $c->make(JobRepository::class),
                $c->make(JobDispatcher::class),
            ),
        );
        $this->container->singleton(JobRunner::class);
        $this->container->singleton(JobController::class);

        // The Overview (spec 064, cards since spec 118, layout since spec 133): each card is drawn on
        // its own. What an optional add-on gives is read through the container (Principle IX).
        $this->container->singleton(
            \Corex\Config\Overview\OverviewRenderer::class,
            static fn (ContainerInterface $c): \Corex\Config\Overview\OverviewRenderer => new \Corex\Config\Overview\OverviewRenderer(
                $c->make(\Corex\Config\Overview\OverviewCardFailure::class),
                [
                    'tiles'       => $c->make(\Corex\Config\Overview\Cards\TilesCard::class),
                    'needs'       => $c->make(\Corex\Config\Overview\Cards\NeedsYouCard::class),
                    'submissions' => $c->make(\Corex\Config\Overview\Cards\SubmissionsCard::class),
                    'forms'       => $c->make(\Corex\Config\Overview\Cards\FormsCard::class),
                    'email'       => $c->make(\Corex\Config\Overview\Cards\EmailCard::class),
                    'signIns'     => $c->make(\Corex\Config\Overview\Cards\SignInsCard::class),
                    'readiness'   => $c->make(\Corex\Config\Overview\Cards\ReadinessCard::class),
                    'activity'    => $c->make(\Corex\Config\Overview\Cards\ActivityCard::class),
                    'performance' => $c->make(\Corex\Config\Overview\Cards\PerformanceCard::class),
                    'data'        => $c->make(\Corex\Config\Overview\Cards\DataSourcesCard::class),
                ],
            ),
        );

        // Operations Mode (spec 065): the real, persisted operating mode + its audit store, shared so
        // the Overview badge, the Operations & Security screen, and the maintenance guard agree.
        $this->container->singleton(\Corex\Config\Operations\OperationsMode::class);
        $this->container->singleton(
            \Corex\Config\Operations\OperationsModeStore::class,
            static fn (ContainerInterface $c): \Corex\Config\Operations\OperationsModeStore =>
                new \Corex\Config\Operations\OperationsModeStore(
                    $c->make(\Corex\Config\Operations\OperationsMode::class),
                    $c->make(\Corex\Environment\SiteEnvironment::class),
                ),
        );
        $this->container->singleton(\Corex\Config\Security\HardeningChecks::class);
        $this->container->singleton(\Corex\Config\Operations\ProductionReadinessSnapshotFactory::class);
        $this->container->singleton(\Corex\Config\Operations\ProductionLaunchService::class);
        // spec 101: one holder of the mode-change rules, for the screen and the command line alike.
        $this->container->singleton(\Corex\Config\Operations\ModeChangeService::class);
        // Spec 124, slice 8: the Environment tab's mode panel, what each mode does, and the history.
        $this->container->singleton(\Corex\Config\Operations\ModeGuardrails::class);
        $this->container->singleton(\Corex\Config\Operations\ModePanel::class);
        $this->container->singleton(\Corex\Config\Operations\ModeHistory::class);
        // Spec 124, slice 9 (FR-007): what visitors read while a mode closes something. CoreX's core
        // asks through a function, so making the guards at boot reads no option.
        $this->container->singleton(\Corex\Config\VisitorMessages\VisitorMessageStore::class);
        $this->container->singleton(\Corex\Config\VisitorMessages\OwnMaintenancePage::class);
        $this->container->singleton(
            \Corex\Config\VisitorMessages\MessageLanguages::class,
            static fn (ContainerInterface $c): \Corex\Config\VisitorMessages\MessageLanguages =>
                new \Corex\Config\VisitorMessages\MessageLanguages($c),
        );
        $this->container->singleton(
            \Corex\Http\VisitorMessages::class,
            static fn (ContainerInterface $c): \Corex\Http\VisitorMessages => new \Corex\Http\VisitorMessages(
                // A site with its own maintenance page hides the Maintenance message and its time, so
                // they go out nowhere: not in Retry-After, not in a refused submission.
                static fn (string $mode): \Corex\Http\VisitorMessage =>
                    $mode === \Corex\Http\PublicSubmissionPause::MAINTENANCE && $c->get(\Corex\Config\VisitorMessages\OwnMaintenancePage::class)->exists()
                        ? new \Corex\Http\VisitorMessage()
                        : $c->get(\Corex\Config\VisitorMessages\VisitorMessageStore::class)->for($mode),
            ),
        );
        $this->container->singleton(\Corex\Config\VisitorMessages\VisitorMessagesController::class);
        // Spec 124 (FR-002, FR-004b). Singletons: each holds a hook, and the purge keeps what the
        // last mode change cleared for the activity record of that change to read.
        $this->container->singleton(\Corex\Config\Operations\ModeRobots::class);
        $this->container->singleton(\Corex\Config\Operations\PageCachePurge::class);
        // spec 101: Coming soon mode. Singletons because each holds a hook: a second instance
        // would register the default page, or answer the request, twice.
        $this->container->singleton(
            \Corex\Config\Operations\PreviewAccessStore::class,
            static fn (): \Corex\Config\Operations\PreviewAccessStore =>
                new \Corex\Config\Operations\OptionPreviewAccessStore(),
        );
        // Keyed with one of the site's own secrets, read when the service is first asked for —
        // not at plugin load, and never written anywhere. A site that rotates its salts ends its
        // preview link, which is the right direction for that to fail in.
        $this->container->singleton(
            \Corex\Config\Operations\PreviewAccess::class,
            static fn (ContainerInterface $c): \Corex\Config\Operations\PreviewAccess =>
                new \Corex\Config\Operations\PreviewAccess(
                    $c->make(\Corex\Config\Operations\PreviewAccessStore::class),
                    wp_salt('auth'),
                ),
        );
        $this->container->singleton(\Corex\Config\Operations\ComingSoonSitemap::class);
        $this->container->singleton(\Corex\Config\Operations\ComingSoonTemplate::class);
        $this->container->singleton(\Corex\Config\Operations\ComingSoonGuard::class);
        $this->container->singleton(\Corex\Config\Operations\ComingSoonNotice::class);
        $this->container->singleton(\Corex\Config\Operations\PreviewLinkService::class);
        $this->container->singleton(
            \Corex\Config\Forms\FlowFilterOptions::class,
            static fn (ContainerInterface $c): \Corex\Config\Forms\FlowFilterOptions =>
                new \Corex\Config\Forms\FlowFilterOptions($c),
        );
        // Supplies the form catalog with real submission counts. corex-config owns the WordPress
        // data boundary, so the query lives here and corex-forms only knows the contract.
        $this->container->singleton(
            \Corex\Forms\Catalog\SubmissionCounts::class,
            static fn (): \Corex\Forms\Catalog\SubmissionCounts => new \Corex\Config\Forms\WpSubmissionCounts(),
        );
        $this->container->singleton(\Corex\Config\Security\LoginProtection\LoginAttemptTable::class);
        $this->container->singleton(\Corex\Config\Security\LoginProtection\LoginProtectionSettingsStore::class);
        $this->container->bind(
            \Corex\Config\Security\LoginProtection\LoginProtectionSettings::class,
            static fn (ContainerInterface $c): \Corex\Config\Security\LoginProtection\LoginProtectionSettings =>
                $c->make(\Corex\Config\Security\LoginProtection\LoginProtectionSettingsStore::class)->current(),
        );
        // A sign-in record's values are keyed with the site's own secret, read when it is asked for
        // so a run across a network's sites gets each site's key (spec 124, FR-019).
        $this->container->singleton(
            \Corex\Config\Security\LoginProtection\LoginHashKey::class,
            \Corex\Config\Security\LoginProtection\WpLoginHashKey::class,
        );
        $this->container->singleton(
            \Corex\Config\Security\LoginProtection\LoginAccounts::class,
            \Corex\Config\Security\LoginProtection\WpLoginAccounts::class,
        );
        $this->container->singleton(\Corex\Config\Security\LoginProtection\LoginProtectionPolicy::class);
        $this->container->singleton(\Corex\Config\Security\LoginProtection\LoginProtectionService::class);
        $this->container->singleton(\Corex\Config\Security\LoginProtection\ClientIpResolver::class);
        // Replaces corex-core's connection address, so a form's rate limit and a login lockout
        // identify a visitor behind a trusted proxy the same way.
        $this->container->singleton(
            \Corex\Http\ClientAddress::class,
            \Corex\Config\Security\LoginProtection\TrustedProxyClientAddress::class,
        );
        // The wp-config break-glass. Fixed before WordPress loads, so reading it once here is safe;
        // the guard acts on it and the Security Center says it is on (spec 112).
        $this->container->singleton(
            \Corex\Config\Security\LoginProtection\LoginRecovery::class,
            static fn (): \Corex\Config\Security\LoginProtection\LoginRecovery =>
                new \Corex\Config\Security\LoginProtection\LoginRecovery(
                    defined('COREX_LOGIN_UNGUARD') && COREX_LOGIN_UNGUARD === true,
                ),
        );
        $this->container->singleton(
            \Corex\Config\Security\LoginProtection\LoginRouteGuard::class,
            static fn (ContainerInterface $c): \Corex\Config\Security\LoginProtection\LoginRouteGuard =>
                new \Corex\Config\Security\LoginProtection\LoginRouteGuard(
                    $c->make(\Corex\Config\Security\LoginProtection\LoginProtectionSettings::class),
                    $c->make(\Corex\Config\Security\LoginProtection\LoginRecovery::class)->active(),
                ),
        );
        $this->container->singleton(\Corex\Config\Security\LoginProtection\LoginProtectionEnforcer::class);
        $this->container->singleton(\Corex\Config\Security\LoginSettingsPayload::class);
        $this->container->singleton(\Corex\Config\Security\SecuritySettingsController::class);
        $this->container->singleton(\Corex\Config\Security\LoginProtection\WpLoginAttemptStore::class);
        $this->container->singleton(
            \Corex\Config\Security\LoginProtection\LoginAttemptStore::class,
            static fn (ContainerInterface $c): \Corex\Config\Security\LoginProtection\WpLoginAttemptStore =>
                $c->make(\Corex\Config\Security\LoginProtection\WpLoginAttemptStore::class),
        );
        $this->container->singleton(
            \Corex\Config\Security\LoginProtection\LoginLockoutStore::class,
            static fn (ContainerInterface $c): \Corex\Config\Security\LoginProtection\WpLoginAttemptStore =>
                $c->make(\Corex\Config\Security\LoginProtection\WpLoginAttemptStore::class),
        );
        $this->container->singleton(
            \Corex\Config\Security\LoginProtection\LoginLockoutReader::class,
            static fn (ContainerInterface $c): \Corex\Config\Security\LoginProtection\WpLoginAttemptStore =>
                $c->make(\Corex\Config\Security\LoginProtection\WpLoginAttemptStore::class),
        );
        // Spec 124, FR-017: a lockout released from the screen, through the same table.
        $this->container->singleton(
            \Corex\Config\Security\LoginProtection\LoginLockoutReleases::class,
            static fn (ContainerInterface $c): \Corex\Config\Security\LoginProtection\WpLoginAttemptStore =>
                $c->make(\Corex\Config\Security\LoginProtection\WpLoginAttemptStore::class),
        );
        $this->container->singleton(\Corex\Config\Security\LoginProtection\LockoutReleaser::class);
        $this->container->singleton(\Corex\Config\Security\LockoutRows::class);
        $this->container->singleton(\Corex\Config\Security\LockoutReleaseController::class);

        $this->container->singleton(AdminDashboard::class);
        // The Settings pages and what they read and write (spec 119): one of each per request, so
        // a page, its save and the provider states all read the same answers.
        $this->container->singleton(\Corex\Config\Settings\SettingsPages::class);
        $this->container->singleton(\Corex\Config\Settings\SettingsSectionStates::class);
        $this->container->singleton(\Corex\Config\Settings\SettingsFieldValues::class);
        $this->container->singleton(\Corex\Config\Settings\ProviderSetup::class);
        $this->container->singleton(\Corex\Config\Settings\ProviderTestLog::class);
        $this->container->singleton(\Corex\Config\Settings\ProviderTestService::class);
        $this->container->singleton(\Corex\Config\Settings\ProviderTestController::class);
        $this->container->singleton(AddonsScreen::class);

        // Forms & Flows client mount; runtime activation remains dependency-gated.
        $this->container->singleton(
            FormsFlowsScreen::class,
            static fn (ContainerInterface $c): FormsFlowsScreen => new FormsFlowsScreen(
                $c->make(\Corex\Security\Admin\AdminGuard::class),
                $c->make(\Corex\Admin\AdminPage::class),
                $c,
                $c->make(\Corex\Multisite\PluginActivationInspector::class),
            ),
        );

        // The submissions reader, shared by the Data source and the dashboard "Site status" card (spec 042).
        $this->container->singleton(WpSubmissionsReader::class);
        $this->container->singleton(
            SubmissionsReader::class,
            static fn (ContainerInterface $c): WpSubmissionsReader => $c->make(WpSubmissionsReader::class),
        );
        $this->container->singleton(
            SubmissionInboxReader::class,
            static fn (ContainerInterface $c): WpSubmissionsReader => $c->make(WpSubmissionsReader::class),
        );
        $this->container->singleton(
            \Corex\Config\Submissions\UnreadSubmissions::class,
            static fn (ContainerInterface $c): WpSubmissionsReader => $c->make(WpSubmissionsReader::class),
        );
        $this->container->singleton(
            \Corex\Config\Submissions\SubmissionFigures::class,
            static fn (ContainerInterface $c): WpSubmissionsReader => $c->make(WpSubmissionsReader::class),
        );
        $this->container->singleton(
            \Corex\Config\Overview\Facts\SignInRefusals::class,
            \Corex\Config\Overview\Facts\WpSignInRefusals::class,
        );
        $this->container->singleton(
            SubmissionWorkflowStore::class,
            static fn (ContainerInterface $c): WpSubmissionsReader => $c->make(WpSubmissionsReader::class),
        );
        $this->container->singleton(
            SubmissionRetentionStore::class,
            static fn (ContainerInterface $c): WpSubmissionsReader => $c->make(WpSubmissionsReader::class),
        );
        $this->container->singleton(
            SubmissionExportSource::class,
            static fn (ContainerInterface $c): WpSubmissionsReader => $c->make(WpSubmissionsReader::class),
        );

        // Data screen: a registry seeded with the submissions source, the REST controller,
        // and the React screen (spec 030).
        $this->container->singleton(DataRegistry::class, function (ContainerInterface $c): DataRegistry {
            $registry = new DataRegistry();
            $registry->register(new SubmissionsSource($c->make(SubmissionsReader::class)));

            // Every table an app marked managed appears as its own source — no admin code (spec 038).
            // A table that declared writable fields or migrations gets the source that can honour
            // them; everything else stays read-only, which is the default and the safe answer for
            // the audit and system tables that make up most of this list (spec 074).
            //
            // Deferred, because this registry is built while corex-config boots and an add-on
            // declares its tables on `init` — building the sources here and now excluded every
            // add-on model from the admin while leaving it visible to WP-CLI.
            $registry->registerDeferred(static function () use ($c): array {
                $migrator = $c->make(Migrator::class);
                $reader   = new WpTableDataReader($migrator);
                $writer   = new WpTableDataWriter($migrator);
                $runner   = new WpMigrationTableRunner($migrator);

                return array_map(
                    static fn ($table) => $table->isWritable() || $table->supportsMigrations()
                        ? new WritableTableDataSource($table, $reader, $writer, $runner)
                        : new TableDataSource($table, $reader),
                    $c->make(ManagedTables::class)->all(),
                );
            });

            return $registry;
        });
        $this->container->singleton(DataAccessPolicy::class, static fn (): WpDataAccessPolicy => new WpDataAccessPolicy());
        // The Data screen records a refused security model in the access audit (spec 112, FR-031).
        $this->container->singleton(
            \Corex\Access\AccessRefusalRecorder::class,
            static fn (ContainerInterface $c): \Corex\Config\Access\AccessAuditLog => $c->make(\Corex\Config\Access\AccessAuditLog::class),
        );
        $this->container->singleton(
            DataSourceService::class,
            static fn (ContainerInterface $c): DataSourceService => new DataSourceService(
                $c->make(DataRegistry::class),
                $c->make(DataAccessPolicy::class),
                $c->make(\Corex\Access\AccessRefusalRecorder::class),
            ),
        );
        $this->container->singleton(DataQueryService::class);
        $this->container->singleton(WpDataMutationPreviewStore::class);
        $this->container->singleton(
            DataMutationPreviewStore::class,
            static fn (ContainerInterface $c): WpDataMutationPreviewStore => $c->make(WpDataMutationPreviewStore::class),
        );
        $this->container->singleton(DataMutationService::class);
        $this->container->singleton(DataRestGateway::class);
        $this->container->singleton(DataManagementServices::class);
        $this->container->singleton(DataManagementController::class);
        $this->container->singleton(DataAdminScreen::class);

        // Releases (spec 107): receiving a package, reading it, and putting it in place. What
        // the installer keeps is in wp-content/corex-releases/, beside the folders a release
        // replaces and none of them.
        $this->container->singleton(ReleaseStore::class, static fn (): ReleaseStore => new ReleaseStore(WP_CONTENT_DIR));
        $this->container->singleton(InstalledRelease::class, static fn (): InstalledRelease => new InstalledRelease(ABSPATH));
        $this->container->singleton(
            ReleasePackageInspector::class,
            static fn (ContainerInterface $c): ReleasePackageInspector => new ReleasePackageInspector(
                $c->make(InstalledRelease::class),
                // The folder a release's paths are relative to: the one wp-content is in.
                new ReleaseDowngrades(dirname(WP_CONTENT_DIR)),
                PHP_VERSION,
                (string) get_bloginfo('version'),
            ),
        );
        $this->container->singleton(
            ReleaseUpload::class,
            static fn (ContainerInterface $c): ReleaseUpload => new ReleaseUpload($c->make(ReleaseStore::class)),
        );
        $this->container->singleton(
            ReleaseDesk::class,
            static fn (ContainerInterface $c): ReleaseDesk => new ReleaseDesk(
                $c->make(ReleaseStore::class),
                $c->make(ReleasePackageInspector::class),
                $c->make(InstalledRelease::class),
                // Read here, where the site is put together: constants are the site's
                // configuration, and the class that judges them is told what they say.
                static fn (): ReleaseHostFacts => ReleaseHostFacts::ofThisHost(
                    // Every folder an installation writes in. The first is where releases are kept.
                    [WP_CONTENT_DIR, WP_PLUGIN_DIR, get_theme_root(), WPMU_PLUGIN_DIR, untrailingslashit(ABSPATH)],
                    defined(ReleaseHostFacts::ALLOWED_BY) && constant(ReleaseHostFacts::ALLOWED_BY) === true,
                    // A package holds `wp-content/plugins/<name>` and `wp-content/themes/<name>`,
                    // and a release's folders are moved to those paths beside wp-content's parent.
                    basename(WP_CONTENT_DIR) === 'wp-content'
                        && wp_normalize_path(WP_PLUGIN_DIR) === wp_normalize_path(WP_CONTENT_DIR . '/plugins')
                        && wp_normalize_path(get_theme_root()) === wp_normalize_path(WP_CONTENT_DIR . '/themes'),
                ),
            ),
        );
        $this->container->singleton(ReleaseJournal::class, static fn (ContainerInterface $c): ReleaseJournal => new ReleaseJournal($c->make(ReleaseStore::class)));
        $this->container->singleton(ReleaseMaintenance::class, static fn (): ReleaseMaintenance => new ReleaseMaintenance(untrailingslashit(ABSPATH)));
        $this->container->singleton(
            ReleaseRecoveryPlugin::class,
            static fn (ContainerInterface $c): ReleaseRecoveryPlugin => new ReleaseRecoveryPlugin(
                WPMU_PLUGIN_DIR,
                $c->make(ReleaseJournal::class),
                $c->make(ReleaseMaintenance::class),
            ),
        );
        $this->container->singleton(
            ReleaseSafeguards::class,
            static fn (ContainerInterface $c): ReleaseSafeguards => new ReleaseSafeguards(
                $c->make(ReleaseMaintenance::class),
                $c->make(ReleaseRecoveryPlugin::class),
                home_url('/'),
            ),
        );
        $this->container->singleton(ReleaseStaging::class, static fn (ContainerInterface $c): ReleaseStaging => new ReleaseStaging(
            $c->make(ReleaseStore::class),
            $c->make(ReleaseContentHash::class),
        ));
        $this->container->singleton(
            ReleaseTableCopier::class,
            static fn (ContainerInterface $c): ReleaseTableCopier => $c->make(WpReleaseTableCopier::class),
        );
        $this->container->singleton(ReleaseTableCopies::class, static fn (ContainerInterface $c): ReleaseTableCopies => new ReleaseTableCopies(
            $c->make(ReleaseTableCopier::class),
            $c->make(SchemaRegistry::class),
            $c->make(SchemaMigrator::class),
        ));
        // The folder a release's paths are relative to: the one wp-content is in.
        $this->container->singleton(ReleaseSwap::class, static fn (ContainerInterface $c): ReleaseSwap => new ReleaseSwap(
            $c->make(ReleaseStore::class),
            $c->make(ReleaseStaging::class),
            $c->make(ReleaseJournal::class),
            dirname(WP_CONTENT_DIR),
        ));
        $this->container->singleton(ReleaseSteps::class, static fn (ContainerInterface $c): ReleaseSteps => new ReleaseSteps(
            $c->make(ReleaseStore::class),
            $c->make(ReleaseStaging::class),
            $c->make(ReleaseTableCopies::class),
            $c->make(ReleaseSwap::class),
            $c->make(ReleaseJournal::class),
            $c->make(ReleaseSafeguards::class),
            $c->make(InstalledRelease::class),
        ));
        $this->container->singleton(ReleaseRecord::class, static fn (ContainerInterface $c): ReleaseRecord => new ReleaseRecord(
            $c->make(ReleaseStore::class),
            $c->make(ActivityService::class),
            // An activity entry refuses an empty name, and an account can have been removed.
            static function (int $userId): string {
                $user = get_userdata($userId);

                return $user instanceof \WP_User && $user->display_name !== '' ? $user->display_name : '#' . $userId;
            },
            $c->make(ReleaseCaller::class)->applicationPassword(...),
        ));
        $this->container->singleton(ReleaseFinisher::class);
        $this->container->singleton(ReleaseInstallation::class, static fn (ContainerInterface $c): ReleaseInstallation => new ReleaseInstallation(
            $c->make(ReleaseStore::class),
            $c->make(ReleaseDesk::class),
            $c->make(InstalledRelease::class),
            $c->make(ReleaseSteps::class),
            $c->make(ReleaseSafeguards::class),
            $c->make(ReleaseRecord::class),
            dirname(WP_CONTENT_DIR),
        ));
        $this->container->singleton(ReleaseCompletion::class);
        $this->container->singleton(ReleaseReturn::class);
        $this->container->singleton(ReleaseUpkeep::class);
        $this->container->singleton(ReleaseLeftovers::class);
        $this->container->singleton(ReleaseOverview::class);
        $this->container->singleton(ReleaseCaller::class, static fn (): ReleaseCaller => ReleaseCaller::ofThisSite());
        $this->container->singleton(ReleaseRestGateway::class);
        $this->container->singleton(ReleasesController::class);
        $this->container->singleton(ReleasesScreen::class);

        // Insights: the provider registry (Performance over PSI + Readiness over native signals
        // and an optional Cloudflare scan), the cache, the REST controller, and the screen (spec
        // 037). Secrets come from config (settings/.env) and are never returned in a response.
        $this->container->singleton(
            InsightStore::class,
            static fn (): InsightStore => new InsightStore(\Corex\Config\Insights\InsightFailure::inSiteLanguage()),
        );
        $this->container->singleton(InsightRegistry::class, function (ContainerInterface $c): InsightRegistry {
            $config   = $c->make(ConfigInterface::class);
            $registry = new InsightRegistry();
            $registry->register(new PerformanceProvider(
                new PsiNormalizer(),
                new SiteUrlReachability(),
                (string) $config->get('insights.psi.key', ''),
            ));
            $registry->register(new ReadinessProvider(
                new ReadinessScorer(),
                new CloudflareNormalizer(),
                (string) $config->get('insights.cloudflare.token', ''),
                (string) $config->get('insights.cloudflare.account_id', ''),
                $c->make(OperationsModeStore::class),
            ));

            return $registry;
        });
        $this->container->singleton(InsightWidgets::class);
        $this->container->singleton(InsightWidgetFacts::class, static fn (ContainerInterface $c): InsightWidgetFacts =>
            new InsightWidgetFacts(
                $c->make(ConfigInterface::class),
                $c->make(InsightStore::class),
                $c->make(ActivityService::class),
                $c->make(OperationsModeStore::class),
                $c->make(SubmissionsReader::class),
                $c,
                $c->make(\Corex\Config\Operations\OperationsMode::class),
                $c->make(\Corex\Config\Activity\SecurityEventsSince::class),
                $c->make(\Corex\Config\Activity\ActivitySentences::class),
                $c->make(\Corex\Support\DateTime\AdminDateTime::class),
                environment: $c->make(\Corex\Environment\SiteEnvironment::class),
            ));
        $this->container->singleton(InsightsController::class, static fn (ContainerInterface $c): InsightsController =>
            new InsightsController(
                $c->make(InsightRegistry::class),
                $c->make(InsightStore::class),
                'corex_insights',
                null,
                $c->make(InsightWidgets::class),
                $c->make(InsightWidgetFacts::class),
            ));
        $this->container->singleton(InsightsScreen::class);

        // Custom option pages: a registry an app fills with declarative OptionPages, and the
        // screen that renders + saves each one with the shared SettingsForm/Store (spec 039).
        $this->container->singleton(OptionPageRegistry::class);
        $this->container->singleton(OptionPageScreen::class);

        // Submission retention (spec 065): real, safe pruning with a dry-run preview.
        $this->container->singleton(\Corex\Config\Retention\RetentionSettings::class);
        $this->container->singleton(
            \Corex\Config\Retention\SubmissionRetention::class,
            static fn (ContainerInterface $c): \Corex\Config\Retention\SubmissionRetention =>
                new \Corex\Config\Retention\SubmissionRetention(
                    $c->make(\Corex\Config\Retention\RetentionSettings::class),
                    $c->make(SubmissionRetentionStore::class),
                    $c->make(\Corex\Config\Submissions\SubmissionTrashService::class),
                    $c->make(\Corex\Config\Submissions\SubmissionAnonymizer::class),
                ),
        );
        $this->container->singleton(\Corex\Config\Retention\RetentionController::class);

        // Submissions Inbox (spec 063): a business-friendly view over the real corex_submission
        // records, reusing the shared SubmissionsReader.
        $this->container->singleton(SubmissionAccessPolicy::class, static fn (): WpSubmissionAccessPolicy => new WpSubmissionAccessPolicy());
        $this->container->singleton(SubmissionTimelineRepository::class);
        $this->container->singleton(
            SubmissionTimelineStore::class,
            static fn (ContainerInterface $c): SubmissionTimelineRepository => $c->make(SubmissionTimelineRepository::class),
        );
        $this->container->singleton(
            SubmissionQueryService::class,
            static fn (ContainerInterface $c): SubmissionQueryService => new SubmissionQueryService(
                $c->make(\Corex\Config\Submissions\SubmissionInboxReader::class),
                $c->make(\Corex\Config\Submissions\SubmissionAccessPolicy::class),
                $c->make(\Corex\Config\Submissions\SubmissionQuestions::class),
                $c->make(\Corex\Config\Submissions\SubmissionOwnerNames::class),
                $c->make(\Corex\Config\Submissions\SubmissionTrashRetention::class),
                $c->make(\Corex\Config\Submissions\SubmissionReplyView::class),
                $c->make(\Corex\Config\Submissions\SubmissionFileAnswers::class),
                // Handed the container: corex-forms is optional, and is looked for when asked.
                new \Corex\Config\Submissions\WpSubmissionDetailContext(
                    $c,
                    $c->make(\Corex\Config\Submissions\SubmissionOwnerDirectory::class),
                    $c->make(\Corex\Config\Retention\SubmissionRetention::class),
                ),
            ),
        );
        // A file uploaded with a submission, wherever a submission is read: the pane, an export,
        // and the address the file is opened at (spec 081, Phase F).
        $this->container->singleton(
            \Corex\Config\Submissions\SubmissionFiles::class,
            \Corex\Config\Submissions\WpSubmissionFiles::class,
        );
        $this->container->singleton(\Corex\Config\Submissions\SubmissionFileAnswers::class);
        // Where an email about a submission points: the inbox, opened on that submission.
        $this->container->singleton(
            \Corex\Mail\SubmissionAddress::class,
            \Corex\Config\Submissions\InboxSubmissionAddress::class,
        );
        $this->container->singleton(\Corex\Config\Submissions\SubmissionFileDelivery::class);
        $this->container->singleton(\Corex\Config\Submissions\WpSubmissionReplyStore::class);
        $this->container->singleton(
            \Corex\Config\Submissions\SubmissionReplyStore::class,
            static fn (ContainerInterface $c): \Corex\Config\Submissions\WpSubmissionReplyStore =>
                $c->make(\Corex\Config\Submissions\WpSubmissionReplyStore::class),
        );
        $this->container->singleton(\Corex\Config\Submissions\WpSubmissionReplyDraftStore::class);
        $this->container->singleton(
            \Corex\Config\Submissions\SubmissionReplyDraftStore::class,
            static fn (ContainerInterface $c): \Corex\Config\Submissions\WpSubmissionReplyDraftStore =>
                $c->make(\Corex\Config\Submissions\WpSubmissionReplyDraftStore::class),
        );
        $this->container->singleton(\Corex\Config\Submissions\SubmissionReplyDrafts::class);
        $this->container->singleton(\Corex\Config\Submissions\WpSubmissionConversationStore::class);
        $this->container->singleton(
            \Corex\Config\Submissions\SubmissionConversationStore::class,
            static fn (ContainerInterface $c): \Corex\Config\Submissions\WpSubmissionConversationStore =>
                $c->make(\Corex\Config\Submissions\WpSubmissionConversationStore::class),
        );
        $this->container->singleton(
            \Corex\Config\Submissions\SubmissionConversation::class,
            static fn (ContainerInterface $c): \Corex\Config\Submissions\SubmissionConversation =>
                new \Corex\Config\Submissions\SubmissionConversation(
                    $c->make(\Corex\Config\Submissions\SubmissionReplyStore::class),
                    $c->make(\Corex\Config\Submissions\SubmissionConversationStore::class),
                    $c->make(SubmissionEmailGateway::class),
                    $c->make(SubmissionWorkflowStore::class),
                    \Corex\Mail\MessageId::hostOf((string) home_url('/')),
                ),
        );
        $this->container->singleton(\Corex\Config\Submissions\SubmissionReplyView::class);
        $this->container->singleton(SubmissionWorkflowService::class);
        $this->container->singleton(
            SubmissionEmailGateway::class,
            static fn (): UnavailableSubmissionEmailGateway => new UnavailableSubmissionEmailGateway(),
        );
        $this->container->singleton(
            SubmissionEmailService::class,
            static fn (ContainerInterface $c): SubmissionEmailService => new SubmissionEmailService(
                $c->make(SubmissionWorkflowStore::class),
                $c->make(SubmissionEmailGateway::class),
                $c->make(SubmissionTimelineStore::class),
                $c->make(\Corex\Config\Submissions\SubmissionReplyStore::class),
                $c->make(\Corex\Config\Submissions\SubmissionReplyDraftStore::class),
                $c->make(\Corex\Config\Submissions\SubmissionConversation::class),
                // The forms plugin works out a flow email's recipients again, for an email sent
                // before they were recorded (spec 112). Without it such an email is not resent.
                $c->has(\Corex\Mail\SubmissionEmailRecipients::class)
                    ? $c->make(\Corex\Mail\SubmissionEmailRecipients::class)
                    : null,
            ),
        );
        $this->container->singleton(WpSubmissionBulkPreviewStore::class);
        $this->container->singleton(
            SubmissionBulkPreviewStore::class,
            static fn (ContainerInterface $c): WpSubmissionBulkPreviewStore => $c->make(WpSubmissionBulkPreviewStore::class),
        );
        $this->container->singleton(\Corex\Config\Submissions\WpSubmissionTrashStore::class);
        $this->container->singleton(
            \Corex\Config\Submissions\SubmissionTrashStore::class,
            static fn (ContainerInterface $c): \Corex\Config\Submissions\WpSubmissionTrashStore =>
                $c->make(\Corex\Config\Submissions\WpSubmissionTrashStore::class),
        );
        // What the mail system keeps about a submission's emails. Nothing, until the email
        // add-on binds its own: it is optional, and a deletion must not need it.
        $this->container->singleton(
            \Corex\Mail\SubmissionEmailRecords::class,
            static fn (): \Corex\Mail\NoSubmissionEmailRecords => new \Corex\Mail\NoSubmissionEmailRecords(),
        );
        $this->container->singleton(\Corex\Config\Submissions\SubmissionActivity::class);
        $this->container->singleton(\Corex\Config\Submissions\SubmissionTrashService::class);
        $this->container->singleton(\Corex\Config\Submissions\SubmissionAnonymizer::class);
        $this->container->singleton(\Corex\Config\Submissions\SubmissionTrashRetention::class);
        $this->container->singleton(\Corex\Config\Submissions\SubmissionDeletionGuard::class);
        $this->container->singleton(SubmissionBulkService::class);
        $this->container->singleton(WpSubmissionExportStore::class);
        $this->container->singleton(
            SubmissionExportStore::class,
            static fn (ContainerInterface $c): WpSubmissionExportStore => $c->make(WpSubmissionExportStore::class),
        );
        $this->container->singleton(WpSubmissionExportJobQueue::class);
        $this->container->singleton(
            SubmissionExportJobQueue::class,
            static fn (ContainerInterface $c): WpSubmissionExportJobQueue => $c->make(WpSubmissionExportJobQueue::class),
        );
        $this->container->singleton(
            \Corex\Config\Submissions\SubmissionOwnerNames::class,
            static fn (ContainerInterface $c): \Corex\Config\Submissions\WpSubmissionOwnerNames =>
                new \Corex\Config\Submissions\WpSubmissionOwnerNames($c),
        );
        // Asked of corex-forms when an export or the detail pane needs a form's wording. The
        // container is handed over because forms is optional and is looked for only when asked.
        $this->container->singleton(
            \Corex\Config\Submissions\SubmissionQuestions::class,
            static fn (ContainerInterface $c): \Corex\Config\Forms\FormQuestions =>
                new \Corex\Config\Forms\FormQuestions($c),
        );
        $this->container->singleton(
            \Corex\Config\Export\ExportDirectory::class,
            \Corex\Config\Export\ProtectedExportDirectory::class,
        );
        // A PDF is headed by the site's name and signed as CoreX's (spec 103, FR-019). The name
        // and the direction are asked when a document is written: neither is settled at boot.
        $this->container->singleton(
            \Corex\Config\Export\PdfExportLayout::class,
            static fn (): \Corex\Config\Export\PdfExportLayout =>
                new \Corex\Config\Export\PdfExportLayout(
                    static fn (): string => wp_specialchars_decode((string) get_bloginfo('name'), ENT_QUOTES),
                    static fn (): bool => is_rtl(),
                    dirname(__DIR__) . '/assets/brand/corex-lockup-print.png',
                    static fn (): \DateTimeImmutable => new \DateTimeImmutable('now', wp_timezone()),
                ),
        );
        // Resolved only where a PDF is written, so the library's classes are asked for only where
        // the library is.
        $this->container->singleton(
            \Corex\Config\Export\PdfFonts::class,
            static fn (): \Corex\Config\Export\PdfFonts => \Corex\Config\Export\PdfFonts::shippedWithLibrary(),
        );
        $this->container->singleton(\Corex\Config\Export\PdfExportWriter::class);
        $this->container->singleton(
            \Corex\Config\Export\ExportWriters::class,
            static fn (ContainerInterface $c): \Corex\Config\Export\ExportWriters =>
                new \Corex\Config\Export\ExportWriters(
                    static fn (): bool => is_rtl(),
                    $c->make(\Corex\Config\Export\PdfExportWriter::class),
                ),
        );
        $this->container->singleton(
            \Corex\Config\Submissions\SubmissionExportAbout::class,
            static fn (ContainerInterface $c): \Corex\Config\Submissions\SubmissionExportAbout =>
                new \Corex\Config\Submissions\SubmissionExportAbout(
                    $c->make(\Corex\Config\Submissions\SubmissionOwnerNames::class),
                    static fn (): \DateTimeZone => wp_timezone(),
                ),
        );
        $this->container->singleton(\Corex\Config\Submissions\SubmissionExportDocuments::class);
        $this->container->singleton(
            \Corex\Config\Submissions\SubmissionExportTable::class,
            static fn (ContainerInterface $c): \Corex\Config\Submissions\SubmissionExportTable =>
                new \Corex\Config\Submissions\SubmissionExportTable(
                    $c->make(\Corex\Config\Submissions\SubmissionOwnerNames::class),
                    static fn (): \DateTimeZone => wp_timezone(),
                    $c->make(\Corex\Config\Submissions\SubmissionFileAnswers::class),
                ),
        );
        $this->container->singleton(\Corex\Config\Submissions\SubmissionExportFiles::class);
        $this->container->singleton(SubmissionExportJobHandler::class);
        $this->container->singleton(SubmissionExportService::class);
        $this->container->singleton(
            \Corex\Config\Submissions\SubmissionExportRetention::class,
            static fn (ContainerInterface $c): \Corex\Config\Submissions\SubmissionExportRetention =>
                new \Corex\Config\Submissions\SubmissionExportRetention(
                    $c->make(SubmissionExportStore::class),
                    static fn (): \DateTimeImmutable => new \DateTimeImmutable('now'),
                ),
        );
        $this->container->singleton(\Corex\Config\Submissions\SubmissionExportHistory::class);
        $this->container->singleton(
            \Corex\Config\Submissions\SubmissionOwnerReader::class,
            static fn (ContainerInterface $c): WpSubmissionsReader => $c->make(WpSubmissionsReader::class),
        );
        // The names an inbox page puts to its owners, and the owners to pick from (spec 133).
        $this->container->singleton(
            \Corex\Config\Submissions\SubmissionOwnerDirectory::class,
            static fn (ContainerInterface $c): \Corex\Config\Submissions\SubmissionOwnerDirectory =>
                new \Corex\Config\Submissions\SubmissionOwnerDirectory($c),
        );
        $this->container->singleton(\Corex\Config\Submissions\SubmissionOwnerChoices::class);
        $this->container->singleton(\Corex\Config\Submissions\SubmissionCounts::class);
        $this->container->singleton(\Corex\Config\Submissions\SubmissionMessage::class);
        $this->container->singleton(\Corex\Config\Submissions\SubmissionInboxPage::class);
        $this->container->singleton(SubmissionControllerServices::class);
        $this->container->singleton(SubmissionRestGateway::class);
        $this->container->singleton(SubmissionsController::class);
        $this->container->singleton(SubmissionsInboxScreen::class);

        // Data Models catalog (spec 063): a truthful schema catalog over the real DataRegistry sources.
        // Spec 068 adds immutable CSV dry-runs and bounded write-adapter commits.
        $this->container->singleton(\Corex\Config\DataModels\DataImportValidator::class);
        $this->container->singleton(WpDataImportStore::class);
        $this->container->singleton(
            DataImportStore::class,
            static fn (ContainerInterface $c): WpDataImportStore => $c->make(WpDataImportStore::class),
        );
        $this->container->singleton(WpDataImportJobQueue::class);
        $this->container->singleton(
            DataImportJobQueue::class,
            static fn (ContainerInterface $c): WpDataImportJobQueue => $c->make(WpDataImportJobQueue::class),
        );
        $this->container->singleton(DataImportService::class);
        $this->container->singleton(DataImportJobHandler::class);
        $this->container->singleton(WpDataExportStore::class);
        $this->container->singleton(
            DataExportStore::class,
            static fn (ContainerInterface $c): WpDataExportStore => $c->make(WpDataExportStore::class),
        );
        $this->container->singleton(WpDataExportJobQueue::class);
        $this->container->singleton(
            DataExportJobQueue::class,
            static fn (ContainerInterface $c): WpDataExportJobQueue => $c->make(WpDataExportJobQueue::class),
        );
        $this->container->singleton(
            \Corex\Config\DataModels\DataExportTable::class,
            static fn (): \Corex\Config\DataModels\DataExportTable =>
                new \Corex\Config\DataModels\DataExportTable(static fn (): \DateTimeZone => wp_timezone()),
        );
        $this->container->singleton(
            \Corex\Config\DataModels\DataExportAbout::class,
            static fn (): \Corex\Config\DataModels\DataExportAbout =>
                new \Corex\Config\DataModels\DataExportAbout(
                    self::displayNameOf(...),
                    static fn (): \DateTimeZone => wp_timezone(),
                ),
        );
        $this->container->singleton(\Corex\Config\DataModels\DataExportFiles::class);
        $this->container->singleton(DataExportService::class);
        $this->container->singleton(DataExportJobHandler::class);
        // A Data export's file expires, is listed with what became of it, and several models
        // are exported together (spec 109, slice 2).
        $this->container->singleton(
            \Corex\Config\DataModels\DataExportRetention::class,
            static fn (ContainerInterface $c): \Corex\Config\DataModels\DataExportRetention =>
                new \Corex\Config\DataModels\DataExportRetention(
                    $c->make(DataExportStore::class),
                    static fn (): \DateTimeImmutable => new \DateTimeImmutable('now'),
                ),
        );
        $this->container->singleton(
            \Corex\Config\DataModels\DataExportHistory::class,
            static fn (ContainerInterface $c): \Corex\Config\DataModels\DataExportHistory =>
                new \Corex\Config\DataModels\DataExportHistory(
                    $c->make(DataExportStore::class),
                    $c->make(\Corex\Config\DataModels\DataExportRetention::class),
                    $c->make(\Corex\Activity\ActivityService::class),
                    self::displayNameOf(...),
                ),
        );
        $this->container->singleton(\Corex\Config\DataModels\DataExportSetController::class);
        $this->container->singleton(WpMigrationPreviewStore::class);
        $this->container->singleton(
            MigrationPreviewStore::class,
            static fn (ContainerInterface $c): WpMigrationPreviewStore => $c->make(WpMigrationPreviewStore::class),
        );
        $this->container->singleton(WpMigrationRunStore::class);
        $this->container->singleton(
            MigrationRunStore::class,
            static fn (ContainerInterface $c): WpMigrationRunStore => $c->make(WpMigrationRunStore::class),
        );
        $this->container->singleton(WpMigrationJobQueue::class);
        $this->container->singleton(
            MigrationJobQueue::class,
            static fn (ContainerInterface $c): WpMigrationJobQueue => $c->make(WpMigrationJobQueue::class),
        );
        $this->container->singleton(MigrationService::class);
        $this->container->singleton(MigrationJobHandler::class);
        $this->container->singleton(\Corex\Config\DataModels\DataModelsImportController::class);
        $this->container->singleton(DataModelsScreen::class);

        // Operations & Security overview (spec 063): real environment + real WordPress hardening checks.
        $this->container->singleton(OperationsSecurityScreen::class);

        // Access & Abilities (spec 065 baseline → spec 067 tabs): read-only role × capability surface,
        // a real denied-attempt audit log, and the menu-level designed HTTP 403 for CoreX pages.
        $this->container->singleton(\Corex\Config\Access\AccessAuditLog::class);
        $this->container->singleton(\Corex\Config\Access\AccessDeniedGate::class);
        $this->container->singleton(\Corex\Config\Access\AccessScreen::class);

        // One admin error model for every refusal (spec 083). StandalonePage takes its asset paths
        // from the core plugin file rather than autowiring two strings, so it is bound explicitly
        // and everything downstream of it resolves on its own.
        $this->container->singleton(
            \Corex\Admin\StandalonePage::class,
            static fn (): \Corex\Admin\StandalonePage => \Corex\Admin\StandalonePage::fromCore(),
        );
        $this->container->singleton(\Corex\Admin\Errors\AdminErrorClassifier::class);
        $this->container->singleton(\Corex\Admin\Errors\AdminErrorPresenter::class);
        $this->container->singleton(\Corex\Admin\Errors\AdminDieHandler::class);

        // The only way to read a file stored by AttachmentStore (spec 081). Bound here rather than
        // in corex-forms or corex-careers because both of them — and any add-on that stores a file
        // — need the same single route; two would be two capability checks to keep in step.
        $this->container->singleton(\Corex\Security\Upload\AttachmentDelivery::class);

        // Blog Pro analytics (spec 068): consented first-party events persist only pseudonymous
        // visitor hashes and aggregate through this injected store.
        $this->container->singleton(ReadingEventTable::class);
        $this->container->singleton(ReadingEventRepository::class);
        $this->container->singleton(
            ReadingEventStore::class,
            static fn (ContainerInterface $c): ReadingEventRepository => $c->make(ReadingEventRepository::class),
        );
        $this->container->singleton(BlogAnalyticsService::class);
        $this->container->singleton(WpEditorialWorkflowStore::class);
        $this->container->singleton(
            EditorialWorkflowStore::class,
            static fn (ContainerInterface $c): WpEditorialWorkflowStore => $c->make(WpEditorialWorkflowStore::class),
        );
        $this->container->singleton(EditorialWorkflowService::class);
        $this->container->singleton(CommentModerationService::class);
        $this->container->singleton(AuthorAnalyticsService::class);
        $this->container->singleton(WpSocialSharingSettingsStore::class);
        $this->container->singleton(
            SocialSharingSettingsStore::class,
            static fn (ContainerInterface $c): WpSocialSharingSettingsStore => $c->make(WpSocialSharingSettingsStore::class),
        );
        $this->container->singleton(SocialSharingService::class);
        $this->container->singleton(BlogProServices::class);
        $this->container->singleton(BlogProController::class);

        // Blog Pro screen stays registered while Phase 8 replaces the remaining reference UI.
        $this->container->singleton(\Corex\Config\Blog\BlogProModel::class);
        $this->container->singleton(\Corex\Config\Blog\BlogProScreen::class);

        // Email Studio (spec 063): a truthful overview of the transactional-email engine. Gated on the
        // optional corex-email add-on; TemplateRegistry is resolved lazily via the container so
        // corex-config never hard-depends on the add-on (Principle IX).
        $this->container->singleton(
            EmailStudioScreen::class,
            static fn (ContainerInterface $c): EmailStudioScreen => new EmailStudioScreen(
                $c->make(\Corex\Security\Admin\AdminGuard::class),
                $c->make(\Corex\Admin\AdminPage::class),
                $c->make(\Corex\Config\Email\TransportAdvisory::class),
                $c->make(\Corex\Multisite\PluginActivationInspector::class),
                $c->make(\Corex\Access\SiteAdministration::class),
            ),
        );
    }

    public function boot(): void
    {
        // Read on every request: the login settings below, as the login guard is made, and the
        // operations mode by the maintenance and coming-soon guards on every front-end page.
        $loadedOptions = $this->container->make(\Corex\Support\Options\LoadedOptions::class);
        $loadedOptions->register(\Corex\Config\Security\LoginProtection\LoginProtectionSettingsStore::OPTION, []);
        $loadedOptions->register(OperationsModeStore::OPTION, '');

        $activityTable = $this->container->make(ActivityTable::class);
        $this->container->make(ManagedTables::class)->register($activityTable->managed());

        $accessTables = $this->container->make(AccessTables::class);
        foreach ($accessTables->managed() as $managedTable) {
            $this->container->make(ManagedTables::class)->register($managedTable);
        }
        $jobTable = $this->container->make(JobTable::class);
        $loginAttemptTable = $this->container->make(\Corex\Config\Security\LoginProtection\LoginAttemptTable::class);
        $readingEventTable = $this->container->make(ReadingEventTable::class);
        $notificationTable = $this->container->make(\Corex\Config\Notifications\NotificationTable::class);
        $notificationUserStateTable = $this->container->make(\Corex\Config\Notifications\NotificationUserStateTable::class);
        $this->container->make(ManagedTables::class)->register($jobTable->managed());
        $this->container->make(ManagedTables::class)->register($loginAttemptTable->managed());
        $this->container->make(ManagedTables::class)->register($readingEventTable->managed());
        $this->container->make(ManagedTables::class)->register($notificationTable->managed());
        $this->container->make(ManagedTables::class)->register($notificationUserStateTable->managed());
        $this->container->make(SchemaRegistry::class)->register(new SchemaComponent(
            'product-foundation',
            self::FOUNDATION_SCHEMA_VERSION,
            [
                $activityTable->schema(),
                ...$accessTables->schemas(),
                $jobTable->schema(),
                $loginAttemptTable->schema(),
                $readingEventTable->schema(),
                $notificationTable->schema(),
                $notificationUserStateTable->schema(),
            ],
            self::FOUNDATION_SCHEMA_OPTION,
            [
                $this->container->make(\Corex\Config\Notifications\Lockouts\LockoutNoticeRewrite::class),
                new \Corex\Config\AdminUi\NewInstallAppearance(
                    $this->container->make(\Corex\Config\Settings\SettingsStore::class),
                    $this->container->make(\Corex\Support\Config\ConfigInterface::class),
                    self::FOUNDATION_SCHEMA_OPTION,
                ),
            ],
        ));
        $this->container->make(AbilityCompatibility::class)->register();
        $this->registerNotificationProducers();
        $this->container->make(\Corex\Config\Notifications\NotificationToolbar::class)->register();
        $this->container->make(\Corex\Config\Retention\RetentionScheduler::class)->register();
        $this->container->make(\Corex\Config\Access\AccessGrantScheduler::class)->register();
        // On every request, cron and command line included: that is where a submission is deleted
        // by something other than the inbox.
        $this->container->make(\Corex\Config\Submissions\SubmissionDeletionGuard::class)->register();
        $this->container->make(\Corex\Config\Notifications\CommandCenterWidget::class)->register();
        $this->container->make(\Corex\Config\Notifications\OptionalDashboardWidgets::class)->register();
        add_action('init', [$this->container->make(WpSubmissionExportStore::class), 'registerPostType']);
        add_action('init', [$this->container->make(WpDataImportStore::class), 'registerPostType']);
        add_action('init', [$this->container->make(WpDataExportStore::class), 'registerPostType']);
        add_action('init', [$this->container->make(WpMigrationRunStore::class), 'registerPostType']);
        $this->container->make(JobHandlerRegistry::class)->register(
            $this->container->make(SubmissionExportJobHandler::class),
        );
        $this->container->make(JobHandlerRegistry::class)->register(
            $this->container->make(DataImportJobHandler::class),
        );
        $this->container->make(JobHandlerRegistry::class)->register(
            $this->container->make(DataExportJobHandler::class),
        );
        $this->container->make(JobHandlerRegistry::class)->register(
            $this->container->make(MigrationJobHandler::class),
        );
        $this->container->make(JobRunner::class)->register();
        add_action('rest_api_init', function (): void {
            $this->container->make(SubmissionsController::class)->register();
        });
        // A reply somebody began and did not send is kept with the submission, under their
        // name: when they are removed from the site there is nobody left to send it.
        add_action('deleted_user', function (int $userId): void {
            $this->container->make(\Corex\Config\Submissions\SubmissionReplyDraftStore::class)->discardAllOf($userId);
        });
        add_action('rest_api_init', function (): void {
            $this->container->make(AccessController::class)->register();
        });
        // Spec 079: the browser's half of the same endpoint. Resolved when the action fires, for
        // the same reason AccessController is resolved inside rest_api_init — building this graph
        // at plugin-load time reaches a translated string before `init` and WordPress reports
        // `_load_textdomain_just_in_time` on every admin page. A handler for one specific POST has
        // no business being constructed on page loads that will never reach it.
        add_action(
            'admin_post_' . \Corex\Config\Access\AccessRequestFormController::ACTION,
            function (): void {
                $this->container->make(\Corex\Config\Access\AccessRequestFormController::class)->handle();
            },
        );

        $this->container->make(AdminBranding::class)->register();
        $this->container->make(\Corex\Config\AdminUi\PersonalAppearance::class)->register();
        $this->container->make(CorexAdminAssets::class)->register();
        $this->container->make(\Corex\Config\AdminUi\WordPressMenuWord::class)->register();
        // Always, not only when corex-guides is active: spec 084's help tabs were one source of
        // contextual help on a CoreX screen, and this removes every source (spec 097, FR-003/FR-005).
        $this->container->make(ScreenHelp::class)->register();
        // The other thing WordPress puts above a CoreX screen: its notices, the core update nag
        // first among them. They are printed under the page header instead.
        $this->container->make(ScreenNotices::class)->register();
        $this->container->make(AdminDashboard::class)->register();
        $this->container->make(\Corex\Config\Settings\ProviderTestController::class)->register();
        $this->container->make(\Corex\Config\Settings\ProviderTestService::class)->listen();
        $this->container->make(AddonsScreen::class)->register();
        $this->container->make(FormsFlowsScreen::class)->register();
        $this->container->make(SubmissionsInboxScreen::class)->register();
        $this->container->make(\Corex\Config\Retention\RetentionController::class)->register();
        $this->container->make(DataModelsScreen::class)->register();
        $this->container->make(\Corex\Config\DataModels\DataModelsImportController::class)->register();
        $this->container->make(OperationsSecurityScreen::class)->register();
        $this->container->make(\Corex\Config\Access\AccessAuditLog::class)->register();
        // Spec 114: mode changes, counted refusals and lockouts reach the activity log.
        $this->container->make(\Corex\Config\Activity\SecurityActivityRecorder::class)->register();
        $this->container->make(\Corex\Config\Access\AccessDeniedGate::class)->register();
        // Registered after the gate so that, on a CoreX page, the gate's richer surface — which has
        // the access-request form in it — is the one that answers. Everywhere else this catches the
        // refusal that used to reach WordPress's white box (spec 083).
        $this->container->make(\Corex\Admin\Errors\AdminDieHandler::class)->register();
        $this->container->make(\Corex\Security\Upload\AttachmentDelivery::class)->register();
        // The link to one file of one submission. What answers it is made when the link is
        // followed, as the access-request handler above is: it reads submissions the way the
        // inbox does, and making that on every request made the mail stack with it, which read
        // the theme's settings and their translations before `init` (DECISIONS #351). Signed
        // out as well, so the answer is "sign in" and not admin-post's own "invalid action".
        foreach (['admin_post_', 'admin_post_nopriv_'] as $prefix) {
            add_action($prefix . \Corex\Config\Submissions\SubmissionFileDelivery::ACTION, function (): void {
                $this->container->make(\Corex\Config\Submissions\SubmissionFileDelivery::class)->serve();
            });
        }
        $this->container->make(\Corex\Config\Access\AccessScreen::class)->register();
        $this->container->make(\Corex\Config\Blog\BlogProScreen::class)->register();
        $this->container->make(\Corex\Config\Operations\OperationsModeController::class)->register();
        $this->container->make(\Corex\Config\Operations\MaintenanceGuard::class)->register();
        $this->container->make(\Corex\Config\Operations\PublicSubmissionGuard::class)->register();
        // Spec 124: Development and Staging say noindex (FR-002); a mode change clears page caches (FR-004b).
        $this->container->make(\Corex\Config\Operations\ModeRobots::class)->register();
        $this->container->make(\Corex\Config\Operations\PageCachePurge::class)->register();
        // Spec 124 (FR-008): a back-by time already past is cleared when its mode is turned on, from
        // the screen, the wizard and the command line, and before the page caches are.
        add_action('corex_operations_mode_changed', function (string $from = '', string $to = '', int $userId = 0): void {
            $this->container->make(\Corex\Config\VisitorMessages\VisitorMessagesService::class)
                ->clearPassedTime($to, $userId, new \DateTimeImmutable('now'));
        }, \Corex\Config\Operations\PageCachePurge::PRIORITY - 1, 3);
        // The default page is registered in every mode, so it can be designed in the Site Editor
        // before the site is put into Coming soon. The guard acts only while it is.
        $this->container->make(\Corex\Config\Operations\ComingSoonTemplate::class)->register();
        $this->container->make(\Corex\Config\Operations\ComingSoonGuard::class)->register();
        $this->container->make(\Corex\Config\Operations\ComingSoonNotice::class)->register();
        $this->container->make(\Corex\Config\Operations\PreviewLinkController::class)->register();
        $this->container->make(\Corex\Config\Security\LoginProtection\LoginRouteGuard::class)->register();
        $this->container->make(\Corex\Config\Security\LoginProtection\LoginProtectionEnforcer::class)->register();
        $this->container->make(\Corex\Config\Security\SecuritySettingsController::class)->register();
        $this->container->make(\Corex\Config\Security\LockoutReleaseController::class)->register();
        $this->container->make(EmailStudioScreen::class)->register();
        $this->container->make(KitActivationNotice::class)->register();
        $this->container->make(DataAdminScreen::class)->register();
        $this->container->make(InsightsScreen::class)->register();
        $this->container->make(\Corex\Config\Notifications\NotificationsScreen::class)->register();
        $this->container->make(ReleasesScreen::class)->register();
        $this->container->make(OptionPageScreen::class)->register();

        add_action('rest_api_init', function (): void {
            $this->container->make(ActivityController::class)->register();
            $this->container->make(\Corex\Config\AdminUi\PersonalAppearance::class)->registerRoute();
            $this->container->make(\Corex\Config\AdminUi\Search\AdminSearchController::class)->register();
            $this->container->make(JobController::class)->register();
            $this->container->make(DataManagementController::class)->register();
            $this->container->make(\Corex\Config\DataModels\DataExportSetController::class)->register();
            $this->container->make(ReleasesController::class)->register();
            $this->container->make(InsightsController::class)->register();
            $this->container->make(BlogProController::class)->register();
            $this->container->make(\Corex\Config\Notifications\NotificationController::class)->register();
            // The one launch checklist, for the Setup Wizard's launch step (spec 118).
            $this->container->make(\Corex\Config\Readiness\ReadinessController::class)->register();
        });
    }

    /**
     * Contribute the concrete notification producers, then wire the available ones. Each producer is
     * dependency-aware (spec 072 FR-014): a producer whose module is absent registers nothing. New
     * producers are added here as their subsystems gain a signal to consume.
     */
    private function registerNotificationProducers(): void
    {
        $registry = $this->container->make(\Corex\Notifications\NotificationProducerRegistry::class);
        $registry->add($this->container->make(\Corex\Config\Notifications\Producers\SubmissionNotificationProducer::class));
        $registry->add($this->container->make(\Corex\Config\Notifications\Producers\AccessRequestNotificationProducer::class));
        $registry->add($this->container->make(\Corex\Config\Notifications\Producers\AccessGrantEndedNotificationProducer::class));
        $registry->add($this->container->make(\Corex\Config\Notifications\Producers\JobFailureNotificationProducer::class));
        $registry->add($this->container->make(\Corex\Config\Notifications\Producers\ExportReadyNotificationProducer::class));
        $registry->add($this->container->make(\Corex\Config\Notifications\Producers\LoginLockoutNotificationProducer::class));
        $registry->add($this->container->make(\Corex\Config\Notifications\Producers\SubmissionAssignedNotificationProducer::class));
        // Registered unconditionally; its isAvailable() (class_exists on the addon event) keeps it inert
        // when the Email Studio addon is absent, exactly like every other dependency-aware producer.
        $registry->add($this->container->make(\Corex\Config\Notifications\Producers\EmailStudioFailureNotificationProducer::class));
        // A site's own email design that could not be used (spec 106). Inert without the email add-on.
        $registry->add($this->container->make(\Corex\Config\Notifications\Producers\EmailDesignFailureNotificationProducer::class));
        $registry->add($this->container->make(\Corex\Config\Notifications\Producers\ReadinessNotificationProducer::class));
        $registry->register();
    }

    /** A person's display name by their id; '' when there is nobody by that id. */
    private static function displayNameOf(int $userId): string
    {
        $user = get_userdata($userId);

        return $user instanceof \WP_User ? (string) $user->display_name : '';
    }
}
