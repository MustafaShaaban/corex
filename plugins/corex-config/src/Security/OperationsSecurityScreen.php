<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Security;

use Corex\Admin\AdminPage;
use Corex\Admin\Frame\ScreenList;
use Corex\Config\Access\ScreenAccess;
use Corex\Config\AdminUi\ScreenAsset;
use Corex\Config\Operations\ModeChangeResult;
use Corex\Config\Operations\ModeHistory;
use Corex\Config\Operations\ModePanel;
use Corex\Config\Operations\OperationsMode;
use Corex\Config\Operations\OperationsModeStore;
use Corex\Config\Operations\PageCachePurge;
use Corex\Config\Operations\PreviewAccess;
use Corex\Config\Operations\PreviewLinkController;
use Corex\Config\Operations\PreviewLinkResult;
use Corex\Config\Operations\PreviewLinkService;
use Corex\Config\Operations\ProductionReadinessSnapshotFactory;
use Corex\Config\Operations\ReadinessSnapshot;
use Corex\Config\Readiness\ChecklistMarkup;
use Corex\Config\Readiness\LaunchChecklist;
use Corex\Config\Readiness\ReadinessWords;
use Corex\Config\Security\LoginProtection\LoginAddressState;
use Corex\Config\Security\LoginProtection\LoginProtectionSettings;
use Corex\Config\Security\LoginProtection\LoginProtectionSettingsStore;
use Corex\Config\Security\LoginProtection\LoginProtectionSummary;
use Corex\Config\Security\LoginProtection\LoginRecovery;
use Corex\Config\VisitorMessages\VisitorMessagesCard;
use Corex\Config\VisitorMessages\VisitorMessagesController;
use Corex\Security\Admin\AdminGuard;
use Corex\Cache\Status\CacheStatusReport;
use Corex\Support\DateTime\AdminDateTime;
use DateTimeImmutable;

defined('ABSPATH') || exit;

/**
 * The Operations & Security overview reports the REAL operating environment and locally-verified
 * WordPress hardening checks. The operations-mode switch is real, nonce/capability-gated, and
 * Production launch uses the same readiness evidence shown on the page.
 */
final class OperationsSecurityScreen
{
    private const SLUG = 'corex-operations-security';

    private string $hook = '';

    public function __construct(
        private readonly AdminGuard $guard,
        private readonly AdminPage $page,
        private readonly OperationsMode $modes,
        private readonly OperationsModeStore $store,
        private readonly ProductionReadinessSnapshotFactory $readiness,
        private readonly LoginProtectionSettingsStore $loginSettings,
        private readonly LoginSettingsPayload $loginPayload,
        private readonly LockoutRows $lockoutRows,
        private readonly AdminDateTime $dateTime,
        private readonly ModePanel $modePanel,
        private readonly ModeHistory $modeHistory,
        private readonly CacheStatusReport $cacheStatus,
        private readonly PreviewAccess $preview,
        private readonly LoginRecovery $recovery,
        private readonly LaunchChecklist $checklist,
        private readonly ChecklistMarkup $markup,
        private readonly VisitorMessagesCard $messagesCard,
        private readonly VisitorMessagesController $messages,
        private readonly ScreenAccess $access = new ScreenAccess(),
    ) {
    }

    public function register(): void
    {
        add_action('admin_menu', [$this, 'menu']);
        add_action('admin_enqueue_scripts', [$this, 'maybeEnqueue']);
    }

    public function menu(): void
    {
        $this->hook = (string) add_submenu_page(
            'corex-settings',
            ScreenList::titleOf('operations-security'),
            ScreenList::titleOf('operations-security'),
            $this->access->menuCapability(self::SLUG),
            'corex-operations-security',
            [$this, 'render'],
            30,
        );

        // Before anything is drawn, so a save can redirect and a refusal is drawn by this request.
        if ($this->hook !== '') {
            add_action('load-' . $this->hook, [$this->messages, 'handle']);
        }
    }

