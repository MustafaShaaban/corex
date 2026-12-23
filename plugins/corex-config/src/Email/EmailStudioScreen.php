<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Email;

defined('ABSPATH') || exit;

use Corex\Access\CorexAbility;
use Corex\Access\SiteAdministration;
use Corex\Admin\AdminPage;
use Corex\Admin\Frame\ScreenList;
use Corex\Config\AdminUi\ScreenAsset;
use Corex\Multisite\PluginActivationInspector;
use Corex\Security\Admin\AdminGuard;

/**
 * Thin WordPress shell for the REST-backed functional Email Studio client.
 */
final class EmailStudioScreen
{
    private const EMAIL_PLUGIN = 'corex-email/corex-email.php';

    private string $hook = '';

    public function __construct(
        private readonly AdminGuard $guard,
        private readonly AdminPage $page,
        private readonly TransportAdvisory $advisory,
        private readonly PluginActivationInspector $pluginActivationInspector,
        private readonly SiteAdministration $administration,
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
            ScreenList::titleOf('email'),
            ScreenList::titleOf('email'),
            CorexAbility::MANAGE_EMAIL,
            'corex-email-studio',
            [$this, 'render'],
            27,
        );
    }

    public function maybeEnqueue(string $hook): void
    {
        if ($hook !== $this->hook || $this->hook === '' || ! $this->emailActive()) {
            return;
        }

        $base  = dirname(__DIR__, 2);
        $asset = is_file($base . '/build/admin/index.asset.php')
            ? require $base . '/build/admin/index.asset.php'
            : ['dependencies' => [], 'version' => 'dev'];
        $dependencies   = array_map('strval', (array) ($asset['dependencies'] ?? []));
        $dependencies[] = 'corex-runtime';

        wp_enqueue_script(
            'corex-email-studio',
            plugins_url('build/admin/index.js', $base . '/corex-config.php'),
            array_values(array_unique($dependencies)),
            (string) ($asset['version'] ?? 'dev'),
            true,
        );
        wp_enqueue_style(
            'corex-email-studio',
            plugins_url('assets/email-studio.css', $base . '/corex-config.php'),
            ['corex-admin-shell'],
            ScreenAsset::version($base . '/assets/email-studio.css'),
        );
        wp_localize_script('corex-email-studio', 'corexEmailStudio', [
            'restUrl'     => esc_url_raw(rest_url('corex/v1/email-studio')),
            'nonce'       => wp_create_nonce('wp_rest'),
            'settingsUrl' => esc_url_raw(admin_url('admin.php?page=corex-settings-config&corex_tab=mail')),
            // Choosing how the whole site delivers mail stays with site administration (spec 117,
            // US-EML-20); anyone else is told so instead of being sent to a field they cannot change.
            'canConfigureDelivery' => $this->administration->userAdministersSite(get_current_user_id()),
        ]);
        wp_set_script_translations('corex-email-studio', 'corex', dirname(__DIR__, 2) . '/languages');
    }

    public function render(): void
    {
        if (! $this->guard->authorized(CorexAbility::MANAGE_EMAIL)) {
            echo $this->page->permissionDenied('email');

            return;
        }

        echo $this->page->open(
            'email',
            ScreenList::titleOf('email'),
            __('Create, preview, route, test, inspect, and safely resend transactional email.', 'corex'),
        );

        if (! $this->emailActive()) {
            echo $this->page->state(
                'warning',
                __('CoreX Email is not active', 'corex'),
                __('Activate the CoreX Email add-on to use this screen.', 'corex'),
            );
            echo '<p><a class="button button-primary" href="' . esc_url(admin_url('admin.php?page=corex-addons')) . '">'
                . esc_html__('Open Add-ons', 'corex') . '</a></p>';
        } else {
            echo '<div id="corex-email-studio-app" aria-live="polite"></div>';
        }

        echo $this->transportAdvisory();

        echo $this->page->close();
    }

    /**
     * The transport-boundary panel: who composes vs who delivers, plus any safe, evidence-based
     * sender warnings. Escaped at output; every string comes from {@see TransportAdvisory}, which
     * never reads a transport plugin's credentials.
     */
    private function transportAdvisory(): string
    {
        $result = $this->advisory->evaluate();

        $items = '';
        foreach ($result->notes() as $note) {
            $items .= sprintf(
                '<li class="corex-transport-advisory__note is-%s">%s</li>',
                esc_attr($note['level']),
                esc_html($note['message']),
            );
        }

        return sprintf(
            '<section class="corex-transport-advisory corex-surface" aria-label="%s"><h2>%s</h2><ul class="corex-transport-advisory__list">%s</ul></section>',
            esc_attr__('Mail transport guidance', 'corex'),
            esc_html__('Sending & transport', 'corex'),
            $items,
        );
    }

    private function emailActive(): bool
    {
        return $this->pluginActivationInspector->isActive(self::EMAIL_PLUGIN);
    }
}
