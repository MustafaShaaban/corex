<?php

/**
 * Tabs until their view script arrives (spec 136, FR-034a; gap G-077).
 *
 * The rules are the view script's own sheet (`tabs/waiting.scss`, built as `view.css`), loaded only where
 * tabs that hold blocks are drawn on a page: never for tabs in the old shape, and never in the editor. Its
 * one width is the tabs' breakpoint, read as `NavigationBreakpoint` reads the menu's. A line of script at the
 * end of the page marks the tab the address names, which no style can know in time.
 *
 * @package Corex\Tests\Unit\Ui
 */

declare(strict_types=1);

use Brain\Monkey\Functions;
use Corex\Theme\NavigationBreakpoint;
use Corex\Theme\ThemeWidth;
use Corex\Theme\ThemeWidthSheet;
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
    $this->scripts = [];
    Functions\when('wp_register_script')->alias(function (string $handle, string|false $src, array $deps, string $version, bool $atEnd): void {
        $this->lines[$handle] = ['src' => $src, 'atEnd' => $atEnd, 'js' => []];
    });
    Functions\when('wp_add_inline_script')->alias(function (string $handle, string $js): void {
        $this->lines[$handle]['js'][] = $js;
    });
    Functions\when('wp_enqueue_script')->alias(function (string $handle): void {
        $this->scripts[] = $handle;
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

    $this->waiting = new TabsWaiting(new NavigationBreakpoint(new ThemeWidth()), new ThemeWidthSheet(), $this->folder, 'https://example.test/tabs');
    $this->draw = fn (array $inner = [['blockName' => 'corex/tab']], string $html = '<div class="corex-tabs">x</div>'): string
        => $this->waiting->enqueue(
            $html,
            ['blockName' => 'corex/tabs', 'innerBlocks' => $inner],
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

    expect($this->enqueued)->toBe([])->and($this->waitings)->toBe([])->and($this->scripts)->toBe([]);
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

it('FR-034a: without a whole build there is no sheet, and the page is as it was', function (string $missing) {
    unlink($this->folder . '/' . $missing);

    expect(($this->draw)())->toBe('<div class="corex-tabs">x</div>')
        ->and($this->enqueued)->toBe([]);
})->with(['view.css', 'view.asset.php']);

it('FR-034a: one line of script marks the tab the address names, at the end of the page, where every tab is there to be found', function () {
    ($this->draw)();
    ($this->draw)();

    $line = $this->lines['corex-tabs-waiting'];

    expect($this->scripts)->toContain('corex-tabs-waiting')
        ->and($line['src'])->toBeFalse()
        ->and($line['atEnd'])->toBeTrue()
        ->and($line['js'])->toHaveCount(1)
        ->and($line['js'][0])->toContain('corexTabsNamed')->toContain('corex-wait');
});

it('FR-034a: the sheet never keeps a block\'s size from depending on what it holds, so no layout can lose the tabs', function () {
    $sheet = file_get_contents(dirname(__DIR__, 3) . '/addons/corex-ui/src/Blocks/tabs/waiting.scss');
    $rules = preg_replace('~/\*.*?\*/|//[^\n]*~s', '', (string) $sheet);

    expect($rules)->not->toMatch('/\bcontain(er|er-type)?\s*:|contain-intrinsic|content-visibility/');
});

it('FR-034a: every rule of the sheet asks for the wait, so none is left when it is over', function () {
    $sheet = (string) file_get_contents(dirname(__DIR__, 3) . '/addons/corex-ui/src/Blocks/tabs/waiting.scss');

    preg_match_all('/^(?:@(?!use)[^{]+|[^@\s\/$*}][^{]*)\{/m', $sheet, $blocks);

    expect(array_map('trim', $blocks[0]))->toBe([
        '@keyframes corex-wait {',
        '@supports not (-moz-appearance: none) {',
        '@container style(--corex-wait: on) {',
        '@container style(--corex-wait-as: row) {',
        '@container style(--corex-wait-as: rows) {',
    ]);
});

it('FR-034a: Firefox does not wait, since it keeps a style query\'s rules after the animation that turned them on', function () {
    // No browser test can hold this: the browser suite runs in Chromium only.
    $sheet = (string) file_get_contents(dirname(__DIR__, 3) . '/addons/corex-ui/src/Blocks/tabs/waiting.scss');

    expect($sheet)->toMatch('/@supports not \(-moz-appearance: none\) \{(?:(?!\n\}).)*animation: 1ms 5s backwards corex-wait/s')
        ->and(substr_count($sheet, 'backwards corex-wait'))->toBe(1);
});