    public function maybeEnqueue(string $hook): void
    {
        if ($hook !== $this->hook || $this->hook === '') {
            return;
        }

        // The lockouts are listed in the admin's data table.
        wp_enqueue_style(
            'corex-data',
            plugins_url('assets/data.css', COREX_CONFIG_FILE),
            ['corex-admin-shell'],
            ScreenAsset::version(dirname(COREX_CONFIG_FILE) . '/assets/data.css'),
        );
        wp_enqueue_style(
            'corex-operations-security',
            plugins_url('assets/operations-security.css', COREX_CONFIG_FILE),
            ['corex-data'],
            ScreenAsset::version(dirname(COREX_CONFIG_FILE) . '/assets/operations-security.css'),
        );
        $base = dirname(__DIR__, 2);
        $asset = is_file($base . '/build/admin/index.asset.php')
            ? require $base . '/build/admin/index.asset.php'
            : ['dependencies' => [], 'version' => 'dev'];
        wp_enqueue_script(
            'corex-operations-security',
            plugins_url('build/admin/index.js', $base . '/corex-config.php'),
            [...$asset['dependencies'], 'corex-runtime'],
            $asset['version'],
            true,
        );
        wp_add_inline_script('corex-operations-security', $this->securityConfigScript(), 'before');
        wp_set_script_translations('corex-operations-security', 'corex');

        // The mode form's disclosure. Deliberately a separate, buildless file rather than part of
        // the React bundle: the form it enhances is server-rendered, and it must keep working when
        // this script does not load at all (FR-013). Tying it to the app would make a React failure
        // a form failure.
        wp_enqueue_script(
            'corex-operations-mode',
            plugins_url('assets/operations-mode.js', COREX_CONFIG_FILE),
            [],
            ScreenAsset::version(dirname(COREX_CONFIG_FILE) . '/assets/operations-mode.js'),
            true,
        );
        if ($this->activeSection() === 'environment') {
            wp_enqueue_script(
                'corex-visitor-messages',
                plugins_url('assets/visitor-messages.js', COREX_CONFIG_FILE),
                [],
                ScreenAsset::version(dirname(COREX_CONFIG_FILE) . '/assets/visitor-messages.js'),
                true,
            );
        }
    }

    /**
     * The screen's sections, in the order an operator meets them.
     *
     * An allow-list rather than a free `?tab=`: an unrecognised value falls back to the overview
     * rather than rendering nothing, and nothing here can be reached that is not listed.
     *
     * `cache` was deliberately absent until spec 078 had something to put in it: a section
     * promising cache management and delivering a heading would have been exactly the dead end the
     * product mandate forbids.
     *
     * @return array<string, string>
     */
    private function sections(): array
    {
        return [
            'overview'  => __('Overview', 'corex'),
            'environment' => __('Environment & Maintenance', 'corex'),
            'login'     => __('Login Protection', 'corex'),
            'hardening' => __('Hardening', 'corex'),
            'activity'  => __('Activity', 'corex'),
            'cache'     => __('Cache & Performance', 'corex'),
        ];
    }

    /** The section asked for, when it is one we have. Otherwise the overview. */
    private function activeSection(): string
    {
        // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- read-only view state.
        $requested = isset($_GET['tab']) ? sanitize_key(wp_unslash($_GET['tab'])) : '';

        return array_key_exists($requested, $this->sections()) ? $requested : 'overview';
    }

    public function render(): void
    {
        if (! $this->access->opens(self::SLUG)) {
            echo $this->page->permissionDenied('operations-security');

            return;
        }

        // One evaluation per page (spec 118): every section reads the same snapshot.
        $snapshot = $this->readiness->fromCurrentSite(new DateTimeImmutable('now'));
        $active   = $this->activeSection();

        echo $this->page->open(
            'operations-security',
            ScreenList::titleOf('operations-security'),
            __('The operating mode, WordPress hardening status, and security posture for this site.', 'corex'),
        );

        // Links, not an ARIA tablist. `AdminPage::tabs()` renders `?tab=` anchors with
        // `aria-current="page"`, which means the address reflects the section, Back and Forward
        // work, a redirect can land on the right one, and every bit of it works with JavaScript
        // off — none of which a tablist gives without writing focus management first.
        echo $this->page->tabs(
            'corex-operations-security',
            $this->sections(),
            $active,
            __('Security & mode sections', 'corex'),
        );

        echo $this->statusNotice();
        echo '<div class="corex-opsec__sections">';
        echo $this->section($active, $snapshot);
        echo '</div>';
        echo $this->page->close();
    }

    /**
     * One section's content. Each is a real surface with real state — none renders empty.
     *
     * The React island moves with its section rather than mounting once for the whole screen: its
     * panels belong to three different sections now, so the mount node names the section and the
     * app renders only that section's panels. One app, one state module, three homes.
     *
     */
    private function section(string $active, ReadinessSnapshot $snapshot): string
    {
        return match ($active) {
            'environment' => $this->modePanelCard($snapshot)
                . $this->messagesCard->render($this->messages->refusal(), new DateTimeImmutable('now')) . $this->previewLinkCard()
                . $this->securityApp('environment') . $this->modeHistory->render(),
            'login'       => $this->securityApp('login'),
            'hardening'   => $this->checksCard($snapshot),
            'activity'    => $this->securityApp('activity'),
            'cache'       => $this->cacheCard(),
            default       => $this->overviewCard($snapshot),
        };
    }


