<?php

/**
 * Spec 137, slice 4 (FR-022, FR-023): the phone menu's template parts and the header's actions.
 *
 * Three phone menu parts in WordPress's `navigation-overlay` area each hold their Navigation block directly
 * (`overlayMenu` never, class `corex-mobile-menu__nav`) and no words; the `header-actions` part names the pattern
 * that prints the Brand call to action; every header with a menu names its phone menu, carries
 * `corex-header--menu-holds-actions` and shows the `header-actions` part instead of its own button.
 *
 * @package Corex\Tests\Unit\Theme
 */

declare(strict_types=1);

use Brain\Monkey\Functions;
use Corex\Tests\Support\ThemeContract;

/** @return array<string, string> Part slug => file path. */
function corexPhoneMenuParts(): array
{
    $parts = [];
    foreach (['mobile-menu', 'mobile-menu-search', 'mobile-menu-utility'] as $slug) {
        $parts[$slug] = ThemeContract::root() . "/theme/parts/{$slug}.html";
    }

    return $parts;
}

/** @return array<string, string> Name => markup of the default header part and every header pattern with a menu. */
function corexHeadersWithMenu(): array
{
    $headers = ['parts/header.html' => (string) file_get_contents(ThemeContract::root() . '/theme/parts/header.html')];
    foreach (glob(ThemeContract::root() . '/theme/patterns/header-*.php') ?: [] as $file) {
        $markup = (string) file_get_contents($file);
        if (str_contains($markup, '<!-- wp:navigation ')) {
            $headers['patterns/' . basename($file)] = $markup;
        }
    }

    return $headers;
}

/** The text a part file holds outside its block comments, its tags and whitespace. */
function corexPartWords(string $markup): string
{
    $withoutComments = (string) preg_replace('/<!--.*?-->/s', '', $markup);

    return trim(strip_tags($withoutComments));
}

/** @return array<string, string> Part name => area, from theme.json. */
function corexThemeJsonPartAreas(): array
{
    $json = json_decode((string) file_get_contents(ThemeContract::root() . '/theme/theme.json'), true);
    $areas = [];
    foreach ($json['templateParts'] ?? [] as $part) {
        $areas[$part['name']] = $part['area'] ?? 'uncategorized';
    }

    return $areas;
}

it('FR-022: ships the three phone menu parts in the navigation-overlay area', function () {
    $areas = corexThemeJsonPartAreas();

    foreach (corexPhoneMenuParts() as $slug => $file) {
        expect($file)->toBeFile()
            ->and($areas)->toHaveKey($slug)
            ->and($areas[$slug])->toBe('navigation-overlay');
    }
});

it('FR-022: each phone menu part holds its Navigation block directly, folding never, with no ref', function () {
    foreach (corexPhoneMenuParts() as $slug => $file) {
        $markup = (string) file_get_contents($file);
        $blocks = [];
        preg_match_all('/<!-- wp:navigation (\{.*?\}) \/-->/', $markup, $blocks);

        $phoneNavs = array_values(array_filter(
            array_map(static fn (string $json): array => (array) json_decode($json, true), $blocks[1]),
            static fn (array $attrs): bool => ($attrs['className'] ?? '') === 'corex-mobile-menu__nav',
        ));

        expect($phoneNavs)->toHaveCount(1, "{$slug} holds one phone menu navigation")
            ->and($phoneNavs[0]['overlayMenu'] ?? null)->toBe('never')
            ->and($phoneNavs[0])->not->toHaveKey('ref')
            ->and($markup)->toContain('<!-- wp:navigation-overlay-close')
            ->and($markup)->toContain('<!-- wp:corex/language-switcher {"form":"list"')
            ->and($markup)->toContain('<!-- wp:template-part {"slug":"header-actions"')
            ->and($markup)->not->toContain('wp:pattern');
    }
});

it('FR-022: a phone menu part holds no words', function () {
    foreach (corexPhoneMenuParts() + ['header-actions' => ThemeContract::root() . '/theme/parts/header-actions.html'] as $slug => $file) {
        expect(corexPartWords((string) file_get_contents($file)))->toBe('', "{$slug} holds words");
    }
});

it('FR-022: the search part starts with the Search block and the utility part adds the utility menu before the actions', function () {
    $parts = corexPhoneMenuParts();
    $search = (string) file_get_contents($parts['mobile-menu-search']);
    $utility = (string) file_get_contents($parts['mobile-menu-utility']);

    expect(strpos($search, '<!-- wp:search'))->toBeInt()
        ->and(strpos($search, '<!-- wp:search'))->toBeLessThan((int) strpos($search, 'corex-mobile-menu__nav'));

    $utilityAt = strpos($utility, '"className":"corex-mobile-menu__utility"');
    expect($utilityAt)->toBeInt()
        ->and($utilityAt)->toBeLessThan((int) strpos($utility, '"slug":"header-actions"'))
        ->and((string) preg_replace('/.*<!-- wp:navigation (\{[^}]*corex-mobile-menu__utility[^}]*\}).*/s', '$1', $utility))
        ->not->toContain('"ref"');
});

