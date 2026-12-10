<?php

/**
 * Spec 137 slice 5b: the language switcher in every header's actions (FR-038).
 *
 * Each header pattern with actions, and the default header part, holds `corex/language-switcher` in its actions,
 * after the menu and just before the call to action, where the kit's SiteHeader draws it. The corporate header
 * holds it in its utility row instead (FR-037). Below the breakpoint the actions other than the menu leave the bar
 * (`corex-header--menu-holds-actions`), and the phone menu shows its own Language row.
 *
 * @package Corex\Tests\Unit\Theme
 */

declare(strict_types=1);

use Corex\Tests\Support\ThemeContract;

/** @return array<string, string> The headers whose actions hold the switcher, by file. */
function corexHeadersWithSwitcherInActions(): array
{
    $root = ThemeContract::root() . '/theme/';
    $files = [];

    foreach (['header-docs', 'header-saas', 'header-simple', 'header-sticky', 'header-transparent'] as $slug) {
        $files["patterns/{$slug}.php"] = (string) file_get_contents("{$root}patterns/{$slug}.php");
    }

    $files['parts/header.html'] = (string) file_get_contents("{$root}parts/header.html");

    return $files;
}

it('FR-038: each header with actions holds the language switcher between its menu and its call to action', function () {
    foreach (corexHeadersWithSwitcherInActions() as $file => $markup) {
        $actions = strpos($markup, 'corex-header__actions');
        $nav = strpos($markup, '<!-- wp:navigation ', (int) $actions);
        $switcher = strpos($markup, '<!-- wp:corex/language-switcher {"form":"menu"} /-->', (int) $actions);
        $cta = strpos($markup, '<!-- wp:template-part {"slug":"header-actions"} /-->');

        expect($actions)->toBeInt("{$file} has actions")
            ->and($nav)->toBeInt("{$file} has a menu in its actions")
            ->and($switcher)->toBeInt("{$file} holds the switcher in its actions")
            ->and($nav)->toBeLessThan($switcher, "{$file}: the menu comes first")
            ->and($switcher)->toBeLessThan($cta, "{$file}: the switcher comes before the call to action")
            ->and(substr_count($markup, 'wp:corex/language-switcher'))->toBe(1, "{$file} holds one switcher")
            ->and($markup)->toContain('corex-header--menu-holds-actions');
    }
});

it('FR-038: every shipped header pattern with actions is covered, the corporate one by its utility row', function () {
    $withActions = [];

    foreach (glob(ThemeContract::root() . '/theme/patterns/header-*.php') ?: [] as $path) {
        if (str_contains((string) file_get_contents($path), '"slug":"header-actions"')) {
            $withActions[] = 'patterns/' . basename($path);
        }
    }

    $covered = array_filter(
        array_keys(corexHeadersWithSwitcherInActions()),
        static fn (string $file): bool => str_starts_with($file, 'patterns/'),
    );
    $covered[] = 'patterns/header-corporate.php';
    sort($withActions);
    sort($covered);

    expect($withActions)->toBe($covered);

    // The corporate header's switcher is in its utility row, above the bar (FR-037, slice 5a).
    $corporate = (string) file_get_contents(ThemeContract::root() . '/theme/patterns/header-corporate.php');
    $row = strpos($corporate, 'corex-header__utility');
    $switcher = strpos($corporate, '<!-- wp:corex/language-switcher {"form":"menu"} /-->');
    expect($row)->toBeInt()
        ->and($switcher)->toBeInt()
        ->and($row)->toBeLessThan($switcher)
        ->and($switcher)->toBeLessThan((int) strpos($corporate, 'corex-header__main'));
});