    /**
     * Cache & Performance (spec 078, FR-016).
     *
     * Every layer, its real state, and — where CoreX can act — a control that performs a real
     * operation. Where it cannot, the reason is on screen rather than a disabled button with no
     * explanation, because "why is this greyed out" is the question a disabled control always asks
     * and rarely answers.
     */
    private function cacheCard(): string
    {
        $rows = '';

        foreach ($this->cacheStatus->layers() as $layer) {
            $checked = $this->dateTime->format(
                $layer->checkedAt,
                AdminDateTime::FULL,
                __('Not checked', 'corex'),
            );

            $action = $layer->manageable && $layer->safeToClear
                ? '<button type="button" class="button corex-cache__action" data-corex-cache-clear="'
                    . esc_attr($layer->key) . '">' . esc_html__('Clear', 'corex') . '</button>'
                : '<span class="corex-cache__no-action">' . esc_html__('No action here', 'corex') . '</span>';

            $rows .= '<li class="corex-cache__layer is-' . esc_attr($layer->state->value) . '">'
                . '<div class="corex-cache__layer-head">'
                . '<span class="corex-cache__layer-name">' . esc_html($layer->name) . '</span>'
                . '<span class="corex-cache__layer-state">' . esc_html($layer->state->label()) . '</span>'
                . '</div>'
                . '<p class="corex-cache__layer-purpose">' . esc_html($layer->purpose) . '</p>'
                . ($layer->detail !== ''
                    ? '<p class="corex-cache__layer-detail">' . esc_html($layer->detail) . '</p>'
                    : '')
                . '<p class="corex-cache__layer-meta">'
                . ($layer->provider !== ''
                    // A product's name (OPcache, LiteSpeed Cache): data, not a word to translate.
                    ? '<span translate="no">' . esc_html($layer->provider) . '</span>'
                    : '')
                . '<span>' . esc_html__('Checked', 'corex') . ' ' . $checked->toHtml() . '</span>'
                . $action
                . '</p>'
                . '</li>';
        }

        return '<section class="corex-surface corex-cache">'
            . '<p class="corex-admin__eyebrow">' . esc_html__('CACHE & PERFORMANCE', 'corex') . '</p>'
            . '<h2>' . esc_html__('What is caching on this site', 'corex') . '</h2>'
            . '<p class="corex-opsec__detail">'
            . esc_html__('Each layer is checked rather than assumed. CoreX’s own caches are safe to clear; rate limits and pending confirmations are never removed by a cache action.', 'corex')
            . '</p>'
            . '<ul class="corex-cache__layers">' . $rows . '</ul>'
            . '</section>';
    }

    /** The React mount, told which section it is standing in. */
    private function securityApp(string $section): string
    {
        // The login tab says its own changes, in an alert or a toast; as a live region the whole tab
        // would read every switch and number back as it is typed.
        $live = $section === 'login' ? '' : ' aria-live="polite"';

        return '<noscript><p>'
            . esc_html__('This part of the page needs JavaScript. Turn it on in your browser, then reload.', 'corex')
            . '</p></noscript>'
            . '<div id="corex-security-app"' . $live . ' data-section="' . esc_attr($section) . '"></div>';
    }

