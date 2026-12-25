<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Settings;

use Corex\Access\AbilityCheck;
use Corex\Access\CorexAbility;
use Corex\Access\SiteAdministration;
use Corex\Admin\AdminPage;
use Corex\Admin\Frame\ScreenList;
use Corex\Config\Access\ScreenAccess;
use Corex\Config\AdminUi\ScreenAsset;
use Corex\Config\Overview\Facts\OverviewReader;
use Corex\Config\Overview\Facts\OverviewReading;
use Corex\Config\Overview\OverviewHeader;
use Corex\Config\Overview\OverviewRenderer;
use Corex\Security\Admin\AdminGuard;

defined('ABSPATH') || exit;

/**
 * The CoreX Overview and Settings screens. Writes stay on the shared AdminGuard.
 *
 * Settings is a set of pages (spec 119): this class finds the page an address asks for, draws it
 * with its place in the rail, and saves it: verify, save that page, keep the result, redirect.
 *
 * Both screens open for their own ability, and read-only for the view ability (spec 117, FR-013).
 */
final class AdminDashboard
{
    private const OVERVIEW = OverviewHeader::SCREEN;

    private string $hook = '';
    private string $settingsHook = '';

    public function __construct(
        private readonly SettingsPages $pages,
        private readonly SettingsPageRenderer $renderer,
        private readonly SettingsSaver $saver,
        private readonly SettingsSaveFlash $flash,
        private readonly SettingsSectionStates $states,
        private readonly AdminGuard $guard,
        private readonly AdminPage $page,
        private readonly OverviewRenderer $overview,
        private readonly OverviewReader $reader,
        private readonly OverviewHeader $header,
        private readonly ScreenAccess $access,
        private readonly AbilityCheck $abilities,
        /** Changing how the whole site delivers mail needs it (spec 117, FR-008). */
        private readonly SiteAdministration $administration,
        private readonly FieldAssets $fields,
    ) {
    }

    public function register(): void
    {
        add_action('admin_menu', [$this, 'menu']);
        add_action('admin_init', [$this, 'maybeSave']);
        add_action('admin_init', [$this, 'followMovedAddress']);
        add_action('admin_enqueue_scripts', [$this, 'maybeEnqueue']);
        add_filter('removable_query_args', [$this, 'removableQueryArgs']);
    }

    /**
     * A save's id is for the one drawing of the page it redirects to: WordPress takes it out of
     * the address bar once the page has loaded, so a bookmark or a copied link does not carry it.
     *
     * @param array<int,string> $args
     *
     * @return array<int,string>
     */
    public function removableQueryArgs(array $args): array
    {
        $args[] = SettingsSaveFlash::QUERY_ARG;

        return $args;
    }

    public function menu(): void
    {
        $this->hook = (string) add_menu_page(
            __('CoreX Framework', 'corex'),
            __('COREX FRAMEWORK', 'corex'),
            $this->access->menuCapability(self::OVERVIEW),
            'corex-settings',
            [$this, 'render'],
            'dashicons-layout',
            58,
        );

        add_submenu_page(
            'corex-settings',
            ScreenList::titleOf('overview'),
            ScreenList::titleOf('overview'),
            $this->access->menuCapability(self::OVERVIEW),
            'corex-settings',
            [$this, 'render'],
            0,
        );

        $this->settingsHook = (string) add_submenu_page(
            'corex-settings',
            ScreenList::titleOf('settings'),
            ScreenList::titleOf('settings'),
            $this->access->menuCapability(SettingsPages::SCREEN),
            SettingsPages::SCREEN,
            [$this, 'renderSettings'],
            40,
        );
    }

    public function maybeEnqueue(string $hook): void
    {
        if (! in_array($hook, [$this->hook, $this->settingsHook], true)) {
            return;
        }

        $dir  = dirname(__DIR__, 2);
        $base = $dir . '/corex-config.php';

        if ($hook !== $this->settingsHook) {
            wp_enqueue_style(
                'corex-control-panel',
                plugins_url('assets/control-panel.css', $base),
                ['corex-admin-shell'],
                ScreenAsset::version($dir . '/assets/control-panel.css'),
            );

            $this->enqueueOverview($base);

            return;
        }

        $this->fields->style();
        $this->fields->mediaPicker();
        wp_enqueue_style(
            'corex-settings',
            plugins_url('assets/settings.css', $base),
            ['corex-admin-shell', FieldAssets::STYLE],
            ScreenAsset::version($dir . '/assets/settings.css'),
        );
        wp_enqueue_script(
            'corex-settings',
            plugins_url('assets/settings.js', $base),
            [FieldAssets::MEDIA, 'corex-runtime'],
            ScreenAsset::version($dir . '/assets/settings.js'),
            true,
        );
        wp_localize_script('corex-settings', 'corexSettings', [
            'restUrl' => esc_url_raw(rest_url('corex/v1')),
            'nonce'   => wp_create_nonce('wp_rest'),
            'i18n'    => [
                'testing'    => __('Testing…', 'corex'),
                'testFailed' => __('The test request failed. Check your connection and try again.', 'corex'),
                'removing'   => __('Removed when you save.', 'corex'),
            ],
        ]);
    }

