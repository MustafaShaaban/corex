<?php

/**
 * Figures that count up, on real WordPress (spec 149 slice 5, User Story 4; FR-040 to FR-041a, FR-045, FR-080, FR-091):
 * a figure with the setting off prints and loads what it did; the script loads for one that has it on, by its handle;
 * a site's own block loads it the way the README of corex-ui says; and WordPress prints the theme's tokens.
 *
 * What the script does is `tests/e2e/count-up.spec.js`'s.
 *
 * @package Corex\Tests\Integration\Blocks
 */

declare(strict_types=1);

use Corex\Ui\Blocks\CountUp;

const COUNT_UP_HANDLE = 'corex-count-up';

/** @param array<string,mixed> $attributes */
function countUpStat(array $attributes): string
{
    return do_blocks('<!-- wp:corex/stat ' . serialize_block_attributes($attributes) . ' /-->');
}

/** The example of the README's section, by the language of its block of code. */
function countUpExample(string $language): string
{
    $readme = str_replace("\r\n", "\n", (string) file_get_contents(dirname(__DIR__, 3) . '/addons/corex-ui/README.md'));
    $section = strstr($readme, '### Figures that count up') ?: '';

    return preg_match("~```{$language}\n(.*?)```~s", $section, $match) === 1 ? $match[1] : '';
}

beforeEach(function () {
    wp_dequeue_script(COUNT_UP_HANDLE);
    $this->isFromCorexUi = wp_script_is(COUNT_UP_HANDLE, 'registered');
    if (! $this->isFromCorexUi) {
        // Nothing is built in CI's integration job, and corex-ui registers the script with the record its build writes.
        $record = (string) tempnam(sys_get_temp_dir(), 'corex-count-up');
        file_put_contents($record, "<?php return ['dependencies' => [], 'version' => 'test'];");
        (new CountUp($record, plugins_url('build/count-up.js', dirname(__DIR__, 3) . '/addons/corex-ui/corex-ui.php')))->register();
        unlink($record);
    }
});

afterEach(function () {
    wp_dequeue_script(COUNT_UP_HANDLE);
    // A figure that counts as the page opens moves the script to the head.
    wp_script_add_data(COUNT_UP_HANDLE, 'group', 1);
    if (! $this->isFromCorexUi) {
        wp_deregister_script(COUNT_UP_HANDLE);
    }
    if (WP_Block_Type_Registry::get_instance()->is_registered('acme/figure')) {
        unregister_block_type('acme/figure');
    }
});

it('FR-040, FR-091: a figure with the setting off prints what it did, and loads no script', function (array $setting) {
    expect(countUpStat(['value' => '120+', 'label' => 'Projects'] + $setting))->toBe(
        '<div class="corex-stat wp-block-corex-stat"><span class="corex-stat__value">120+</span>'
        . '<span class="corex-stat__label">Projects</span></div>',
    )->and(wp_script_is(COUNT_UP_HANDLE, 'enqueued'))->toBeFalse();
})->with(['not set' => [[]], 'off' => [['countUp' => false]]]);

it('FR-041, FR-045: a figure with it on prints its final value, marked, and loads the script, deferred', function () {
    expect(countUpStat(['value' => '<strong>120</strong>+', 'countUp' => true]))
        ->toContain('<span class="corex-stat__value" data-corex-count-up><strong>120</strong>+</span>')
        ->and(wp_script_is(COUNT_UP_HANDLE, 'enqueued'))->toBeTrue()
        ->and(wp_scripts()->get_data(COUNT_UP_HANDLE, 'strategy'))->toBe('defer')
        ->and(wp_scripts()->get_data(COUNT_UP_HANDLE, 'group'))->toBe(1);
    if ($this->isFromCorexUi) {
        expect(wp_scripts()->registered[COUNT_UP_HANDLE]->src)->toEndWith('/corex-ui/build/count-up.js');
    }
});

it('FR-041a: "Also when the page opens" marks the value with its word, and has the script in the head, deferred', function () {
    expect(countUpStat(['value' => '120+', 'countUp' => true, 'countUpAlways' => true]))
        ->toContain('<span class="corex-stat__value" data-corex-count-up="always">120+</span>')
        ->and(wp_script_is(COUNT_UP_HANDLE, 'enqueued'))->toBeTrue()
        ->and(wp_scripts()->get_data(COUNT_UP_HANDLE, 'strategy'))->toBe('defer')
        ->and(wp_scripts()->get_data(COUNT_UP_HANDLE, 'group'))->toBe(0);
});

it('FR-041a, FR-045: a site\'s own block does the same with the render.php the README has', function () {
    $file = (string) tempnam(sys_get_temp_dir(), 'corex-count-up');
    file_put_contents($file, countUpExample('php'));
    register_block_type('acme/figure', [
        'view_script_handles' => [COUNT_UP_HANDLE],
        'render_callback'     => static function () use ($file): string {
            ob_start();
            require $file;

            return (string) ob_get_clean();
        },
    ]);
    $html = do_blocks('<!-- wp:acme/figure /-->');
    unlink($file);

    expect($html)->toContain('data-corex-count-up="always">1,300+</span>')
        ->and(wp_script_is(COUNT_UP_HANDLE, 'enqueued'))->toBeTrue()
        ->and(wp_scripts()->get_data(COUNT_UP_HANDLE, 'group'))->toBe(0);
});

it('FR-045: a site\'s own block, as the README has it, loads the script where it is drawn and nowhere else', function () {
    $block = json_decode(countUpExample('json'), true);
    $markup = countUpExample('html');
    expect($block)->toBeArray()->and($markup)->toContain('data-corex-count-up');
    register_block_type($block['name'], [
        'view_script_handles' => (array) $block['viewScript'],
        'render_callback'     => static fn (): string => $markup,
    ]);

    do_blocks('<!-- wp:paragraph --><p>Text</p><!-- /wp:paragraph -->');
    expect(wp_script_is(COUNT_UP_HANDLE, 'enqueued'))->toBeFalse();

    expect(do_blocks("<!-- wp:{$block['name']} /-->"))->toContain('1,300+')
        ->and(wp_script_is(COUNT_UP_HANDLE, 'enqueued'))->toBeTrue();
});

it('FR-080, FR-084: WordPress prints the theme\'s tokens by the names the stat\'s sheet reads', function () {
    expect(wp_get_global_stylesheet(['variables']))
        ->toContain('--wp--custom--count-up--duration: 1200ms;')
        ->toContain('--wp--custom--count-up--easing: cubic-bezier(0.2, 0, 0, 1);')
        ->toContain('--wp--custom--count-up--threshold: 0.5;');
});