    /**
     * The overview: everything an operator needs to decide whether to look further (FR-005).
     *
     * Every value is read, never assumed — and each links to the section that owns it, so this
     * summarises rather than duplicating. The environment and the mode appear together here because
     * this is the first place someone looks to answer "is this site live", and the two answers to
     * that question have to be visible at the same time.
     *
     */
    private function overviewCard(ReadinessSnapshot $snapshot): string
    {
        $current  = $this->store->current();
        $env      = $this->modes->describe($current);
        $launch   = $this->checklist->build($snapshot, ReadinessWords::GATE);
        // The warnings are the mode's; "Production readiness" stays the gate's own (spec 124, FR-018).
        $standing = $this->checklist->forMode($snapshot, ReadinessWords::GATE, $current);
        $later    = $this->blocking($standing, LaunchChecklist::GROUP_BEFORE_LIVE);
        $policy   = $this->loginSettings->current();
        $login    = LoginProtectionSummary::of($policy->switches(), $this->recovery->active());
        // With no limit nobody is turned away, whatever the evidence table still holds.
        $active   = $policy->limitAttempts ? $this->lockoutRows->activeCount(new DateTimeImmutable('now')) : 0;

        $rows = [
            [
                __('Operations mode', 'corex'),
                $env['label'],
                'environment',
            ],
            [
                __('WordPress environment', 'corex'),
                $this->environmentType(),
                'environment',
            ],
            [
                __('Production readiness', 'corex'),
                $launch['count'],
                'environment',
                $launch['blockingText'],
            ],
            [
                __('Public site', 'corex'),
                $this->publicSiteSummary($current),
                'environment',
            ],
            [
                __('Login protection', 'corex'),
                $login->word,
                'login',
                $login->detail,
            ],
            [
                __('Default login endpoints', 'corex'),
                ...$this->defaultEndpointsState($policy),
            ],
            [
                __('Active lockouts', 'corex'),
                number_format_i18n($active),
                'login',
            ],
            [
                __('Hardening warnings', 'corex'),
                (string) $this->open($standing, ReadinessSnapshot::GROUP_SECURITY),
                'hardening',
                $later === 0 ? '' : sprintf(
                    /* translators: %s: number of checks that matter only on a live site and are not met yet. */
                    _n(
                        '%s more to settle before going live, not counted now',
                        '%s more to settle before going live, not counted now',
                        $later,
                        'corex',
                    ),
                    number_format_i18n($later),
                ),
            ],
        ];

        $items = '';
        foreach ($rows as $row) {
            [$label, $value, $section] = $row;
            $note   = (string) ($row[3] ?? '');
            /* translators: %s: the name of the summary row whose section the link opens. */
            $open   = sprintf(__('Open: %s', 'corex'), $label);
            $items .= '<li class="corex-opsec__summary-item">'
                . '<span class="corex-opsec__summary-label">' . esc_html($label) . '</span>'
                . '<span class="corex-opsec__summary-value">' . esc_html($value)
                . ($note === '' ? '' : '<span class="corex-opsec__summary-note">' . esc_html($note) . '</span>')
                . '</span>'
                . '<a class="corex-opsec__summary-link" href="' . esc_url($this->sectionUrl($section))
                . '" aria-label="' . esc_attr($open) . '">' . esc_html__('Open', 'corex') . '</a></li>';
        }

        return '<section class="corex-surface corex-opsec__summary">'
            . '<p class="corex-admin__eyebrow">' . esc_html__('AT A GLANCE', 'corex') . '</p>'
            . '<h2>' . esc_html__('Security & mode summary', 'corex') . '</h2>'
            . $this->environmentConflictNotice()
            . '<ul class="corex-opsec__summary-list">' . $items . '</ul>'
            . '</section>';
    }

    /**
     * What a visitor is getting right now, in one line.
     *
     * The question an operator is asking here is whether the public can see the site and write to
     * it, so the answer is about visitors and not about the name of a mode.
     */
    private function publicSiteSummary(string $mode): string
    {
        return match ($mode) {
            OperationsMode::MAINTENANCE  => __('Visitors see the maintenance page', 'corex'),
            OperationsMode::COMING_SOON  => __('Visitors see the coming-soon page', 'corex'),
            OperationsMode::FORMS_PAUSED => __('Open to visitors, forms closed', 'corex'),
            default                      => __('Open to visitors', 'corex'),
        };
    }

    private function sectionUrl(string $section): string
    {
        return add_query_arg(
            ['page' => 'corex-operations-security', 'tab' => $section],
            admin_url('admin.php'),
        );
    }

    /** What the host and configuration declare, which CoreX reads and never writes. */
    private function environmentType(): string
    {
        return function_exists('wp_get_environment_type')
            ? (string) wp_get_environment_type()
            : '';
    }

    /**
     * Said out loud when the declared mode and the WordPress environment disagree (FR-014).
     *
     * Only when the mode was actually **declared**: a site that has merely inherited its mode from
     * `wp_get_environment_type()` cannot conflict with it, and warning there would be noise on
     * every fresh install.
     *
     * The wording is careful not to imply CoreX can change the environment. It cannot, and saying
     * otherwise would invite someone to try to fix a hosting setting from this screen.
     */
    private function environmentConflictNotice(): string
    {
        $environment = $this->environmentType();
        $mode        = $this->store->current();

        // WordPress's `local` is CoreX's development (spec 113): the two are the same answer.
        $comparable = $environment === 'local' ? OperationsMode::DEVELOPMENT : $environment;

        if (! $this->store->isDeclared() || $environment === '' || $comparable === $mode) {
            return '';
        }

        return $this->page->state(
            'warning',
            __('Environment and mode differ', 'corex'),
            sprintf(
                /* translators: 1: WordPress environment type, 2: declared CoreX operations mode. */
                __('WordPress reports this as a %1$s environment, while CoreX is set to %2$s. Both are shown because they mean different things: the environment is declared by your hosting or wp-config.php, and the CoreX mode is what you have told CoreX about how this site should behave. Changing the mode here does not change the environment.', 'corex'),
                $environment,
                $mode,
            ),
        );
    }

