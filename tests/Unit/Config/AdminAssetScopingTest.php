<?php

/**
 * Spec 060 / M6 US3 — the CoreX Add-ons styling is scoped, token-only, and never global.
 *
 * It consumes only the scoped --corex-admin-* adapter (no --wp--preset--, no global
 * :root/html/body), and the screen enqueues it only on the CoreX Add-ons screen hook
 * declaring the adapter as a dependency — so it never restyles wp-admin globally and
 * never loads on the public frontend. The one allowed body-prefixed selector is the
 * documented full-bleed scope `body.corex-admin-screen` (CoreX-owned screens only).
 *
 * @package Corex\Tests\Unit\Config
 */

declare(strict_types=1);

use Corex\Tests\Support\ThemeContract;

function addonsCss(): string
{
    return (string) file_get_contents(ThemeContract::root() . '/plugins/corex-config/assets/addons.css');
}

function addonsScreenSource(): string
{
    return (string) file_get_contents(
        ThemeContract::root() . '/plugins/corex-config/src/Addons/AddonsScreen.php',
    );
}

it('ships the add-ons stylesheet consuming only the scoped admin adapter', function () {
    $css = addonsCss();

    expect($css)->toContain('--corex-admin-')
        ->and($css)->not->toContain('--wp--preset--')
        ->and($css)->not->toMatch('/(?:^|,)\s*(?::root\b|html\b|body\b(?!\.corex-admin-screen))/m');
});

it('styles the truthful state badge tones from admin success/warning/error roles, in the one chip part (spec 133, FR-002)', function () {
    $shell = (string) file_get_contents(ThemeContract::root() . '/plugins/corex-core/assets/css/corex-admin-shell.css');

    foreach (['success' => 'success', 'warning' => 'warning', 'danger' => 'error'] as $tone => $role) {
        expect($shell)->toMatch(
            '/\.corex-badge--' . $tone . '\b[^{}]*\{\s*border-color: var\(--corex-admin-' . $role . '\);/',
        );
        // The Add-ons sheet draws no second badge of its own.
        expect(addonsCss())->not->toContain('.corex-badge--' . $tone);
    }
});

it('enqueues the add-ons style only on its screen, depending on the scoped adapter', function () {
    $source = addonsScreenSource();

    // Conditional on the stored screen hook (Principle VI) — not a global admin enqueue.
    expect($source)->toContain("wp_enqueue_style(")
        ->and($source)->toContain("'corex-addons'")
        ->and($source)->toContain("['corex-admin-shell']")
        ->and($source)->toContain('$hook !== $this->hook');
});

it('keeps every CoreX admin stylesheet scoped and on the admin adapter', function () {
    $root = ThemeContract::root();
    $files = [
        'plugins/corex-core/assets/css/corex-admin-shell.css',
        'plugins/corex-config/assets/control-panel.css',
        'plugins/corex-config/assets/settings.css',
        'plugins/corex-config/assets/fields.css',
        'plugins/corex-config/assets/addons.css',
        'plugins/corex-config/assets/data.css',
        'plugins/corex-config/assets/insights.css',
        'plugins/corex-config/assets/releases.css',
        'addons/corex-captcha/assets/captcha-admin.css',
    ];

    foreach ($files as $file) {
        $css = (string) file_get_contents($root . '/' . $file);

        expect($css)->toContain('.corex-admin')
            ->and($css)->toContain('var(--corex-admin-')
            ->and($css)->not->toContain('--wp--preset--')
            ->and($css)->not->toMatch('/(?:^|,)\s*(?::root\b|html\b|body\b(?!\.corex-admin-screen))/m');
    }
});
