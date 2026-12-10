<?php

/**
 * Spec 137, slice 4c (FR-027, FR-028): the phone action bar and the drawer left for later.
 *
 * The pattern `corex/mobile-action-bar` adds a bar fixed to the foot of the screen below the breakpoint holding the
 * header's action (the `header-actions` part, so the bar, the header and the phone menu hold the same Brand action),
 * clear of the device's safe areas, never covering the page's last content, and absent with no action link.
 *
 * @package Corex\Tests\Unit\Theme
 */

declare(strict_types=1);

use Corex\Tests\Support\ThemeContract;

/** @return string The pattern file's source. */
function corexActionBarPattern(): string
{
    return (string) file_get_contents(ThemeContract::root() . '/theme/patterns/mobile-action-bar.php');
}

/**
 * The rules of one condition of the collapse sheet.
 *
 * @param string $condition The condition as written, e.g. `(width < 782px)`.
 */
function corexCollapseRules(string $condition): string
{
    $css = (string) file_get_contents(ThemeContract::root() . '/theme/assets/css/corex-navigation-collapse.css');
    $found = preg_match_all('/@media ' . preg_quote($condition, '/') . '[^{]*\{(.*?)\n\}/s', $css, $matches);

    return $found ? implode("\n", $matches[1]) : '';
}

it('FR-027: the pattern corex/mobile-action-bar holds the header action in the bar group, and no words', function () {
    $pattern = corexActionBarPattern();

    expect($pattern)->toMatch('/Slug:\s*corex\/mobile-action-bar/')
        ->and($pattern)->toMatch('/Categories:\s*corex/')
        ->and($pattern)->toContain('"className":"corex-mobile-action-bar"')
        ->and($pattern)->toContain('<!-- wp:template-part {"slug":"header-actions"} /-->');

    $markup = preg_replace('/<\?php.*?\?>/s', '', $pattern) ?? '';
    expect(trim(strip_tags(preg_replace('/<!--.*?-->/s', '', $markup) ?? '')))->toBe('');
});

it('FR-027: below the breakpoint the bar is fixed to the foot, clear of the safe areas, and the page is padded for it', function () {
    $phone = corexCollapseRules('(width < 782px)');

    expect($phone)
        ->toContain('.corex-mobile-action-bar')
        ->toContain('position: fixed')
        ->toContain('max-inline-size: none')
        ->toContain('inset-block-end: 0')
        ->toContain('env(safe-area-inset-bottom)')
        ->toContain('env(safe-area-inset-left)')
        ->toContain('var(--wp--custom--z--sticky)')
        ->toContain('body:has(.corex-mobile-action-bar a)')
        ->toContain('padding-block-end')
        ->toContain('min-block-size: var(--wp--custom--control--height)')
        ->toContain('white-space: nowrap')
        ->toMatch('/body:has\\(\\.is-menu-open\\) \\.corex-mobile-action-bar \\{\\s*display: none;/');
});

it('FR-027: the bar shows below the breakpoint only, and not at all without an action link', function () {
    $desktop = corexCollapseRules('(width >= 782px)');
    $css = (string) file_get_contents(ThemeContract::root() . '/theme/assets/css/corex-navigation-collapse.css');

    expect($desktop)->toMatch('/\.corex-mobile-action-bar\s*\{[^}]*display: none/')
        ->and($css)->toMatch('/\.corex-mobile-action-bar:not\(:has\(a\)\)\s*\{[^}]*display: none/');
});

it('FR-028: the roadmap records the slide-in drawer as later work', function () {
    $roadmap = (string) file_get_contents(ThemeContract::root() . '/ROADMAP.md');

    expect($roadmap)->toMatch('/slide-in drawer[^\n]*spec 137[^\n]*FR-028/i');
});