    /** The refusal of a mode a lock does not allow, naming the lock. */
    private function lockedNotice(): string
    {
        $lock = $this->store->lock();

        return $lock === null
            ? __('That mode cannot be chosen on this site.', 'corex')
            : sprintf(
                /* translators: %s: where the environment is set. */
                __('That mode cannot be chosen: %s sets this site\'s environment. Nothing was changed.', 'corex'),
                $lock->source(),
            );
    }

    /** A PRG success/error notice after a mode change (read-only query args; no state change here). */
    private function statusNotice(): string
    {
        // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- read-only status display after a PRG redirect.
        $status = isset($_GET['corex_status']) ? sanitize_key(wp_unslash($_GET['corex_status'])) : '';
        if ($status === '') {
            return '';
        }

        if (str_starts_with($status, 'preview_')) {
            return $this->previewLinkNotice(substr($status, strlen('preview_')));
        }

        if ($status === ModeChangeResult::SAVED) {
            return $this->savedToast($this->modeSentence());
        }
        if ($status === VisitorMessagesController::SAVED) {
            return $this->savedToast(__('Messages saved.', 'corex'));
        }

        // A confirmation still owed and a blocked launch are said inside the mode panel, beside
        // what they ask for.
        [$tone, $message] = match ($status) {
            // Distinct from 'saved' on purpose: nothing was written and nothing was logged, and a
            // success message over a change that did not happen teaches the operator that this
            // notice means nothing, on the screen where it has to mean something.
            'unchanged' => ['info', __('No change: the site was already in that mode.', 'corex')],
            'failed'  => ['error', sprintf(
                /* translators: %s: the operations mode the site is still in. */
                __('The mode was not changed: the site is still in %s. Try again.', 'corex'),
                $this->currentModeLabel(),
            )],
            'invalid' => ['error', __('That is not a valid operations mode.', 'corex')],
            'locked'  => ['error', $this->lockedNotice()],
            default   => ['', ''],
        };

        if ($message === '') {
            return '';
        }

        $notice = $this->page->state($tone, __('Operations mode', 'corex'), $message);

        return $tone === 'error'
            ? '<div id="' . esc_attr(ModePanel::REFUSAL_ID) . '" tabindex="-1">' . $notice . '</div>'
            : $notice;
    }

    /**
     * What happened to the preview link, after an action that made no new one. A new link is not
     * reported here: it is shown once by {@see PreviewLinkController}, on the response that made it.
     */
    private function previewLinkNotice(string $status): string
    {
        [$tone, $message] = match ($status) {
            PreviewLinkResult::REVOKED => ['success', __('Preview link revoked. Anybody who was using it now sees the coming-soon page.', 'corex')],
            PreviewLinkResult::EXISTS  => ['info', __('A preview link already exists, and it was left as it is. Regenerate it to replace it.', 'corex')],
            PreviewLinkResult::NONE    => ['info', __('There is no preview link to change.', 'corex')],
            PreviewLinkResult::NOT_COMING_SOON => ['warning', __('A preview link exists only while the site is in Coming soon.', 'corex')],
            PreviewLinkResult::INVALID => ['error', __('That is not something that can be done to the preview link.', 'corex')],
            default                    => ['', ''],
        };

        return $message === '' ? '' : $this->page->state($tone, __('Preview link', 'corex'), $message);
    }

