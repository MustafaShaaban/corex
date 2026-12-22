<?php

/**
 * Spec 137 slice 5c: search as blocks (FR-039, FR-020).
 *
 * `corex/header-saas` and `corex/header-sticky` hold WordPress's Search block, in its button-only form (step 3: an
 * icon button that opens the field; WordPress names it, DECISIONS #747), where they held raw HTML; the SaaS
 * header loses its `wp:details` panel. No shipped pattern, part or template holds a `wp:html` block. The script and styles that
 * served the raw search stay, for headers saved earlier.
 *
 * @package Corex\Tests\Unit\Theme
 */

declare(strict_types=1);

use Corex\Tests\Support\ThemeContract;

it('FR-039: the SaaS and sticky headers hold the button-only Search block in their actions, before the switcher', function () {
    foreach (['saas', 'sticky'] as $variant) {
        $php = (string) file_get_contents(ThemeContract::root() . "/theme/patterns/header-{$variant}.php");
        $matches = [];
        preg_match('/<!-- wp:search (\{.*?\}) \/-->/', $php, $matches);
        $attrs = (array) json_decode((string) preg_replace('/<\?php.*?\?>/', 'x', $matches[1] ?? '{}'), true);

        expect($attrs)->toMatchArray([
            'showLabel'           => false,
            'buttonPosition'      => 'button-only',
            'buttonUseIcon'       => true,
            'isSearchFieldHidden' => true,
            'className'           => 'corex-header__search',
        ], "header-{$variant}")
            ->and(strpos($php, '<!-- wp:search'))->toBeGreaterThan((int) strpos($php, 'corex-header__actions'))
            ->and(strpos($php, '<!-- wp:search'))->toBeLessThan((int) strpos($php, 'wp:corex/language-switcher'))
            ->and($php)->not->toContain('data-corex-search-toggle');
    }
});

it('FR-020, FR-039: the SaaS header places no panel beside its menu', function () {
    $saas = (string) file_get_contents(ThemeContract::root() . '/theme/patterns/header-saas.php');

    expect($saas)->not->toContain('wp:details')
        ->and($saas)->not->toContain('corex-mega');
});

it('FR-039: no shipped pattern, part or template holds a wp:html block', function () {
    $root = ThemeContract::root() . '/theme/';
    $files = array_merge(
        glob("{$root}patterns/*.php") ?: [],
        glob("{$root}parts/*.html") ?: [],
        glob("{$root}templates/*.html") ?: [],
    );

    $withHtml = array_values(array_filter(
        $files,
        static fn (string $file): bool => str_contains((string) file_get_contents($file), '<!-- wp:html'),
    ));

    expect($files)->not->toBeEmpty()
        ->and($withHtml)->toBe([]);
});

it('FR-039: the raw search\'s script and styles stay for headers saved earlier', function () {
    $root = ThemeContract::root() . '/theme/assets/';

    expect((string) file_get_contents("{$root}js/corex-navigation-saved.js"))->toContain('data-corex-search-toggle')
        ->and((string) file_get_contents("{$root}css/corex-navigation-saved.css"))->toContain('.corex-header__search-panel');
});