    /** The Submissions card's form filter without leaving the page (spec 133, FR-033). */
    private function enqueueOverview(string $base): void
    {
        wp_enqueue_script(
            'corex-overview',
            plugins_url('assets/overview.js', $base),
            [],
            ScreenAsset::version(dirname($base) . '/assets/overview.js'),
            true,
        );
        wp_localize_script('corex-overview', 'corexOverview', [
            /* translators: %s: the name of the form whose numbers stay on the screen, or "All forms". */
            'failed' => __('The numbers could not be loaded. These are still for: %s.', 'corex'),
        ]);
    }

    public function render(): void
    {
        if (! $this->access->opens(self::OVERVIEW)) {
            echo $this->page->permissionDenied('overview');

            return;
        }

        $reading = $this->requestedReading();
        $periods = fn (string $actions): string => $this->header->periods($reading) . $actions;
        add_filter('corex_admin_header_actions', $periods);
        echo $this->page->open(
            'overview',
            $this->header->title($reading),
            eyebrow: ScreenList::titleOf('overview'),
            readOnly: $this->access->readOnly(self::OVERVIEW),
            eyebrowNote: $this->header->version(),
        );
        remove_filter('corex_admin_header_actions', $periods);

        echo $this->overview->render($reading);
        echo $this->page->close();
    }

    /** The period and the form the address asks for. A read-only choice of what to show, so no nonce. */
    private function requestedReading(): OverviewReading
    {
        // phpcs:disable WordPress.Security.NonceVerification.Recommended -- choosing what to show.
        $period = isset($_GET['period']) ? sanitize_text_field(wp_unslash($_GET['period'])) : '';
        $form   = isset($_GET['form']) ? sanitize_text_field(wp_unslash($_GET['form'])) : '';
        // phpcs:enable

        return $this->reader->open($period, $form, current_datetime());
    }

    public function renderSettings(): void
    {
        if (! $this->access->opens(SettingsPages::SCREEN)) {
            echo $this->page->permissionDenied('settings');

            return;
        }

        $page     = $this->requestedPage();
        $readOnly = $this->access->readOnly(SettingsPages::SCREEN);

        // An address for a page that does not exist, or whose add-on is not installed.
        if ($page === null || $this->states->forPage($page) === SettingsSectionState::Hidden) {
            echo $this->page->open('settings', ScreenList::titleOf('settings'), '', '', $this->subnav(''), readOnly: $readOnly);
            echo $this->pageChooser('');
            echo $this->page->state(
                'info',
                __('This page is not available', 'corex'),
                __('It belongs to an add-on that is not installed on this site, or it does not exist. Choose another Settings page.', 'corex'),
            );
            echo $this->page->close();

            return;
        }

        echo $this->page->open('settings', $page->title, $page->description, ScreenList::titleOf('settings'), $this->subnav($page->key), readOnly: $readOnly);
        echo $this->pageChooser($page->key);
        echo $this->renderer->render(
            $page,
            // The form posts to an address with a new save id, and its save redirects back to it,
            // so the page drawn after it says what this save did, whatever else was saved meanwhile.
            add_query_arg(SettingsSaveFlash::QUERY_ARG, $this->flash->newSave(), $this->pages->url($page->key)),
            // A read-only page has nothing to send, so it carries no nonce to send it with.
            $readOnly ? '' : wp_nonce_field('corex_settings', 'corex_settings_nonce', true, false),
            $this->flash->take(get_current_user_id(), $page->key, $this->requestedSave()),
            $readOnly,
            $this->administration->userAdministersSite(get_current_user_id()),
        );
        echo $this->page->close();
    }