    /**
     * The preview link (spec 101, US4): whether one exists, when it was made and by whom, and the
     * controls for it. Present only while the site is in Coming soon, because a link exists only
     * then.
     *
     * The link itself is never here. What is stored cannot be turned back into it (FR-013), so
     * the card says that one exists and offers to replace it; the address is shown once, by
     * {@see PreviewLinkController}, when it is made.
     */
    private function previewLinkCard(): string
    {
        if ($this->store->current() !== OperationsMode::COMING_SOON) {
            return '';
        }

        $issued = $this->preview->issued();

        if ($issued === null) {
            $state    = '<p class="corex-opsec__detail">' . esc_html__('No preview link exists.', 'corex') . '</p>';
            $controls = $this->previewLinkForm(PreviewLinkService::CREATE, __('Create preview link', 'corex'), true);
        } else {
            $user = $issued['user'] > 0 ? get_userdata($issued['user']) : false;
            $when = $this->dateTime->format($issued['time'], AdminDateTime::FULL, __('Time not recorded', 'corex'));

            $state = '<p class="corex-opsec__detail">' . esc_html__('A preview link exists.', 'corex') . ' '
                . esc_html__('Created by', 'corex') . ' '
                // A person's name is data, not a word to translate, and keeps its own direction.
                . ($user
                    ? '<span translate="no"><bdi>' . esc_html($user->display_name) . '</bdi></span>'
                    : esc_html__('system', 'corex'))
                . ' · ' . $when->toHtml() . '</p>'
                . '<p class="corex-opsec__detail">'
                . esc_html__('The link was shown once, when it was made, and cannot be shown again. If it is lost, regenerate it: the old one stops working.', 'corex')
                . '</p>';
            $controls = $this->previewLinkForm(PreviewLinkService::REGENERATE, __('Regenerate link', 'corex'), true)
                . $this->previewLinkForm(PreviewLinkService::REVOKE, __('Revoke link', 'corex'), false);
        }

        return '<section class="corex-surface corex-opsec__preview">'
            . '<p class="corex-admin__eyebrow">' . esc_html__('PREVIEW LINK', 'corex') . '</p>'
            . '<h2>' . esc_html__('Show the site to somebody without an account', 'corex') . '</h2>'
            . '<p class="corex-opsec__detail">'
            . esc_html__('One secret link. Whoever opens it sees the real site in that browser for 14 days, with a banner saying it is a private preview. It gives no access to the admin, and it stops working when you regenerate or revoke it, or when the site leaves Coming soon.', 'corex')
            . '</p>'
            . $state
            . '<div class="corex-opsec__preview-actions">' . $controls . '</div>'
            . '</section>';
    }

    /**
     * One button, as its own form: each action on the link is a separate, nonce-gated POST.
     */
    private function previewLinkForm(string $operation, string $label, bool $primary): string
    {
        return '<form method="post" action="' . esc_url(admin_url('admin-post.php')) . '">'
            . '<input type="hidden" name="action" value="' . esc_attr(PreviewLinkController::ACTION) . '" />'
            . '<input type="hidden" name="' . esc_attr(PreviewLinkController::OPERATION) . '" value="' . esc_attr($operation) . '" />'
            . wp_nonce_field(PreviewLinkController::ACTION, PreviewLinkController::NONCE, true, false)
            . '<button type="submit" class="button' . ($primary ? ' button-primary' : '') . '">'
            . esc_html($label) . '</button>'
            . '</form>';
    }

    /** The mode panel, saying first when the environment and the declared mode are not the same. */
    private function modePanelCard(ReadinessSnapshot $snapshot): string
    {
        return $this->environmentConflictNotice() . $this->modePanel->render(
            $snapshot,
            $this->asked('mode'),
            $this->asked('corex_status'),
            $this->askedList('corex_started'),
        );
    }

    /** What a change of mode did: the mode the site is in now, read from the store and never from the address. */
    private function modeSentence(): string
    {
        return sprintf(
            $this->asked('corex_inherited') === '1'
                /* translators: %s: operations mode. */
                ? __('The site stays in %s. That is now chosen here, so it no longer follows WordPress\'s environment type.', 'corex')
                /* translators: %s: operations mode. */
                : __('The site is now in %s.', 'corex'),
            $this->currentModeLabel(),
        );
    }

    /**
     * What was saved, and what became of the page cache (FR-004b). CoreX asks the cache plugin; it
     * cannot see whether every page went. One that could not be asked stays on screen until dismissed.
     */
    private function savedToast(string $sentence): string
    {
        $asked    = $this->cacheNames('corex_cache');
        $failed   = $this->cacheNames('corex_cache_failed');

        if ($asked !== '') {
            /* translators: %s: the name of a page cache plugin. */
            $sentence .= ' ' . sprintf(__('%s was asked to clear its page cache.', 'corex'), $asked);
        }
        if ($failed !== '') {
            /* translators: %s: the name of a page cache plugin. */
            $sentence .= ' ' . sprintf(__('The page cache of %s could not be cleared. Clear it there, or visitors may keep seeing the site as it was.', 'corex'), $failed);
        }

        return '<div class="corex-toast corex-toast--' . ($failed === '' ? 'success" role="status"' : 'warning" role="alert" tabindex="-1" data-corex-toast-stays')
            . ' data-corex-toast><p class="corex-toast__message">' . esc_html($sentence) . '</p>'
            . '<button type="button" class="corex-toast__dismiss" data-corex-toast-dismiss aria-label="'
            . esc_attr__('Dismiss', 'corex') . '">&times;</button></div>';
    }

