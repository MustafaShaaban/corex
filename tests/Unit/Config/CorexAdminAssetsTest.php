<?php

/**
 * Corrective Spec 060 asset-scoping coverage for every current CoreX admin screen.
 *
 * @package Corex\Tests\Unit\Config
 */

declare(strict_types=1);

use Brain\Monkey\Functions;
use Corex\Config\AdminUi\CorexAdminAssets;

// The screen-matching matrix lives in `CorexScreensTest` since spec 097 extracted the rule; this
// file covers what the asset loader itself does with the answer.

it('enqueues the shared shell, select enhancement, and notification bell only for a CoreX screen', function () {
    if (! defined('COREX_CONFIG_FILE')) {
        define('COREX_CONFIG_FILE', dirname(__DIR__, 3) . '/plugins/corex-config/corex-config.php');
    }
    $assets = new CorexAdminAssets();

    Functions\when('plugins_url')->justReturn('http://example.test/build/notifications/index.js');
    Functions\when('wp_set_script_translations')->justReturn(true);

    Functions\expect('wp_enqueue_style')->once()->with('corex-admin-shell');
    // The accessible select upgrade rides the shell so a screen only has to mark a control with
    // data-corex-select, never wire up its own script — and it stays off every non-CoreX screen.
    Functions\expect('wp_enqueue_script')->once()->with('corex-select');
    // The frame's skip link and phone menu (spec 133, FR-015 and FR-016).
    Functions\expect('wp_enqueue_script')->once()->with('corex-admin-frame');
    // The notification bell's drawer bundle rides the shell too, so the bell opens on every CoreX
    // screen — enqueued exactly once here rather than by each per-screen product app (spec 072).
    Functions\expect('wp_enqueue_script')->once()->with(
        'corex-notifications',
        \Mockery::any(),
        \Mockery::any(),
        \Mockery::any(),
        true,
    );
    $assets->enqueue('corex_page_corex-data');

    $assets->enqueue('plugins.php');
});

it('tags a CoreX screen body and mirrors a pinned appearance for the canvas paint (spec 067)', function () {
    $assets = new CorexAdminAssets();

    Functions\when('get_current_screen')->justReturn((object) ['id' => 'corex-framework_page_corex-access']);
    Functions\when('apply_filters')->alias(
        static fn (string $hook, $default) => $hook === 'corex_admin_appearance' ? 'light' : $default,
    );

    expect($assets->bodyClass('wp-admin'))->toBe('wp-admin corex-admin-screen corex-appearance-light');
});

it('adds no appearance class when the appearance follows the system', function () {
    $assets = new CorexAdminAssets();

    Functions\when('get_current_screen')->justReturn((object) ['id' => 'corex_page_corex-access']);
    Functions\when('apply_filters')->alias(static fn (string $hook, $default) => $default);

    expect($assets->bodyClass('wp-admin'))->toBe('wp-admin corex-admin-screen');
});

it('never tags non-CoreX admin screens', function () {
    $assets = new CorexAdminAssets();

    Functions\when('get_current_screen')->justReturn((object) ['id' => 'dashboard']);

    expect($assets->bodyClass('wp-admin'))->toBe('wp-admin');
});
