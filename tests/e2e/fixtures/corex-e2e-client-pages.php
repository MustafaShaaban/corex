<?php

/**
 * Plugin Name: CoreX E2E client pages (test fixture)
 * Description: Test fixture. A client plugin's own admin pages, written from the public guide, so the browser suite proves they keep working in CoreX's admin.
 * Version: 1.0.0
 *
 * @package Corex\Tests\E2E
 */

declare(strict_types=1);

defined('ABSPATH') || exit;

/**
 * Spec 133, User Story 5: two option pages, a page added with `add_submenu_page()` and drawn with `AdminPage`,
 * a plain WordPress page with a help tab, a header action and a `corex_admin_screens` entry, as `docs-app/.../guides/option-pages.md` shows them.
 * The checks are in `tests/e2e/client-own-pages.spec.js`.
 *
 * Only a request carrying the cookie `corex_e2e_client=on` gets any of it, so every other spec meets the site
 * it always met.
 *
 * Copied into `wp-content/mu-plugins/` with the other `corex-e2e-*.php` fixtures, by the CI jobs and by
 * `scripts/setup-wordpress.ps1`.
 */
if (($_COOKIE['corex_e2e_client'] ?? '') !== 'on') {
    return;
}

// The site hides PHP errors from the page, so they are collected here for the spec to read.
set_error_handler(static function (int $level, string $message, string $file = '', int $line = 0): bool {
    // An error silenced with @ is not a notice anyone is meant to see.
    if ((error_reporting() & $level) !== 0) {
        $GLOBALS['corex_e2e_client_errors'][] = $message . ' in ' . $file . ':' . $line;
    }

    return false;
});

add_action('admin_print_footer_scripts', static function (): void {
    printf(
        '<script id="corex-e2e-client-errors">window.__corexE2eClientErrors = %s;</script>',
        wp_json_encode($GLOBALS['corex_e2e_client_errors'] ?? []),
    );
}, PHP_INT_MAX);

// The client's own ability: its administrators hold it, and the spec grants it to one other person.
add_filter('user_has_cap', static function (array $allcaps): array {
    if (! empty($allcaps['manage_options'])) {
        $allcaps['acme_manage_stock'] = true;
    }

    return $allcaps;
});

// A must-use plugin loads before CoreX's own, so it waits for the facade to exist.
add_action('plugins_loaded', static function (): void {
    if (! class_exists(\Corex\Support\Facades\Corex::class)) {
        return;
    }

    \Corex\Support\Facades\Corex::onReady(static function (): void {
        $registry = \Corex\Support\Facades\Corex::make(\Corex\Config\Options\OptionPageRegistry::class);

        $registry->register(new \Corex\Config\Options\OptionPage(
            slug: 'e2e-shop',
            title: 'Test fixture: shop',
            menuLabel: 'Test fixture: shop',
            capability: 'manage_options',
            parent: 'corex-settings',
            fields: [
                ['key' => 'e2e_client.text', 'label' => 'Test fixture: tax ID', 'type' => 'text'],
                ['key' => 'e2e_client.email', 'label' => 'Test fixture: email', 'type' => 'email'],
                ['key' => 'e2e_client.url', 'label' => 'Test fixture: website', 'type' => 'url'],
                ['key' => 'e2e_client.password', 'label' => 'Test fixture: secret', 'type' => 'password'],
            ],
        ));

        $registry->register(new \Corex\Config\Options\OptionPage(
            slug: 'e2e-stock',
            title: 'Test fixture: stock',
            menuLabel: 'Test fixture: stock',
            capability: 'acme_manage_stock',
            parent: 'corex-settings',
            fields: [
                ['key' => 'e2e_client.logo', 'label' => 'Test fixture: logo', 'type' => 'media'],
                ['key' => 'e2e_client.mode', 'label' => 'Test fixture: mode', 'type' => 'select',
                    'options' => ['draft' => 'Test fixture draft', 'live' => 'Test fixture live']],
                ['key' => 'e2e_client.enabled', 'label' => 'Test fixture: enabled', 'type' => 'checkbox'],
            ],
        ));
    });
});

add_action('admin_menu', static function (): void {
    add_submenu_page(
        'corex-settings',
        'Test fixture: reports',
        'Test fixture: reports',
        'manage_options',
        'acme-reports',
        static function (): void {
            $page = \Corex\Support\Facades\Corex::make(\Corex\Admin\AdminPage::class);

            echo $page->open('acme-reports', 'Test fixture: reports', 'Test fixture. A page the site draws itself.');
            echo '<form method="post" action="">'
                . '<section class="corex-surface"><h2>Test fixture: monthly report</h2>'
                . '<p><label for="acme-note">Test fixture: note</label> <input id="acme-note" type="text" size="60" /></p></section>'
                . '<div class="corex-settings__save"><button type="button" class="button button-primary">Test fixture: save</button></div>'
                . '</form>';
            echo $page->close();
        },
    );

    // Under WordPress's own Tools, and with CoreX's stylesheet in its head: how a client gave the frame its look before
    // the frame brought it.
    $export = add_management_page(
        'Test fixture: export',
        'Test fixture: export',
        'manage_options',
        'acme-export',
        static function (): void {
            $page = \Corex\Support\Facades\Corex::make(\Corex\Admin\AdminPage::class);

            echo $page->open('acme-export', 'Test fixture: export');
            echo '<section class="corex-surface"><p id="acme-own" style="border:1px solid var(--corex-admin-border)">Test fixture: a box of its own.</p></section>'
                . '<div class="corex-toast corex-toast--success" role="status"><p class="corex-toast__message">Test fixture: exported.</p></div>';
            echo $page->close();
        },
    );
    add_action('admin_enqueue_scripts', static function (string $hook) use ($export): void {
        if ($hook === $export) {
            wp_enqueue_style('corex-admin-shell');
        }
    });

    // A page the client draws as WordPress has always drawn one: nothing of CoreX's may reach it.
    $plain = add_submenu_page(
        'corex-settings',
        'Test fixture: plain',
        'Test fixture: plain',
        'manage_options',
        'acme-plain',
        static function (): void {
            echo '<div class="wrap"><h1>Test fixture: plain</h1><p>Test fixture. A plain WordPress page.</p></div>';
        },
    );
    add_action('load-' . $plain, static function (): void {
        get_current_screen()->add_help_tab([
            'id'      => 'acme-help',
            'title'   => 'Test fixture: help',
            'content' => '<p>Test fixture: how the plain page works.</p>',
        ]);
    });
}, 20);

// One option page is placed; the other, and the page above, are left to fall under More.
add_filter('corex_admin_screens', static function (array $screens): array {
    $screens['corex-page-e2e-shop'] = ['group' => 'site', 'icon' => 'data', 'order' => 90];

    return $screens;
});

add_filter('corex_admin_header_actions', static function (string $actions): string {
    return $actions . '<a class="button" href="' . esc_url(admin_url('admin.php?page=acme-reports'))
        . '">Test fixture: open reports</a>';
});
