<?php

/**
 * The tabs and their tabs, drawn (spec 136 slices 6a, 6b and 11b, User Story 5; FR-033, FR-034, FR-035,
 * FR-039, FR-046, FR-047).
 *
 * Tabs that hold `corex/tab` blocks print their root around what the tabs drew. Each tab prints its
 * title, then its panel, whose `id` is the tab's fragment: with scripts off, every panel is shown
 * under its title, in order, with no radio input. Tabs saved in the old shape (no inner blocks, their
 * labels and text in `tabs`) print exactly today's markup, radio inputs and no script, until an editor
 * converts them: `tests/Fixtures/Blocks/tabs-old-shape/renderer.html` is what this renderer printed
 * for `saved.html` before this slice, captured with the same stubs as here.
 *
 * @package Corex\Tests\Unit\Ui
 */

declare(strict_types=1);

use Brain\Monkey\Functions;
use Corex\Ui\Blocks\InnerContent;
use Corex\Ui\Blocks\TabsRenderer;

const TABS_OLD_SHAPE_FIXTURES = __DIR__ . '/../../Fixtures/Blocks/tabs-old-shape';

beforeEach(function () {
    Functions\when('esc_attr')->returnArg();
    Functions\when('wp_kses_post')->returnArg();
    Functions\when('wp_unique_id')->alias(static fn (string $prefix = ''): string => $prefix . '1');
});

/** A block as WordPress passes it, with inner blocks. */
function tabsBlock(array $innerBlocks = []): object
{
    return (object) ['inner_blocks' => $innerBlocks];
}

/** What a tab draws: its title, then its panel. */
function tabHtml(string $label, string $id, string $panel = ''): string
{
    return '<div class="corex-tabs__section">'
        . '<div class="corex-tabs__title">' . $label . '</div>'
        . '<div class="corex-tabs__panel" id="' . $id . '">' . $panel . '</div>'
        . '</div>';
}

/** The attributes of the saved example, read from its block comment. */
function tabsOldShapeAttributes(): array
{
    preg_match('~<!-- wp:corex/tabs (\{.*\}) /-->~s', (string) file_get_contents(TABS_OLD_SHAPE_FIXTURES . '/saved.html'), $match);

    return json_decode($match[1], true);
}

it("FR-039: tabs saved in the old shape print today's markup, byte for byte", function () {
    $html = (new TabsRenderer(new InnerContent()))->render(tabsOldShapeAttributes(), '', tabsBlock());

    expect($html)->toBe((string) file_get_contents(TABS_OLD_SHAPE_FIXTURES . '/renderer.html'))
        ->toContain('type="radio"');
});

it('FR-039: old tabs with nothing to show print nothing, as before', function () {
    $renderer = new TabsRenderer(new InnerContent());

    expect($renderer->render(['tabs' => []], '', tabsBlock()))->toBe('')
        ->and($renderer->render([], '', tabsBlock()))->toBe('')
        ->and($renderer->render(['tabs' => [['label' => ' ', 'content' => 'C']]], '', tabsBlock()))->toBe('');
});

it('FR-033: tabs that hold tabs print their root around what the tabs drew, and no radio input', function () {
    $tabs = tabHtml('Overview', 'overview', '<p>One</p>') . "\n" . tabHtml('Pricing', 'pricing', '<p>Two</p>');

    $html = (new TabsRenderer(new InnerContent()))->render(['tabs' => [['label' => 'Old', 'content' => 'Ignored']]], $tabs, tabsBlock([(object) [], (object) []]));

    expect($html)->toBe('<div class="corex-tabs">' . $tabs . '</div>')
        ->not->toContain('radio')
        ->not->toContain('Ignored');
});

it('FR-033: tabs whose tabs all drew nothing print nothing', function () {
    expect((new TabsRenderer(new InnerContent()))->render([], "\n\n", tabsBlock([(object) []])))->toBe('');
});