    /**
     * Saves the page that was posted, keeps what happened for the person who saved, and sends
     * the browser to the page, so a reload never sends the form again (spec 119, FR-006).
     */
    public function maybeSave(): void
    {
        // The nonce first: a post another site makes a person's browser send is neither a save nor
        // a refusal of theirs.
        if (! $this->guard->hasValidNonce('corex_settings_nonce', 'corex_settings')) {
            return;
        }

        // A save from someone without "Manage settings", the holder of the view ability among them,
        // is refused with the standard refusal and recorded once (spec 117, FR-005, FR-014).
        if (! $this->abilities->allows(CorexAbility::MANAGE_SETTINGS, SettingsPages::SCREEN)) {
            wp_die(
                esc_html__('You can read these settings but not change them.', 'corex'),
                esc_html__('Access denied', 'corex'),
                ['response' => 403],
            );
        }

        $pageKey = isset($_POST['corex_settings_page']) ? sanitize_key(wp_unslash($_POST['corex_settings_page'])) : '';
        $userId  = get_current_user_id();
        // A post that names no Settings page, or one that does not exist, writes nothing, and the
        // first page says so rather than drawing as if nothing had been asked. How the whole site
        // delivers mail is left as it is unless a site administrator saves (spec 117, FR-008).
        $result = $this->saver->save($pageKey, wp_unslash($_POST), $userId, $this->administration->userAdministersSite(get_current_user_id()))
            ?? SettingsSaveResult::nothingSaved(SettingsPages::DEFAULT);

        // A form drawn before saves had ids posts none, and gets one here.
        $save = $this->requestedSave();
        $save = $save !== '' ? $save : $this->flash->newSave();
        $this->flash->keep($userId, $save, $result);
        wp_safe_redirect(add_query_arg(SettingsSaveFlash::QUERY_ARG, $save, $this->pages->url($result->page)), 303);
        exit;
    }

    /** An address of before the six pages goes to where its settings are now (spec 133, FR-033). */
    public function followMovedAddress(): void
    {
        // phpcs:disable WordPress.Security.NonceVerification.Recommended -- choosing which page to show.
        $isRead = ($_SERVER['REQUEST_METHOD'] ?? '') === 'GET' && ($_GET['page'] ?? '') === SettingsPages::SCREEN;
        $page   = isset($_GET['section']) ? sanitize_key(wp_unslash($_GET['section'])) : '';
        $tab    = isset($_GET['corex_tab']) ? sanitize_key(wp_unslash($_GET['corex_tab'])) : '';
        // phpcs:enable
        $moved = $isRead && ! wp_doing_ajax() ? $this->pages->moved($page, $tab) : null;
        if ($moved === null) {
            return;
        }

        wp_safe_redirect($moved);
        exit;
    }

    /**
     * The save named in the address: the one a form posts, or the one whose result the page
     * drawn after it says. Only an id the flash gives out is taken, so nothing else names a
     * stored value. Its result is found only under the person who saved, so no nonce.
     */
    private function requestedSave(): string
    {
        // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- reading which save to report.
        $save = isset($_GET[SettingsSaveFlash::QUERY_ARG]) ? sanitize_key(wp_unslash($_GET[SettingsSaveFlash::QUERY_ARG])) : '';

        return wp_is_uuid($save, 4) ? $save : '';
    }

    /** The page the address asks for. A read-only choice of what to show, so no nonce. */
    private function requestedPage(): ?SettingsPage
    {
        // phpcs:disable WordPress.Security.NonceVerification.Recommended -- choosing which page to show.
        $page = isset($_GET['section']) ? sanitize_key(wp_unslash($_GET['section'])) : '';
        $tab  = isset($_GET['corex_tab']) ? sanitize_key(wp_unslash($_GET['corex_tab'])) : '';
        // phpcs:enable

        return $this->pages->requested($page, $tab);
    }

    /**
     * The Settings pages for the rail, without those whose add-on is not installed.
     *
     * @return list<array{label:string,url:string,current:bool}>
     */
    private function subnav(string $current): array
    {
        $links = [];
        foreach ($this->pages->all() as $page) {
            if ($this->states->forPage($page) === SettingsSectionState::Hidden) {
                continue;
            }

            $links[] = ['label' => $page->title, 'url' => $this->pages->url($page->key), 'current' => $page->key === $current];
        }

        return $links;
    }

    /**
     * The same pages as a list to choose from, for a screen too narrow for the rail (spec 133). A
     * plain GET form, so its button opens the page chosen when scripts are off.
     */
    private function pageChooser(string $current): string
    {
        // Where no page is shown, the list says so: a browser would otherwise show the first one as chosen.
        $options = $current === '' ? '<option value="">' . esc_html__('Choose a page', 'corex') . '</option>' : '';
        foreach ($this->pages->all() as $page) {
            if ($this->states->forPage($page) !== SettingsSectionState::Hidden) {
                $options .= sprintf('<option value="%1$s"%2$s>%3$s</option>', esc_attr($page->key), selected($page->key, $current, false), esc_html($page->title));
            }
        }

        return sprintf(
            '<form method="get" action="%1$s" class="corex-settings-chooser" data-corex-settings-chooser>'
            . '<input type="hidden" name="page" value="%2$s" /><label for="corex-settings-chooser">%3$s</label>'
            . '<select id="corex-settings-chooser" name="section">%4$s</select><button type="submit" class="button">%5$s</button></form>',
            esc_url(admin_url('admin.php')),
            esc_attr(SettingsPages::SCREEN),
            esc_html__('Section', 'corex'),
            $options,
            esc_html__('Open', 'corex'),
        );
    }
}
