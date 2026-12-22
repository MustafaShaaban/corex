<?php

/**
 * The tabs and their tabs, drawn (spec 136 slice 6a, User Story 5; FR-033, FR-034, FR-039).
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
