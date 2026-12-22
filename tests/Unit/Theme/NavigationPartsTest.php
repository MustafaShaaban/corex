<?php

/**
 * Spec 137, FR-039 and FR-044 (constitution VI): the parts of the header's stylesheet and script.
 *
 * What only some headers use (a header saved before this version, a header that sticks, the bar's
 * Search block, the utility row, the phone menu) is in files of its own. Each loads after the main
 * file, on a page whose markup holds a class it is for, and nowhere else. A child theme that ships
 * its own main file owns all of it, so no part is added to it.
 *
 * @package Corex\Tests\Unit\Theme
 */

declare(strict_types=1);

use Brain\Monkey\Functions;
use Corex\Tests\Support\ThemeContract;
use Corex\Theme\NavigationParts;

/**
 * Stub the WordPress calls the loader makes and record what it registers and enqueues.
 *
 * @param string[]    $main   The main files already on the page: 'style', 'script', both or neither.
 * @param string|null $theme  The parent theme's folder; the CoreX theme's when null.
 * @param string|null $child  A child theme's folder, looked in first.
 * @return ArrayObject<string, mixed>
 */
function corexPartsStubs(array $main = ['style', 'script'], bool $onDemand = true, ?string $theme = null, ?string $child = null): ArrayObject
{
    if (! defined('COREX_CORE_VERSION')) {
        define('COREX_CORE_VERSION', 'test');
    }

    $theme ??= ThemeContract::root() . '/theme';
    $seen = new ArrayObject(['main' => $main, 'styles' => [], 'scripts' => [], 'data' => []]);
    $isChilds = static fn (string $file): bool => $child !== null && is_file($child . '/' . $file);

    Functions\when('get_parent_theme_file_path')->alias(static fn (string $file): string => $theme . '/' . $file);
    Functions\when('get_theme_file_path')->alias(
        static fn (string $file): string => ($isChilds($file) ? $child : $theme) . '/' . $file,
    );
    Functions\when('get_theme_file_uri')->alias(
        static fn (string $file): string => 'https://example.test/' . ($isChilds($file) ? 'child/' : 'theme/') . $file,
    );
    Functions\when('wp_should_load_block_assets_on_demand')->justReturn($onDemand);

    $is = static fn (string $kind, string $list): Closure => static fn (string $handle, string $status): bool => $handle === 'corex-navigation'
        ? in_array($kind, $seen['main'], true)
        : array_key_exists($handle, $seen[$list]);
    Functions\when('wp_style_is')->alias($is('style', 'styles'));
    Functions\when('wp_script_is')->alias($is('script', 'scripts'));

    Functions\when('wp_enqueue_style')->alias(
        static function (string $handle, string $src, array $deps, string $ver) use ($seen): void {
            $seen['styles'] = [...$seen['styles'], $handle => ['src' => $src, 'deps' => $deps, 'ver' => $ver]];
        },
    );
    Functions\when('wp_style_add_data')->alias(
        static function (string $handle, string $key, mixed $value) use ($seen): bool {
            $seen['data'] = [...$seen['data'], $handle . ':' . $key => $value];

            return true;
        },
    );
    Functions\when('wp_enqueue_script')->alias(
        static function (string $handle, string $src, array $deps, string $ver, bool $footer) use ($seen): void {
            $seen['scripts'] = [...$seen['scripts'], $handle => ['src' => $src, 'deps' => $deps, 'ver' => $ver, 'footer' => $footer]];
        },
    );

    return $seen;
}

/**
 * The parts a page with this markup gets.
 *
 * @return array{string[], string[]} The stylesheets' handles, then the scripts'.
 */
function corexPartsFor(string $markup): array
{
    $seen = corexPartsStubs();
    (new NavigationParts())->enqueueOnRender($markup, ['blockName' => 'core/group']);

    return [array_keys($seen['styles']), array_keys($seen['scripts'])];
}

/** A theme folder that holds these files, each empty. @param string[] $files */
function corexPartsTheme(array $files): string
{
    $root = sys_get_temp_dir() . '/corex-parts-' . uniqid('', true);
    foreach ($files as $file) {
        is_dir(dirname($root . '/' . $file)) || mkdir(dirname($root . '/' . $file), 0777, true);
        file_put_contents($root . '/' . $file, '');
    }

    return $root;
}

