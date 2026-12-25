<?php

/**
 * Unit tests for the carousel's rules that depend on the window's width (spec 149 slice 3; FR-020, FR-027, FR-029,
 * FR-091): served as the file they are at CoreX's own widths, printed with a theme's widths in place of them, and
 * loaded only with a carousel that has a size of this spec. What a page loads is read in
 * `tests/Integration/Blocks/CarouselSizesTest.php`.
 *
 * @package Corex\Tests\Unit\Ui
 */

declare(strict_types=1);

use Brain\Monkey\Functions;
use Corex\Theme\ThemeWidth;
use Corex\Theme\ThemeWidthSheet;
use Corex\Ui\Blocks\CarouselOptions;
use Corex\Ui\Blocks\CarouselSizes;
use Corex\Ui\Blocks\CarouselWidthStyle;

const CAROUSEL_WIDTHS_FILE = __DIR__ . '/../../../addons/corex-ui/assets/carousel-widths.css';

beforeEach(function () {
    defined('COREX_UI_VERSION') || define('COREX_UI_VERSION', 'test');
    $this->tokens = [];
    $this->onDemand = true;
    $this->registered = [];
    $this->inline = '';
    $this->enqueued = 0;
    Functions\when('wp_get_global_settings')->alias(fn (array $path): mixed => $this->tokens[end($path)] ?? ['custom' => []]);
    Functions\when('wp_should_load_block_assets_on_demand')->alias(fn (): bool => $this->onDemand);
    Functions\when('wp_style_is')->alias(fn (string $handle): bool => isset($this->registered[$handle]));
    Functions\when('wp_register_style')->alias(function (string $handle, string|false $src): bool {
        $this->registered[$handle] = $src;

        return true;
    });
    Functions\when('wp_style_add_data')->justReturn(true);
    Functions\when('wp_add_inline_style')->alias(function (string $handle, string $css): bool {
        $this->inline .= $css;

        return true;
    });
    Functions\when('wp_enqueue_style')->alias(function (): void {
        $this->enqueued++;
    });
    $this->style = new CarouselWidthStyle(
        new ThemeWidth(),
        new ThemeWidthSheet(),
        new CarouselSizes(new CarouselOptions()),
        CAROUSEL_WIDTHS_FILE,
        'https://example.test/carousel-widths.css',
    );
    $this->draw = fn (array $attributes): string => $this->style->enqueueOnRender('<section></section>', ['blockName' => 'corex/carousel', 'attrs' => $attributes]);
});

it('FR-020: at the widths CoreX ships, serves the file', function (array $tokens) {
    $this->tokens = $tokens;

    expect(($this->draw)(['fitScreen' => true]))->toBe('<section></section>')
        ->and($this->registered)->toBe(['corex-carousel-widths' => 'https://example.test/carousel-widths.css'])
        ->and($this->inline)->toBe('')
        ->and($this->enqueued)->toBe(1);
})->with([
    'a theme with no token' => [[]],
    'the CoreX theme'       => [['tabletWidth' => '782px', 'desktopWidth' => '1200px']],
    'not a number of px'    => [['tabletWidth' => '48rem', 'desktopWidth' => '1px) { * { display: none } } @media (width > 1px']],
]);

it('FR-020, FR-081: prints the rules with the theme’s widths in place of both', function () {
    $this->tokens = ['tabletWidth' => '700px', 'desktopWidth' => '1000px'];
    ($this->draw)(['fitScreen' => true]);

    expect($this->registered)->toBe(['corex-carousel-widths' => false])
        ->and($this->inline)->toBe(strtr((string) file_get_contents(CAROUSEL_WIDTHS_FILE), ['782px' => '700px', '1200px' => '1000px']))
        ->and($this->inline)->toContain('@media (width < 700px)')
        ->and($this->inline)->toContain('@media (700px <= width < 1000px)')
        ->and($this->inline)->toContain('@media (width >= 1000px)')
        ->and($this->inline)->not->toMatch('/782px|1200px/');
});

it('FR-020: a tablet width set to the desktop’s default is not replaced twice', function () {
    $this->tokens = ['tabletWidth' => '1200px', 'desktopWidth' => '1600px'];
    ($this->draw)(['fitScreen' => true]);

    expect($this->inline)->toContain('@media (1200px <= width < 1600px)');
});

it('FR-020: a desktop no wider than the tablet leaves the tablet no width of its own', function () {
    $this->tokens = ['tabletWidth' => '1300px'];
    ($this->draw)(['fitScreen' => true]);

    expect($this->inline)->toContain('@media (width < 1300px)')
        ->and($this->inline)->toContain('@media (1300px <= width < 1300px)')
        ->and($this->inline)->toContain('@media (width >= 1300px)');
});

it('FR-029, FR-091: a carousel saved before the options loads nothing more', function (array $attributes) {
    ($this->draw)($attributes);

    expect($this->registered)->toBe([])->and($this->enqueued)->toBe(0);
})->with([
    'nothing set'       => [[]],
    'what it could set' => [['perView' => 4, 'autoplay' => true, 'label' => 'News']],
]);

it('FR-020: registers the rules once, for any number of carousels', function () {
    $times = 0;
    Functions\when('wp_register_style')->alias(function (string $handle) use (&$times): bool {
        $this->registered[$handle] = ++$times;

        return true;
    });
    ($this->draw)(['fitScreen' => true]);
    ($this->draw)(['stackPhone' => 3]);

    expect($times)->toBe(1)->and($this->enqueued)->toBe(2);
});

it('FR-020: loads the rules wherever WordPress loads every block’s style, the editor’s canvas among them', function () {
    $this->style->enqueueWhereEveryBlockLoads();
    expect($this->enqueued)->toBe(0);

    $this->onDemand = false;
    ($this->draw)(['fitScreen' => true]);
    expect($this->enqueued)->toBe(0);

    $this->style->enqueueWhereEveryBlockLoads();
    expect($this->enqueued)->toBe(1);
});