/** The root these settings print, around one tab. */
function tabsRoot(array $attributes): string
{
    $html = (new TabsRenderer(new InnerContent()))->render($attributes, tabHtml('Overview', 'overview'), tabsBlock([(object) []]));

    return substr($html, 0, (int) strpos($html, '>') + 1);
}

it('FR-035: tabs that do not advance print the root they printed, with no attribute', function (array $attributes) {
    expect(tabsRoot($attributes))->toBe('<div class="corex-tabs">');
})->with([
    'nothing set' => [[]],
    'off' => [['advance' => false, 'seconds' => 8]],
    'seconds alone' => [['seconds' => 8]],
    'a word for on' => [['advance' => 'yes']],
]);

it('FR-035: tabs that advance print the seconds: 5 when none are set, never under 4 nor over 60', function (mixed $seconds, string $printed) {
    expect(tabsRoot(['advance' => true, 'seconds' => $seconds]))
        ->toBe('<div class="corex-tabs" data-corex-tabs-advance="' . $printed . '">');
})->with([
    'none' => [null, '5'],
    'as set' => [8, '8'],
    'the floor' => [4, '4'],
    'under the floor' => [3, '4'],
    'zero' => [0, '4'],
    'below zero' => [-10, '4'],
    'a part of a second' => [6.7, '6'],
    'a number in quotes' => ['9', '9'],
    'over the top' => [61, '60'],
    'more than a timer can wait' => [1e300, '60'],
    'words' => ['soon', '5'],
    'markup' => ['"><script>', '5'],
    'a list' => [[7], '5'],
]);

it('FR-035: tabs in the old shape never advance, whatever is set on them', function () {
    $attributes = ['advance' => true, 'seconds' => 8] + tabsOldShapeAttributes();

    expect((new TabsRenderer(new InnerContent()))->render($attributes, '', tabsBlock()))
        ->toBe((string) file_get_contents(TABS_OLD_SHAPE_FIXTURES . '/renderer.html'));
});

it('FR-047: tabs at the default on a phone print the bytes they printed before the setting', function (array $phone) {
    $renderer = new TabsRenderer(new InnerContent());
    $tabs = tabHtml('Overview', 'overview', '<p>One</p>');
    $block = tabsBlock([(object) []]);

    expect($renderer->render($phone, $tabs, $block))
        ->toBe('<div class="corex-tabs">' . $tabs . '</div>')
        ->and($renderer->render($phone + ['advance' => true, 'seconds' => 8], $tabs, $block))
        ->toBe('<div class="corex-tabs" data-corex-tabs-advance="8">' . $tabs . '</div>');
})->with([
    'nothing set' => [[]],
    'the default, saved' => [['phone' => 'accordion']],
    'a word that is no choice' => [['phone' => 'Tabs"><script>']],
    'another type' => [['phone' => true]],
]);

it('FR-046: tabs kept as tabs on a phone say so on the root, and nothing else changes', function () {
    expect(tabsRoot(['phone' => 'tabs']))->toBe('<div class="corex-tabs" data-corex-tabs-phone="tabs">')
        ->and(tabsRoot(['phone' => 'tabs', 'advance' => true, 'seconds' => 8]))
        ->toBe('<div class="corex-tabs" data-corex-tabs-advance="8" data-corex-tabs-phone="tabs">');
});

it("FR-047: tabs in the old shape print today's markup, whatever is set for a phone", function () {
    expect((new TabsRenderer(new InnerContent()))->render(['phone' => 'tabs'] + tabsOldShapeAttributes(), '', tabsBlock()))
        ->toBe((string) file_get_contents(TABS_OLD_SHAPE_FIXTURES . '/renderer.html'));
});

it("FR-046: the fade's width and the most a label takes are the theme's tokens, with the approved drawing's defaults", function () {
    $theme = json_decode((string) file_get_contents(__DIR__ . '/../../../theme/theme.json'), true);

    expect($theme['settings']['custom']['tabs'] ?? null)->toBe(['phoneFade' => '2rem', 'phoneLabelMax' => '75cqi']);
});