it('loads a part where the markup holds a class it is for (FR-039, FR-044)', function (string $markup, array $styles, array $scripts) {
    expect(corexPartsFor($markup))->toBe([$styles, $scripts]);
})->with([
    'a saved top bar' => ['<div class="wp-block-group corex-header__topbar"></div>', ['corex-navigation-saved'], ['corex-navigation-saved']],
    'a saved search overlay' => ['<button class="corex-header__search-toggle" data-corex-search-toggle hidden></button>', ['corex-navigation-saved'], ['corex-navigation-saved']],
    'a saved mega panel' => ['<details class="wp-block-details corex-mega corex-mega--product"></details>', ['corex-navigation-saved'], ['corex-navigation-saved']],
    'a badge of a saved mega panel' => ['<span class="corex-mega__badge">New</span>', ['corex-navigation-saved'], ['corex-navigation-saved']],
    'a transparent header' => ['<header class="corex-header corex-header--transparent"></header>', ['corex-navigation-sticky'], ['corex-navigation-sticky']],
    'a sticky header' => ['<header class="corex-header corex-header--sticky"></header>', ['corex-navigation-sticky'], ['corex-navigation-sticky']],
    'the bar\'s Search block' => ['<form class="wp-block-search__button-only wp-block-search corex-header__search"></form>', ['corex-navigation-search'], ['corex-navigation-search']],
    'the utility row' => ['<div class="wp-block-group corex-header__utility has-background"></div>', ['corex-navigation-utility'], []],
    'the utility menu' => ['<nav class="corex-header__utility-list"></nav>', ['corex-navigation-utility'], []],
    'the phone menu' => ['<div class="wp-block-group corex-mobile-menu"></div>', ['corex-navigation-phone-menu'], []],
]);

it('loads no part where the markup holds none of their classes (FR-044)', function (string $markup) {
    expect(corexPartsFor($markup))->toBe([[], []]);
})->with([
    'a plain header' => ['<header class="corex-header corex-header--simple"><nav class="corex-header__nav"></nav></header>'],
    'the mega menu block, which has its own styles' => ['<div class="corex-mega-menu"><div class="corex-mega-menu__panel"></div></div>'],
    'the mega menu\'s patterns' => ['<div class="corex-megamenu"></div>'],
    'a search block outside the bar' => ['<form class="wp-block-search__button-only wp-block-search"></form>'],
    'a search block with its field in view' => ['<form class="wp-block-search corex-header__search"></form>'],
    'the phone action bar' => ['<div class="corex-mobile-action-bar"></div>'],
    'a longer class of a site\'s own' => ['<div class="my-corex-header__topbar corex-header--sticky-note"></div>'],
]);

it('loads each part after the main file, from the theme (FR-039)', function () {
    $seen = corexPartsStubs();
    $markup = '<header class="corex-header--sticky"></header>';

    expect((new NavigationParts())->enqueueOnRender($markup, ['blockName' => 'core/group']))->toBe($markup)
        ->and($seen['styles'])->toBe(['corex-navigation-sticky' => [
            'src' => 'https://example.test/theme/assets/css/corex-navigation-sticky.css',
            'deps' => ['corex-navigation'],
            'ver' => 'test',
        ]])
        ->and($seen['data'])->toBe([
            'corex-navigation-sticky:path' => ThemeContract::root() . '/theme/assets/css/corex-navigation-sticky.css',
        ])
        ->and($seen['scripts'])->toBe(['corex-navigation-sticky' => [
            'src' => 'https://example.test/theme/assets/js/corex-navigation-sticky.js',
            'deps' => ['corex-navigation'],
            'ver' => 'test',
            'footer' => true,
        ]]);
});

