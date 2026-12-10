<?php

/**
 * Spec 137 slice 5a: the utility menu and the corporate header's utility row (FR-036, FR-037, FR-040).
 *
 * The `utility-menu` part names a pattern whose Navigation block, named "Utility", never folds. Until an owner
 * edits the part its links are the Brand phone and email; with neither set it prints nothing. The corporate
 * header holds the part and the language switcher in a utility row above its bar, and the theme's navigation
 * styles hide a row that holds no link and no button.
 *
 * @package Corex\Tests\Unit\Theme
 */

declare(strict_types=1);

use Brain\Monkey\Functions;
use Corex\Tests\Support\ThemeContract;

function corexUtilityFile(string $path): string
{
    return (string) file_get_contents(ThemeContract::root() . '/' . $path);
}

/** Stubs what `corex_pattern_utility_menu()` calls, serialising a block as WordPress does. */
function corexUtilityStubs(): void
{
    require_once ThemeContract::root() . '/theme/inc/pattern-links.php';
    Functions\when('_x')->returnArg();
    Functions\when('sanitize_email')->returnArg();
    Functions\when('is_email')->alias(static fn (string $email): bool => str_contains($email, '@'));
    Functions\when('get_comment_delimited_block_content')->alias(
        static function (string $name, array $attrs, string $html): string {
            $json = $attrs === [] ? '' : ' ' . json_encode($attrs, JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_QUOT | JSON_HEX_APOS);

            return $html === ''
                ? "<!-- wp:{$name}{$json} /-->"
                : "<!-- wp:{$name}{$json} -->{$html}<!-- /wp:{$name} -->";
        },
    );
}

it('FR-036: ships the utility-menu part, in theme.json, naming the utility menu pattern', function () {
    $part = corexUtilityFile('theme/parts/utility-menu.html');
    $parts = json_decode(corexUtilityFile('theme/theme.json'), true)['templateParts'];

    expect(trim($part))->toBe('<!-- wp:pattern {"slug":"corex/utility-menu"} /-->')
        ->and(array_column($parts, 'name'))->toContain('utility-menu');
});

it('FR-036: the pattern prints the Brand menu, read on each request', function () {
    $pattern = corexUtilityFile('theme/patterns/utility-menu.php');

    expect($pattern)->toMatch('/Slug:\s*corex\/utility-menu/')
        ->and($pattern)->toMatch('/Inserter:\s*no/')
        ->and($pattern)->toContain("corex_pattern_utility_menu(corex_pattern_brand('phone'), corex_pattern_brand('email'))")
        ->and($pattern)->not->toContain('wp:html');
});

it('FR-036, FR-040: the Brand phone and email are the links of a Navigation block named Utility that never folds', function () {
    corexUtilityStubs();

    $menu = corex_pattern_utility_menu('+20 2 1234 5678', 'hello@example.com');

    expect($menu)->toStartWith('<!-- wp:navigation {"overlayMenu":"never","ariaLabel":"Utility","className":"corex-header__utility-list"')
        ->and($menu)->toContain('"label":"+20 2 1234 5678","url":"tel:+20212345678","kind":"custom","className":"corex-header__utility-link"')
        ->and($menu)->toContain('"label":"hello@example.com","url":"mailto:hello@example.com","kind":"custom","className":"corex-header__utility-link"')
        ->and(strpos($menu, 'tel:'))->toBeLessThan(strpos($menu, 'mailto:'))
        ->and($menu)->toEndWith('<!-- /wp:navigation -->');
});

it('FR-036: one detail makes one link, and neither prints nothing', function () {
    corexUtilityStubs();

    expect(substr_count(corex_pattern_utility_menu('', 'hello@example.com'), 'wp:navigation-link'))->toBe(1)
        ->and(substr_count(corex_pattern_utility_menu('+20 2 1234 5678', 'not an address'), 'wp:navigation-link'))->toBe(1)
        ->and(corex_pattern_utility_menu('', ''))->toBe('')
        ->and(corex_pattern_utility_menu('call us', 'nobody'))->toBe('');
});

it('FR-036: a label cannot close the block comment it sits in', function () {
    corexUtilityStubs();

    expect(corex_pattern_utility_menu('+1 --> 555', ''))->not->toContain('-->", ');
});

it('FR-037: the corporate header holds a utility row above its bar, with the part and the language switcher', function () {
    $corporate = corexUtilityFile('theme/patterns/header-corporate.php');

    $row = strpos($corporate, 'corex-header__utility');
    $bar = strpos($corporate, 'corex-header__main');

    expect($row)->not->toBeFalse()
        ->and($row)->toBeLessThan($bar)
        ->and($corporate)->toContain('<!-- wp:template-part {"slug":"utility-menu"} /-->')
        ->and($corporate)->toContain('<!-- wp:corex/language-switcher {"form":"menu"} /-->')
        ->and(strpos($corporate, '"slug":"utility-menu"'))->toBeLessThan(strpos($corporate, 'corex/language-switcher'))
        ->and($corporate)->toContain('"backgroundColor":"surface-alt"')
        ->and($corporate)->not->toContain('corex-header__topbar')
        ->and($corporate)->not->toContain('<?php if');
});

it('FR-037: a utility row with no link and no button is hidden, and below the breakpoint it leaves the bar', function () {
    $css = corexUtilityFile('theme/assets/css/corex-navigation.css');
    $collapse = corexUtilityFile('theme/assets/css/corex-navigation-collapse.css');

    expect($css)->toMatch('/\.corex-header__utility:not\(:has\(a, button\)\)\s*\{\s*display: none;/')
        ->and($css)->toMatch('/\.corex-header__utility \+ \.corex-header__main\s*\{\s*margin-block-start: 0;/')
        ->and($css)->toMatch('/\.corex-header__utility-link a\[href\^="tel:"\]\s*\{\s*direction: ltr;/')
        ->and($collapse)->toContain('.corex-header--menu-holds-actions .corex-header__utility');
});
