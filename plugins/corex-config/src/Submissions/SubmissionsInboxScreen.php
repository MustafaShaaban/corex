<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Submissions;

defined('ABSPATH') || exit;

use Corex\Access\CorexAbility;
use Corex\Admin\AdminPage;
use Corex\Admin\Frame\ScreenList;
use Corex\Config\AdminUi\ScreenAsset;
use Corex\Config\Forms\FlowFilterOptions;
use Corex\Config\Retention\RetentionCards;
use Corex\Config\Retention\RetentionOutcome;
use Corex\Config\Retention\SubmissionRetention;
use Corex\Config\Settings\SettingsPages;
use Corex\Security\Admin\AdminGuard;

/**
 * The Inbox's page: its heading with the line of counts, the mount of its client, and, while
 * submissions are past their period, applying the retention to them.
 */
final class SubmissionsInboxScreen
{
    private string $hook = '';

    public function __construct(
        private readonly AdminGuard $guard,
        private readonly AdminPage $page,
        private readonly SubmissionRetention $retention,
        private readonly FlowFilterOptions $flows,
        private readonly RetentionCards $retentionCards,
        private readonly RetentionOutcome $retentionOutcome,
        private readonly SettingsPages $settings,
        private readonly SubmissionCounts $counts,
        private readonly SubmissionAccessPolicy $access,
        private readonly SubmissionInboxReader $submissions,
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
            ScreenList::titleOf('submissions'),
            ScreenList::titleOf('submissions'),
            $this->capability(),
            'corex-submissions',
            [$this, 'render'],
            26,
        );
    }

    public function maybeEnqueue(string $hook): void
    {
        if ($hook !== $this->hook || $this->hook === '') {
            return;
        }

        $base = dirname(__DIR__, 2);
        $asset = is_file($base . '/build/admin/index.asset.php')
            ? require $base . '/build/admin/index.asset.php'
            : ['dependencies' => [], 'version' => 'dev'];
        $dependencies = array_map('strval', (array) ($asset['dependencies'] ?? []));
        $dependencies[] = 'corex-runtime';

        wp_enqueue_script(
            'corex-submissions-inbox',
            plugins_url('build/admin/index.js', $base . '/corex-config.php'),
            array_values(array_unique($dependencies)),
            (string) ($asset['version'] ?? 'dev'),
            true,
        );
        wp_enqueue_style(
            'corex-submissions-inbox',
            plugins_url('assets/submissions-admin.css', $base . '/corex-config.php'),
            ['corex-admin-shell'],
            ScreenAsset::version($base . '/assets/submissions-admin.css'),
        );
        wp_localize_script('corex-submissions-inbox', 'corexSubmissions', $this->configuration());
        wp_set_script_translations('corex-submissions-inbox', 'corex', $base . '/languages');
    }

    /**
     * What the inbox's script is told about this site and this person.
     *
     * @return array{restUrl:string,nonce:string,flows:array<int|string,mixed>,mailSettingsUrl:string,keeping:array{text:string,url:string}}
     */
    public function configuration(): array
    {
        return [
            'restUrl' => esc_url_raw(rest_url('corex/v1/submissions')),
            'nonce' => wp_create_nonce('wp_rest'),
            // Real form names to filter by. The inbox asked for a numeric flow ID, which nobody
            // knows. Empty when the forms add-on is absent — the filter drops, the screen works.
            'flows' => $this->formsToFilterBy(),
            // Where delivery is switched on, for a person who may switch it. The reply box links
            // there when replies are not being delivered; anybody else is told who can (spec 106).
            'mailSettingsUrl' => $this->guard->authorized(CorexAbility::MANAGE_SETTINGS)
                ? esc_url_raw(admin_url('admin.php?page=corex-settings-config&corex_tab=mail'))
                : '',
            'keeping' => $this->keeping(),
        ];
    }

    /**
     * How long submissions are kept, and the page where that is set for a person who may open it
     * (spec 133, FR-041).
     *
     * @return array{text:string,url:string}
     */
    private function keeping(): array
    {
        $days = $this->retention->days();

        return [
            'text' => $days > 0
                /* translators: %d: how many days a submission is kept. */
                ? sprintf(_n('Kept for %d day. Applied by hand.', 'Kept for %d days. Applied by hand.', $days, 'corex'), $days)
                : __('Kept until someone deletes them.', 'corex'),
            'url' => $this->guard->authorized(CorexAbility::MANAGE_SETTINGS) ? esc_url_raw($this->settings->url('retention')) : '',
        ];
    }

    /**
     * Every form for a manager. For someone with an assigned-only inbox, only the flows they have
     * work in: the names of the others are not theirs to read (spec 122, FR-013).
     *
     * @return list<array{id:int,name:string,slug:string}>
     */
    private function formsToFilterBy(): array
    {
        if ($this->manages()) {
            return $this->flows->all();
        }
        $scope = $this->access->scopeFor(get_current_user_id());
        $theirs = $scope === null ? [] : $this->submissions->flowIdsIn($scope);

        return array_values(array_filter(
            $this->flows->all(),
            static fn (array $form): bool => in_array((int) $form['id'], $theirs, true),
        ));
    }

    public function render(): void
    {
        if (! $this->authorized()) {
            echo $this->page->permissionDenied('submissions');

            return;
        }

        // The client draws Export here: what it exports is what the person has filtered or ticked.
        $export = static fn (string $actions): string => $actions . '<span id="corex-inbox-export"></span>';
        add_filter('corex_admin_header_actions', $export);
        echo $this->page->open('submissions', ScreenList::titleOf('submissions'), $this->countsLine());
        remove_filter('corex_admin_header_actions', $export);

        echo ($this->manages() ? $this->retentionOutcome->notice() : '')
            . '<div id="corex-submissions-app" aria-live="polite"></div>'
            . $this->retentionCards->onInbox();
        echo $this->page->close();
    }

    /** The counts as the page opens. The client writes them again with each answer of the list. */
    private function countsLine(): string
    {
        $scope = $this->access->scopeFor(get_current_user_id());

        return $scope === null ? '' : $this->counts->of($scope)['line'];
    }

    /**
     * Managers open the screen by their ability. Someone routing gave work to opens it as anyone
     * signed in may, and sees only what is theirs (spec 122, FR-013): WordPress asks for this
     * capability before the screen draws, so it is the one they hold.
     */
    private function capability(): string
    {
        return ! $this->manages() && $this->authorized() ? 'read' : CorexAbility::MANAGE_SUBMISSIONS;
    }

    private function manages(): bool
    {
        return $this->guard->authorized(CorexAbility::MANAGE_SUBMISSIONS)
            || $this->guard->authorized('manage_options');
    }

    private function authorized(): bool
    {
        return $this->manages() || $this->access->scopeFor(get_current_user_id()) !== null;
    }
}
