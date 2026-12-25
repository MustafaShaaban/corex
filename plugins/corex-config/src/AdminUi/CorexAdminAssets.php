<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\AdminUi;

use Corex\Support\DateTime\AdminDateTime;

defined('ABSPATH') || exit;

/**
 * Loads the shared shell on CoreX's own admin screens, and on any other page that draws CoreX's frame.
 */
final class CorexAdminAssets
{
    private const SHELL = 'corex-admin-shell';

    /** Whether a page outside CoreX's own screens has opened the frame in this request. */
    private bool $framed = false;

    private bool $loaded = false;

    /**
     * Injected rather than reached for through the facade: this class is built by the container
     * (`ConfigServiceProvider`), so it has a constructor to inject into, and constitution IV wants
     * the dependency visible here. `Facades\AdminDate` exists for view code that has no
     * constructor — not for classes that do.
     *
     * Nullable so the enqueue still runs on a site where the binding is somehow absent: a missing
     * date config should cost dates, not the whole admin shell.
     */
    public function __construct(private readonly ?AdminDateTime $dateTime = null)
    {
    }

    public function register(): void
    {
        add_action('admin_enqueue_scripts', [$this, 'enqueue']);
        add_filter('admin_body_class', [$this, 'bodyClass']);
        add_action('corex_admin_frame_open', [$this, 'frameOpened']);
    }

    /**
     * A page of a client's own that draws the frame has a slug the head cannot recognise, so it gets
     * the frame's assets as the frame opens (spec 133, User Story 5). The styles are printed here,
     * before the frame's HTML, so that it is never drawn without them; the scripts go to the footer.
     *
     * A page that does not draw the frame never comes here, and stays as WordPress draws it.
     */
    public function frameOpened(): void
    {
        // Not asked of the stylesheet: a client's page may have loaded that itself, and nothing else.
        if ($this->framed || $this->loaded) {
            return;
        }

        $this->framed = true;

        // Opened before the head: `enqueue()` and `bodyClass()` are still to come, and see the flag.
        if (did_action('admin_print_styles') === 0) {
            return;
        }

        $this->load();
        // Prints nothing where the head has printed it.
        wp_print_styles(self::SHELL);
        wp_print_inline_script_tag(
            'document.body.classList.add(...' . wp_json_encode($this->bodyClasses()) . ');',
        );
    }

    /**
     * Tags CoreX-owned admin screens with a body class so the shell stylesheet can make the
     * surface full-bleed (remove wp-admin's outer padding/margins) on those pages only — never
     * on unrelated wp-admin pages or the front end. A pinned Light/Dark appearance is mirrored
     * as `corex-appearance-*` (like the login) so the body-level token paint of the residual
     * canvas matches the shell instead of following the OS scheme (spec 067 F).
     */
    public function bodyClass(string $classes): string
    {
        $screen = function_exists('get_current_screen') ? get_current_screen() : null;

        if ($this->framed || ($screen !== null && $this->supports((string) $screen->id))) {
            return trim($classes . ' ' . implode(' ', $this->bodyClasses()));
        }

        return $classes;
    }

    /** @return list<string> */
    private function bodyClasses(): array
    {
        $appearance = (string) apply_filters('corex_admin_appearance', 'system');

        return in_array($appearance, ['light', 'dark'], true)
            ? ['corex-admin-screen', 'corex-appearance-' . $appearance]
            : ['corex-admin-screen'];
    }

    /**
     * Kept as a delegate rather than deleted: this is the name the rest of the codebase already
     * calls, and the answer now comes from {@see CorexScreens} so there is one regex, not three.
     */
    public function supports(string $hook): bool
    {
        return CorexScreens::supports($hook);
    }

    public function enqueue(string $hook): void
    {
        if ($this->framed || $this->supports($hook)) {
            $this->load();
        }
    }

    private function load(): void
    {
        $this->loaded = true;

        wp_enqueue_style(self::SHELL);

        // The one date/time boundary (spec 076, FR-008).
        //
        // Attached to `corex-runtime` because all nine CoreX screen bundles already declare it as a
        // dependency, so the payload is defined before any admin app runs — and because attaching
        // it here means exactly one call for every screen. The shape this replaces is the one the
        // codebase already has elsewhere: eight screens each localizing their own object
        // (`corexAccess`, `corexBlogPro`, `corexDataModels`, …). Adding timezone and locale config
        // to eight payloads is precisely the duplication FR-008 exists to prevent.
        //
        // It carries already-translated month names, meridiem markers and format patterns, because
        // the browser must not translate dates itself: `Intl` reads CLDR while WordPress reads the
        // translation files, and in Arabic those disagree. One dictionary, exported.
        if ($this->dateTime !== null) {
            wp_localize_script(
                'corex-runtime',
                'corexDateTime',
                $this->dateTime->clientConfig(),
            );
        }

        // Upgrades any server-rendered select that opted in with data-corex-select. Loaded
        // alongside the shell so a screen only has to mark the control, not wire up a script.
        wp_enqueue_script('corex-select');

        // A screen opened read-only marks its content; this script marks the controls in it.
        wp_enqueue_script('corex-read-only');

        // The frame's skip link and phone menu (spec 133, FR-015 and FR-016).
        wp_enqueue_script('corex-admin-frame');

        // Enhances the shell header's notification bell with its drawer on every CoreX screen, in
        // its own small bundle so it mounts exactly once — independent of the per-screen product
        // apps that also load build/admin/index.js (spec 072 FR-016).
        $this->enqueueBundle('corex-notifications', 'notification-ui', ['corex-runtime']);

        // The top bar's search and appearance, in a bundle of their own for the same reason
        // (spec 133, FR-020 and FR-021).
        $this->enqueueBundle('corex-admin-bar', 'admin-bar');
    }

    /** @param list<string> $also what it needs besides the packages its build found */
    private function enqueueBundle(string $handle, string $bundle, array $also = []): void
    {
        $file  = dirname(COREX_CONFIG_FILE) . "/build/{$bundle}/index.asset.php";
        $asset = is_file($file) ? require $file : ['dependencies' => [], 'version' => 'dev'];

        wp_enqueue_script(
            $handle,
            plugins_url("build/{$bundle}/index.js", COREX_CONFIG_FILE),
            [...$asset['dependencies'], ...$also],
            $asset['version'],
            true,
        );
        wp_set_script_translations($handle, 'corex');
    }
}
