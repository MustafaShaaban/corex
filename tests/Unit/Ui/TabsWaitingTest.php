<?php

/**
 * Tabs until their view script arrives (spec 136, FR-034a; gap G-077).
 *
 * The rules are the view script's own sheet (`tabs/waiting.scss`, built as `view.css`), loaded only where
 * tabs that hold blocks are drawn on a page: never for tabs in the old shape, and never in the editor. Its
 * one width is the tabs' breakpoint, read as `NavigationBreakpoint` reads the menu's. A line of script before
 * the view script marks the tab the address names, which no style can know in time.
 *
 * @package Corex\Tests\Unit\Ui
 */

declare(strict_types=1);

use Brain\Monkey\Functions;
use Corex\Theme\NavigationBreakpoint;
use Corex\Ui\Blocks\TabsWaiting;

beforeEach(function () {
    $this->folder = sys_get_temp_dir() . '/corex-tabs-waiting-' . uniqid();
    mkdir($this->folder);
    file_put_contents($this->folder . '/view.css', '@media (width<782px){.a{order:1}}@media (width>=782px){.a{order:2}}');
    file_put_contents($this->folder . '/view.asset.php', "<?php return ['dependencies' => [], 'version' => 'abc'];");

    $this->tokens = [];
    $this->waitings = [];
    $this->enqueued = [];
    $this->lines = [];
    Functions\when('wp_add_inline_script')->alias(function (string $handle, string $js, string $position): void {
        $this->lines[] = [$handle, $position, $js];
    });
    Functions\when('wp_get_global_settings')->alias(fn (array $path): mixed => $this->tokens[$path[1]][$path[2]] ?? ['custom' => []]);
    Functions\when('wp_style_is')->alias(fn (string $handle): bool => isset($this->waitings[$handle]));
    Functions\when('wp_register_style')->alias(function (string $handle, string|false $src, array $deps, string $version): void {
        $this->waitings[$handle] = ['src' => $src, 'deps' => $deps, 'version' => $version];
    });
    Functions\when('wp_style_add_data')->alias(function (string $handle, string $key, string $value): void {
        $this->waitings[$handle][$key] = $value;
    });
    Functions\when('wp_add_inline_style')->alias(function (string $handle, string $css): void {
        $this->waitings[$handle]['inline'] = $css;
    });
    Functions\when('wp_enqueue_style')->alias(function (string $handle): void {
        $this->enqueued[] = $handle;
    });

    $this->waiting = new TabsWaiting(new NavigationBreakpoint(), $this->folder, 'https://example.test/tabs');
    $this->draw = fn (array $inner = [['blockName' => 'corex/tab']], string $html = '<div class="corex-tabs">x</div>'): string
        => $this->waiting->enqueue(
            $html,
            ['blockName' => 'corex/tabs', 'innerBlocks' => $inner],
            (object) ['block_type' => (object) ['view_script_handles' => ['corex-tabs-view-script']]],
        );
});

afterEach(function () {
    array_map('unlink', glob($this->folder . '/*') ?: []);
    rmdir($this->folder);
});

it('FR-034a: tabs that hold blocks bring the sheet with them, their markup unchanged', function () {
    expect(($this->draw)())->toBe('<div class="corex-tabs">x</div>')
        ->and($this->enqueued)->toBe(['corex-tabs-waiting'])
        ->and($this->waitings)->toBe(['corex-tabs-waiting' => [
            'src' => 'https://example.test/tabs/view.css',
            'deps' => [],
            'version' => 'abc',
            'path' => $this->folder . '/view.css',
        ]]);
});

it('FR-034a, FR-039: tabs in the old shape, and tabs that print nothing, load no sheet and no line of script', function () {
    ($this->draw)([]);
    ($this->draw)(html: '');

    expect($this->enqueued)->toBe([])->and($this->waitings)->toBe([])->and($this->lines)->toBe([]);
});

it('FR-034a: with another breakpoint the same rules are printed at its width', function (array $tokens, string $width) {
    $this->tokens = $tokens;
    ($this->draw)();

    $style = $this->waitings['corex-tabs-waiting'];

    expect($style['src'])->toBeFalse()
        ->and($style['inline'])->toBe("@media (width<{$width}){.a{order:1}}@media (width>={$width}){.a{order:2}}");
})->with([
    'the tabs\' own' => [['tabs' => ['breakpoint' => '640px'], 'nav' => ['breakpoint' => '1024px']], '640px'],
    'the menu\'s' => [['nav' => ['breakpoint' => '1024px']], '1024px'],
    'the tabs\' own cannot be read' => [['tabs' => ['breakpoint' => '40em'], 'nav' => ['breakpoint' => '900px']], '900px'],
    'below the floor' => [['tabs' => ['breakpoint' => '320px']], '600px'],
]);

it('FR-034a: the tabs\' own breakpoint at the default width wins over the menu\'s', function () {
    $this->tokens = ['tabs' => ['breakpoint' => '782.0px'], 'nav' => ['breakpoint' => '1024px']];
    ($this->draw)();

    expect($this->waitings['corex-tabs-waiting']['src'])->toBe('https://example.test/tabs/view.css');
});

it('FR-034a: a second tabs block registers nothing again', function () {
    $this->tokens = ['tabs' => ['breakpoint' => '900px']];
    ($this->draw)();
    $this->tokens = [];
    ($this->draw)();

    expect($this->waitings['corex-tabs-waiting']['inline'])->toContain('900px')
        ->and($this->enqueued)->toBe(['corex-tabs-waiting', 'corex-tabs-waiting']);
});

it('FR-034a: without a build there is no sheet, and the page is as it was', function () {
    unlink($this->folder . '/view.css');

    expect(($this->draw)())->toBe('<div class="corex-tabs">x</div>')
        ->and($this->enqueued)->toBe([]);
});

it('FR-034a: one line of script before the view script, however many tabs, marks the tab the address names', function () {
    ($this->draw)();
    ($this->draw)();

    expect($this->lines)->toHaveCount(1)
        ->and($this->lines[0][0])->toBe('corex-tabs-view-script')
        ->and($this->lines[0][1])->toBe('before')
        ->and($this->lines[0][2])->toContain('corexTabsNamed');
});

it('FR-034a: tabs drawn with no block instance get the sheet, and no line of script', function () {
    $this->waiting->enqueue('<div class="corex-tabs">x</div>', ['innerBlocks' => [['blockName' => 'corex/tab']]]);

    expect($this->enqueued)->toBe(['corex-tabs-waiting'])->and($this->lines)->toBe([]);
});
