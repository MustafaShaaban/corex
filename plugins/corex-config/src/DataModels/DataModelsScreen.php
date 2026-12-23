<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\DataModels;

use Corex\Access\CorexAbility;
use Corex\Admin\AdminPage;
use Corex\Admin\Frame\ScreenList;
use Corex\Config\AdminUi\ScreenAsset;
use Corex\Config\Data\DataSourceService;
use Corex\Config\Forms\FlowFilterOptions;
use Corex\Security\Admin\AdminGuard;

defined('ABSPATH') || exit;

/**
 * The single home for data: models, records, import, export, and migrations.
 *
 * Records used to live here AND on a separate "Data" screen that rendered the identical explorer
 * from an identical config — two menu entries for one screen. The Data screen is gone and its
 * address redirects here.
 *
 * That consolidation forces the permissions to be honest. MANAGE_DATA and MANAGE_DATA_MODELS are
 * independent (CorexAbilityCatalog: neither implies the other; only MANAGE_ADMIN implies both), and
 * this screen gated on MANAGE_DATA_MODELS while the records explorer inside it reads sources gated
 * on MANAGE_DATA. So a models-only user already got an explorer that could read nothing, and gating
 * the survivor on models alone would have cut off data-only users entirely. The screen therefore
 * admits either ability and each tab asks for the one it actually needs — the same either-ability
 * rule DataRestGateway and DataManagementController already apply to the REST side.
 */
final class DataModelsScreen
{
    private string $hook = '';

    public function __construct(
        private readonly AdminGuard $guard,
        private readonly AdminPage $page,
        private readonly DataSourceService $sources,
        private readonly FlowFilterOptions $flows,
        private readonly CapabilityFacts $facts,
    ) {
    }

    public function register(): void
    {
        add_action('admin_menu', [$this, 'menu']);
        add_action('admin_enqueue_scripts', [$this, 'maybeEnqueue']);
    }

    public function menu(): void
    {
        // add_submenu_page takes one capability, so it gets the one that admits either holder; the
        // real gate is render(), and each tab is gated on the ability it needs.
        $this->hook = (string) add_submenu_page(
            'corex-settings',
            ScreenList::titleOf('data-models'),
            ScreenList::titleOf('data-models'),
            $this->menuCapability(),
            'corex-data-models',
            [$this, 'render'],
            30,
        );
    }

    /**
     * The shell is echoed directly, as every other CoreX screen does.
     *
     * It used to pass through `wp_kses_post()`, which silently deleted every inline `<svg>` in the
     * chrome — `svg` is not in the allowed post tags. This screen alone lost the CoreX brand mark,
     * the rail icons and the notification bell's glyph, leaving an empty bell button that read as a
     * missing icon. AdminPage escapes each dynamic value at the point it interpolates it
     * (`esc_attr`/`esc_html`/`esc_url`), so the markup it returns is trusted CoreX chrome and
     * filtering it again removes correct output rather than adding safety.
     */
    public function render(): void
    {
        if (! $this->authorized()) {
            echo $this->page->permissionDenied('data-models');

            return;
        }

        echo $this->page->open(
            'data-models',
            ScreenList::titleOf('data-models'),
            __('Browse records and inspect schemas, then run capability-backed import, export, and migration workflows.', 'corex'),
        ) . '<div id="corex-data-models-app"></div>' . $this->page->close();
    }

    /**
     * The capability summary shown under the Models catalog.
     *
     * Takes the catalog the screen has already resolved rather than asking for it again: it is the
     * same answer for the same actor, and describing every source twice per render is work the
     * screen has already done.
     *
     * Degrading is {@see CapabilityFacts}'s job, and it does it per source — a site missing the
     * Forms module loses the forms section and keeps the rest. Catching again here would only turn
     * that partial answer into an empty one, and hide a real defect while doing it.
     *
     * @param  list<array<string,mixed>> $sources
     * @return array<string,mixed>
     */
    private function capabilityReport(array $sources): array
    {
        return (new CapabilityReport())->build($this->facts->gather($sources));
    }

    /** Either ability opens the screen; which tabs appear is decided per ability. */
    private function authorized(): bool
    {
        return $this->guard->authorized(CorexAbility::MANAGE_DATA)
            || $this->guard->authorized(CorexAbility::MANAGE_DATA_MODELS);
    }

    /**
     * The capability WordPress checks before drawing the menu entry.
     *
     * Whichever of the two this user holds — the entry must appear for either, and render() makes
     * the real decision.
     */
    private function menuCapability(): string
    {
        return current_user_can(CorexAbility::MANAGE_DATA_MODELS)
            ? CorexAbility::MANAGE_DATA_MODELS
            : CorexAbility::MANAGE_DATA;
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
        $deps = [...$asset['dependencies'], 'corex-runtime'];

        wp_enqueue_script(
            'corex-data-models',
            plugins_url('build/admin/index.js', $base . '/corex-config.php'),
            $deps,
            $asset['version'],
            true,
        );
        wp_enqueue_style(
            'corex-data',
            plugins_url('assets/data.css', $base . '/corex-config.php'),
            ['corex-admin-shell'],
            ScreenAsset::version($base . '/assets/data.css'),
        );
        wp_enqueue_style(
            'corex-data-models',
            plugins_url('assets/data-models.css', $base . '/corex-config.php'),
            ['corex-data'],
            ScreenAsset::version($base . '/assets/data-models.css'),
        );
        $actorId = get_current_user_id();
        $sources = $this->sources->catalog($actorId);

        wp_localize_script('corex-data-models', 'corexDataModels', [
            'restUrl' => esc_url_raw(rest_url('corex/v1/data')),
            // Exports of several models and the history of every export: outside `data/`, where
            // any word after it is taken for a source (spec 109, slice 2).
            'exportsUrl' => esc_url_raw(rest_url('corex/v1/data-exports')),
            'nonce' => wp_create_nonce('wp_rest'),
            'sources' => $sources,
            // Real form names for the records filter. NOTE: the explorer filters on the form SLUG
            // (meta corex_form_slug) while the submissions inbox filters on the flow ID
            // (meta corex_flow_id) — same list, different key.
            'flows' => $this->flows->all(),
            // Which tabs this user may open. Records needs `data` because that is what the sources
            // it reads are gated on; everything else reshapes the models themselves.
            'abilities' => [
                'data' => $this->guard->authorized(CorexAbility::MANAGE_DATA),
                'models' => $this->guard->authorized(CorexAbility::MANAGE_DATA_MODELS),
            ],
            // What is registered, what it can do, and what is half-configured (spec 074, FR-5).
            // Shown alongside the models rather than on a screen of its own: the question it
            // answers is the one the Models catalog raises.
            'capabilities' => $this->capabilityReport($sources),
        ]);
        wp_set_script_translations('corex-data-models', 'corex');
    }
}