    /** The product names of the page cache plugins an argument lists: only the ones CoreX knows. */
    private function cacheNames(string $argument): string
    {
        $known = array_filter($this->askedList($argument), static fn (string $key): bool => PageCachePurge::label($key) !== $key);

        return $known === [] ? '' : wp_sprintf_l('%l', array_map(PageCachePurge::label(...), array_values($known)));
    }

    private function currentModeLabel(): string
    {
        return $this->modes->describe($this->store->current())['label'];
    }

    /** A read-only argument of this address, set by a redirect to say what to show. */
    private function asked(string $argument): string
    {
        // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- read-only display after a PRG redirect; it changes nothing.
        $value = $_GET[$argument] ?? '';

        return is_string($value) ? sanitize_key(wp_unslash($value)) : '';
    }

    /** @return list<string> */
    private function askedList(string $argument): array
    {
        // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- read-only display after a PRG redirect; it changes nothing.
        $value = $_GET[$argument] ?? '';

        return is_string($value)
            ? array_values(array_filter(array_map(sanitize_key(...), explode(',', (string) wp_unslash($value)))))
            : [];
    }

    /**
     * The hardening checks: the "Security and hosting" group of the one launch checklist, in the
     * same words as the Environment tab and the wizard's launch step (spec 118, US-SEC-09). In
     * Development and Staging the ones that matter only on a live site have a card of their own,
     * with no count (spec 124, FR-018).
     */
    private function checksCard(ReadinessSnapshot $snapshot): string
    {
        $mode   = $this->store->current();
        $launch = $this->checklist->forMode($snapshot, ReadinessWords::GATE, $mode);
        $group  = $this->group($launch, ReadinessSnapshot::GROUP_SECURITY);
        $later  = $this->group($launch, LaunchChecklist::GROUP_BEFORE_LIVE);
        $split  = $later['rows'] !== [];
        $label  = $this->modes->describe($mode)['label'];

        return '<section class="corex-surface corex-opsec__checks">'
            . '<header class="corex-opsec__checks-head"><h2>' . esc_html__('Hardening checks', 'corex') . '</h2>'
            . '<span class="corex-opsec__count">' . esc_html($group['count']) . '</span></header>'
            . $this->markup->progress(__('Hardening checks', 'corex'), $group['done'], $group['total'], $group['count'])
            . ($split ? $this->checksIntro(sprintf(
                /* translators: %s: the name of the site's mode, Development or Staging. */
                __('These matter in every mode, %s included.', 'corex'),
                $label,
            )) : '')
            . $this->markup->rows($group['rows']) . '</section>'
            . ($split ? $this->beforeLiveCard($later, $label) : '');
    }

    /**
     * The checks that matter only on a live site, while this one is not.
     *
     * @param array{title:string,rows:list<array<string,mixed>>} $group
     */
    private function beforeLiveCard(array $group, string $modeLabel): string
    {
        return '<section class="corex-surface corex-opsec__checks">'
            . '<header class="corex-opsec__checks-head"><h2>' . esc_html($group['title']) . '</h2></header>'
            . $this->checksIntro(sprintf(
                /* translators: %s: the name of the site's mode, Development or Staging. */
                __('These matter only on a live site, so they are not counted as warnings while the site is in %s. Going live checks them again.', 'corex'),
                $modeLabel,
            ))
            . $this->markup->rows($group['rows']) . '</section>';
    }

    private function checksIntro(string $text): string
    {
        return '<p class="corex-opsec__detail">' . esc_html($text) . '</p>';
    }

    /**
     * One group of the checklist, or an empty one.
     *
     * @param array{groups:list<array<string,mixed>>} $launch
     *
     * @return array{key:string,title:string,done:int,total:int,count:string,rows:list<array<string,mixed>>}
     */
    private function group(array $launch, string $key): array
    {
        foreach ($launch['groups'] as $group) {
            if ($group['key'] === $key) {
                return $group;
            }
        }

        return ['key' => $key, 'title' => '', 'done' => 0, 'total' => 0, 'count' => '', 'rows' => []];
    }

    /**
     * How many checks of one group are not ready, for the summary's own row.
     *
     * @param array{groups:list<array<string,mixed>>} $launch
     */
    private function open(array $launch, string $key): int
    {
        $group = $this->group($launch, $key);

        return $group['total'] - $group['done'];
    }

    /**
     * How many checks of one group are known not to be met: one that could not be read may well be.
     *
     * @param array{groups:list<array<string,mixed>>} $launch
     */
    private function blocking(array $launch, string $key): int
    {
        return count(array_filter(array_column($this->group($launch, $key)['rows'], 'blocks')));
    }

