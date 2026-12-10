<?php

/**
 * Spec 058 US4 — header variant patterns.
 *
 * Verifies the five header variants ship, register under the CoreX + core header
 * categories, carry their variant class, and expose accessible action slots
 * (a top bar of real contact details, native search, mega menu). Sticky/transparent rendering
 * is browser-gated. Raw-literal freedom is covered by NavigationPatternsTest.
 *
 * @package Corex\Tests\Unit\Theme
 */

declare(strict_types=1);

use Corex\Tests\Support\ThemeContract;

/** @return array<int, string> */
function corexHeaderVariants(): array
{
    return ['corporate', 'saas', 'docs', 'transparent', 'minimal', 'sticky'];
}

it('ships every header variant pattern', function () {
    foreach (corexHeaderVariants() as $variant) {
        $file = ThemeContract::root() . "/theme/patterns/header-{$variant}.php";
        expect(is_file($file))->toBeTrue("header-{$variant} missing");
    }
});

it('registers each variant under the CoreX + core header categories with its class', function () {
    foreach (corexHeaderVariants() as $variant) {
        $php = (string) file_get_contents(ThemeContract::root() . "/theme/patterns/header-{$variant}.php");

        expect($php)->toMatch('/Slug:\s*corex\/header-' . $variant . '/')
            ->and($php)->toMatch('/Categories:[^\n]*corex/')
            ->and($php)->toMatch('/Categories:[^\n]*header/')
            ->and($php)->toContain('corex-header--' . $variant);
    }
});

it('exposes accessible, labelled action slots in the relevant variants', function () {
    $corporate = (string) file_get_contents(ThemeContract::root() . '/theme/patterns/header-corporate.php');
    $docs = (string) file_get_contents(ThemeContract::root() . '/theme/patterns/header-docs.php');
    $saas = (string) file_get_contents(ThemeContract::root() . '/theme/patterns/header-saas.php');

    // The corporate utility row holds the utility menu part, whose links are the brand settings' contact details,
    // never a link to nowhere (spec 115 FR-015, FR-016; spec 137 FR-037); docs uses the native search block; the
    // SaaS header offers a mega-menu disclosure.
    expect($corporate)->toContain('"slug":"utility-menu"')
        ->and($corporate)->not->toContain('href="#"')
        ->and($docs)->toContain('wp:search')
        ->and($saas)->toContain('corex-mega');
});

it('marks the transparent header for the sticky/solid scroll state', function () {
    $transparent = (string) file_get_contents(ThemeContract::root() . '/theme/patterns/header-transparent.php');

    expect($transparent)->toContain('corex-header--transparent');
});

it('ships a functional, accessible search overlay in the search-bearing headers', function () {
    foreach (['saas', 'sticky'] as $variant) {
        $php = (string) file_get_contents(ThemeContract::root() . "/theme/patterns/header-{$variant}.php");

        // A hidden-until-enhanced toggle wired by aria to a labelled search panel form.
        expect($php)->toContain('data-corex-search-toggle')
            ->and($php)->toContain('aria-controls="corex-header-search"')
            ->and($php)->toContain('aria-expanded="false"')
            ->and($php)->toContain('data-corex-search-panel')
            ->and($php)->toContain('role="search"')
            ->and($php)->toContain('screen-reader-text');
    }
});