it('FR-023: the header-actions part names the pattern that prints the header action', function () {
    $part = ThemeContract::root() . '/theme/parts/header-actions.html';
    $pattern = (string) file_get_contents(ThemeContract::root() . '/theme/patterns/header-actions.php');

    expect($part)->toBeFile()
        ->and((string) file_get_contents($part))->toContain('<!-- wp:pattern {"slug":"corex/header-actions"} /-->')
        ->and(corexThemeJsonPartAreas())->toHaveKey('header-actions')
        ->and(corexThemeJsonPartAreas()['header-actions'])->toBe('uncategorized')
        ->and($pattern)->toMatch('/Slug:\s*corex\/header-actions/')
        ->and($pattern)->toContain("corex_pattern_header_action(corex_pattern_brand('primary_action_link'), corex_pattern_brand('primary_action_label'))");
});

it('FR-023: the header action is the Brand label, or "Get started", and nothing without a link', function () {
    require_once ThemeContract::root() . '/theme/inc/pattern-links.php';
    Functions\when('__')->returnArg();
    Functions\when('esc_url')->alias(static fn (string $url): string => str_starts_with($url, 'https://') ? $url : '');
    Functions\when('esc_attr')->returnArg();
    Functions\when('esc_html')->alias(static fn (string $text): string => htmlspecialchars($text, ENT_QUOTES));
    Functions\when('get_comment_delimited_block_content')->alias(static fn (string $name, array $attrs, string $html): string => $html);

    expect(corex_pattern_header_action('https://site.test/quote/', 'Ask <b>us</b>'))
        ->toContain('href="https://site.test/quote/"')
        ->toContain('>Ask &lt;b&gt;us&lt;/b&gt;</a>')
        ->toStartWith('<!-- wp:buttons')
        ->and(corex_pattern_header_action('https://site.test/quote/', ''))->toContain('>Get started</a>')
        ->and(corex_pattern_header_action('', 'Ask us'))->toBe('')
        ->and(corex_pattern_header_action('javascript:alert(1)', 'Ask us'))->toBe('');
});

it('FR-024: each phone menu Navigation block sits inside the corex-mobile-menu group, never at the top of its part', function () {
    foreach (corexPhoneMenuParts() as $slug => $file) {
        $markup = trim((string) file_get_contents($file));

        // The menu's overlay rendering does not run render_block_data on a part's top-level blocks, so the
        // phone menu's Navigation block takes the header's ref only when it is nested (DECISIONS #739).
        expect($markup)->toStartWith('<!-- wp:group {"className":"corex-mobile-menu"')
            ->and($markup)->toEndWith('<!-- /wp:group -->')
            ->and(substr_count($markup, '<!-- wp:group {"className":"corex-mobile-menu"'))->toBe(1, $slug);
    }
});

it('FR-023: every header with a menu names its phone menu, holds its actions in it, and shows the actions part', function () {
    $headers = corexHeadersWithMenu();
    $partSlugs = array_keys(corexPhoneMenuParts());

    expect(count($headers))->toBeGreaterThan(1);

    foreach ($headers as $name => $markup) {
        $nav = [];
        preg_match('/<!-- wp:navigation (\{.*?\}) \/-->/', $markup, $nav);
        $attrs = (array) json_decode((string) preg_replace('/<\?php.*?\?>/s', 'x', $nav[1] ?? '{}'), true);

        expect(str_contains($markup, 'corex-header--menu-holds-actions'))->toBeTrue("{$name} lacks the class")
            ->and($attrs['overlay'] ?? null)->toBeIn($partSlugs, "{$name} names no phone menu")
            ->and(str_contains($markup, '<!-- wp:template-part {"slug":"header-actions"'))->toBeTrue("{$name} lacks the actions part")
            ->and(str_contains($markup, 'corex_pattern_button('))->toBeFalse("{$name} keeps its own button");
    }
});

it('FR-023: the SaaS header loses its Sign in button', function () {
    $saas = (string) file_get_contents(ThemeContract::root() . '/theme/patterns/header-saas.php');

    expect($saas)->not->toContain('Sign in');
});

it('FR-025: each phone menu part opens its sub-menus on a click, so WordPress keeps them collapsed', function () {
    foreach (corexPhoneMenuParts() as $slug => $path) {
        $markup = (string) file_get_contents($path);

        expect(preg_match('/<!-- wp:navigation (\{[^\n]*"corex-mobile-menu__nav"[^\n]*\}) \/-->/', $markup, $match))
            ->toBe(1, "{$slug} holds the phone menu's Navigation block");
        expect(json_decode($match[1], true)['openSubmenusOnClick'] ?? null)
            ->toBeTrue("{$slug} opens its sub-menus on a click");
    }
});

it('FR-023: below the breakpoint a menu-holds-actions header shows the logo and the menu button only', function () {
    $css = (string) file_get_contents(ThemeContract::root() . '/theme/assets/css/corex-navigation-collapse.css');

    expect(preg_match('/@media \(width < 782px\)[^{]*\{(.*?)\n\}/s', $css, $match))->toBe(1);
    expect($match[1])
        ->toContain('.corex-header--menu-holds-actions .corex-header__inner')
        ->toContain('flex-wrap: nowrap')
        ->toContain('.corex-header--menu-holds-actions .corex-header__actions > :not(nav)')
        ->toContain('.corex-header--menu-holds-actions .corex-header__topbar');
});