    /**
     * The config as the script reads it, types kept. `wp_localize_script()` prints every top-level
     * `true` as "1" and every number as text, which a screen that compares `=== true` or counts reads
     * wrongly. The hex flags keep a stored value from closing the script element.
     */
    private function securityConfigScript(): string
    {
        $flags = JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_QUOT;

        return 'window.corexSecurity = ' . (string) wp_json_encode($this->securityConfig(), $flags) . ';';
    }

    /**
     * @return array<string,mixed>
     */
    private function securityConfig(): array
    {
        return [
            'restUrl' => esc_url_raw(rest_url('corex/v1/security')),
            'nonce' => wp_create_nonce('wp_rest'),
            'mode' => $this->store->current(),
            'readiness' => $this->readinessPayload(),
            'loginPolicy' => $this->loginPayload->of($this->loginSettings->current()),
            // The rows and counts a release answers with (spec 124, FR-017), so the panel is drawn on
            // load and redrawn after a release from one shape.
            ...$this->lockoutRows->payload(new DateTimeImmutable('now')),
            'activity' => $this->activityPayload(),
            'recoveryCommand' => 'wp corex security reset-login',
            'recoveryActive' => $this->recovery->active(),
        ];
    }

    /**
     * What the overview says about wp-login.php and wp-admin: "Hidden" only when the login guard
     * hides them (spec 114, US-SAFE-11), which needs protection on as well as hiding. It read the
     * hiding setting alone, so a fresh install said "Hidden" while the login form was served.
     * While recovery is on they answer whatever the settings say (spec 112, FR-022).
     *
     * Since spec 124 (FR-013) each address has its own switch, so the value says what each does when
     * only one is hidden. With wp-login.php hidden and the admin not, a signed-out visit to the admin
     * is redirected to the own address, which the note says (DECISIONS #628, amended).
     *
     * @return array{0:string,1:string,2:string} the value, the section it links to, and a note
     */
    private function defaultEndpointsState(LoginProtectionSettings $policy): array
    {
        $state = LoginAddressState::of($policy, $this->recovery->active());

        if ($state === LoginAddressState::RECOVERY) {
            return [
                __('Recovery active: the default login is reachable', 'corex'),
                'login',
                __('Recovery ends when the COREX_LOGIN_UNGUARD line is removed from wp-config.php.', 'corex'),
            ];
        }

        $loginHidden = $state === LoginAddressState::HIDDEN;

        return match (true) {
            $loginHidden && $policy->hideAdmin => [_x('Hidden', 'state of the default login addresses', 'corex'), 'login', ''],
            $loginHidden => [
                __('wp-login.php hidden, wp-admin reachable', 'corex'),
                'login',
                __('A signed-out visit to wp-admin is sent to the login address, so the address is not private. Hide the admin as well to keep it private.', 'corex'),
            ],
            $policy->hideAdmin => [__('wp-login.php reachable, wp-admin hidden', 'corex'), 'login', ''],
            default => [_x('Open', 'state of the default login addresses', 'corex'), 'login', ''],
        };
    }

    /**
     * The one launch checklist for the Environment tab's panel, in the gate's words (spec 118), with
     * the snapshot's hash and blockers the mode form already relied on.
     *
     * @return array<string,mixed>
     */
    private function readinessPayload(): array
    {
        $snapshot = $this->readiness->fromCurrentSite(new DateTimeImmutable('now'));

        return [
            'target_hash'   => $snapshot->targetHash(),
            'blocking_keys' => $snapshot->blockingKeys(),
        ] + $this->checklist->build($snapshot, ReadinessWords::GATE, $this->store->current());
    }

    /**
     * @return list<array{id:string,kind:string,label:string,tone:string,occurred_at:string}>
     */
    private function activityPayload(): array
    {
        return array_map(function (array $entry): array {
            $label = sprintf(
                /* translators: 1: old operations mode, 2: new operations mode. */
                __('Operations mode changed from %1$s to %2$s', 'corex'),
                (string) $entry['from'],
                (string) $entry['to'],
            );

            return [
                'id' => (string) ($entry['time'] . '-' . $entry['to']),
                'kind' => 'operations.mode.changed',
                'label' => $label,
                'tone' => 'info',
                // `gmdate`, not `wp_date`: both name the same instant, but `wp_date(DATE_ATOM)`
                // writes it with the site's offset while every other machine value in CoreX
                // (the lockout rows' `locked_until` included, and the whole persistence layer) is
                // UTC. Two conventions in one payload is a question a future reader has to answer
                // before they can trust either.
                'occurred_at' => $entry['time'] > 0
                    ? gmdate(DATE_ATOM, (int) $entry['time'])
                    : '',
            ];
        }, $this->store->history(8));
    }
}
