<?php

/**
 * Unit tests for figures that count up (spec 149 slice 5, User Story 4; FR-040, FR-041, FR-045, FR-091): what
 * `corex/stat` prints and loads with the setting off and on, and the script's handle, which a site's block uses too.
 * What a page loads is read in `tests/Integration/Blocks/CountUpTest.php`.
 *
 * @package Corex\Tests\Unit\Ui
 */

declare(strict_types=1);

use Brain\Monkey\Functions;
use Corex\Ui\Blocks\CountUp;
use Corex\Ui\Blocks\StatRenderer;

beforeEach(function () {
    Functions\when('wp_kses_post')->returnArg();
    $this->loaded = [];
    Functions\when('wp_enqueue_script')->alias(function (string $handle): void {
        $this->loaded[] = $handle;
    });
    $this->asset = tempnam(sys_get_temp_dir(), 'corex-count-up-');
    file_put_contents($this->asset, "<?php return ['dependencies' => ['wp-i18n'], 'version' => 'abc123'];");
    $this->countUp = new CountUp($this->asset, 'https://example.test/count-up.js');
    $this->stat = fn (array $attributes): string => (new StatRenderer($this->countUp))->render($attributes, '', (object) []);
    $this->words = ['value' => '<strong>120</strong>+', 'label' => 'Projects', 'description' => 'Since 2019'];
});

afterEach(fn () => unlink($this->asset));

it('FR-040: with the setting off prints the same bytes as before it, and loads nothing', function (array $setting) {
    expect(($this->stat)($setting + $this->words))->toBe(
        '<div class="corex-stat"><span class="corex-stat__value"><strong>120</strong>+</span>'
        . '<span class="corex-stat__label">Projects</span><p class="corex-stat__desc">Since 2019</p></div>',
    )->and($this->loaded)->toBe([]);
})->with([
    'a figure saved before the setting' => [[]],
    'off'                               => [['countUp' => false]],
    'no boolean'                        => [['countUp' => 'false']],
]);

it('FR-041, FR-045: with it on prints the final value, marked, and loads the script', function () {
    expect(($this->stat)(['countUp' => true] + $this->words))->toBe(
        '<div class="corex-stat"><span class="corex-stat__value" data-corex-count-up><strong>120</strong>+</span>'
        . '<span class="corex-stat__label">Projects</span><p class="corex-stat__desc">Since 2019</p></div>',
    )->and($this->loaded)->toBe(['corex-count-up']);
});

it('FR-041a: "Also when the page opens" marks the value with its word, and loads the script in the head', function () {
    Functions\expect('wp_script_add_data')->once()->with('corex-count-up', 'group', 0);

    expect(($this->stat)(['countUp' => true, 'countUpAlways' => true] + $this->words))->toBe(
        '<div class="corex-stat"><span class="corex-stat__value" data-corex-count-up="always"><strong>120</strong>+</span>'
        . '<span class="corex-stat__label">Projects</span><p class="corex-stat__desc">Since 2019</p></div>',
    )->and($this->loaded)->toBe(['corex-count-up']);
});

it('FR-041a: without it the page and the place of the script are as they were', function (array $setting, string $mark, array $loaded) {
    Functions\expect('wp_script_add_data')->never();

    expect(($this->stat)($setting + ['value' => '120+']))
        ->toBe('<div class="corex-stat"><span class="corex-stat__value"' . $mark . '>120+</span></div>')
        ->and($this->loaded)->toBe($loaded);
})->with([
    'off'                => [['countUp' => true, 'countUpAlways' => false], ' data-corex-count-up', ['corex-count-up']],
    'no boolean'         => [['countUp' => true, 'countUpAlways' => 'true'], ' data-corex-count-up', ['corex-count-up']],
    'on, "Count up" off' => [['countUp' => false, 'countUpAlways' => true], '', []],
]);

it('FR-091: a figure with no value has nothing to count, and loads nothing', function () {
    expect(($this->stat)(['countUp' => true, 'value' => ' ', 'label' => 'Projects']))
        ->toBe('<div class="corex-stat"><span class="corex-stat__label">Projects</span></div>')
        ->and($this->loaded)->toBe([]);
});

it('FR-045: registers the script by its handle, deferred, as its build says', function () {
    Functions\expect('wp_register_script')->once()->with(
        'corex-count-up',
        'https://example.test/count-up.js',
        ['wp-i18n'],
        'abc123',
        ['strategy' => 'defer', 'in_footer' => true],
    );

    $this->countUp->register();
});

it('FR-041: registers nothing without a build, so the page keeps its values', function () {
    Functions\expect('wp_register_script')->never();

    (new CountUp($this->asset . '.none', 'https://example.test/count-up.js'))->register();
});