it('waits for the main file, and remembers what it saw before it (FR-039)', function () {
    $seen = corexPartsStubs(main: []);
    $parts = new NavigationParts();

    $parts->enqueueOnRender('<details class="corex-mega"></details>', ['blockName' => 'core/details']);
    expect($seen['styles'])->toBe([])->and($seen['scripts'])->toBe([]);

    $seen['main'] = ['script'];
    $parts->enqueueOnRender('<p>x</p>', ['blockName' => 'core/paragraph']);
    expect($seen['styles'])->toBe([])->and(array_keys($seen['scripts']))->toBe(['corex-navigation-saved']);

    $seen['main'] = ['script', 'style'];
    $parts->enqueueOnRender('<p>x</p>', ['blockName' => 'corex/copyright']);
    expect(array_keys($seen['styles']))->toBe(['corex-navigation-saved']);
});

it('loads every part\'s styles where WordPress loads every block\'s style, the editor\'s canvas among them (FR-044)', function () {
    $seen = corexPartsStubs(onDemand: false);
    $parts = new NavigationParts();

    $parts->enqueueOnRender('<header class="corex-header--sticky"></header>', ['blockName' => 'core/group']);
    expect($seen['styles'])->toBe([])->and(array_keys($seen['scripts']))->toBe(['corex-navigation-sticky']);

    $parts->enqueueWhereEveryBlockLoads();
    expect(array_keys($seen['styles']))->toBe([
        'corex-navigation-saved',
        'corex-navigation-sticky',
        'corex-navigation-search',
        'corex-navigation-utility',
        'corex-navigation-phone-menu',
    ]);
});

it('leaves the parts to the markup where WordPress loads block styles on demand, and adds none without the main file (FR-044)', function (array $main, bool $onDemand) {
    $seen = corexPartsStubs($main, $onDemand);

    (new NavigationParts())->enqueueWhereEveryBlockLoads();

    expect($seen['styles'])->toBe([]);
})->with([
    'on demand' => [['style', 'script'], true],
    'no main stylesheet' => [[], false],
]);

it('does nothing when neither the theme nor its parent ships the parts (FR-039)', function () {
    $seen = corexPartsStubs(theme: corexPartsTheme(['assets/css/corex-navigation.css', 'assets/js/corex-navigation.js']));

    (new NavigationParts())->enqueueOnRender('<header class="corex-header--sticky"></header>', ['blockName' => 'core/group']);

    expect($seen['styles'])->toBe([])->and($seen['scripts'])->toBe([]);
});

it('adds no part to a child theme\'s own whole file (FR-039)', function () {
    $seen = corexPartsStubs(child: corexPartsTheme(['assets/css/corex-navigation.css']));

    (new NavigationParts())->enqueueOnRender('<header class="corex-header--sticky"></header>', ['blockName' => 'core/group']);

    // The child owns the stylesheet only: the script is still the parent's, and so is its part.
    expect($seen['styles'])->toBe([])->and(array_keys($seen['scripts']))->toBe(['corex-navigation-sticky']);
});

it('takes a child theme\'s own part, with or without its own main file (FR-039)', function (array $files) {
    $seen = corexPartsStubs(child: corexPartsTheme($files));

    (new NavigationParts())->enqueueOnRender('<header class="corex-header--sticky corex-header__utility"></header>', ['blockName' => 'core/group']);

    expect($seen['styles']['corex-navigation-sticky']['src'] ?? null)
        ->toBe('https://example.test/child/assets/css/corex-navigation-sticky.css')
        ->and(array_key_exists('corex-navigation-utility', $seen['styles']))->toBe(count($files) === 1);
})->with([
    'the part alone' => [['assets/css/corex-navigation-sticky.css']],
    'the main file and the part' => [['assets/css/corex-navigation.css', 'assets/css/corex-navigation-sticky.css']],
]);

it('serves the header\'s files without comments (FR-044)', function () {
    $files = [
        ...glob(ThemeContract::root() . '/theme/assets/css/corex-navigation.css') ?: [],
        ...glob(ThemeContract::root() . '/theme/assets/css/corex-navigation-{saved,sticky,search,utility,phone-menu}.css', GLOB_BRACE) ?: [],
        ...glob(ThemeContract::root() . '/theme/assets/js/corex-navigation*.js') ?: [],
    ];

    expect($files)->toHaveCount(10);
    foreach ($files as $file) {
        expect((string) file_get_contents($file))->not->toMatch('~/\*|^\s*//~m', basename($file));
    }
});
