<?php

/**
 * Tabs saved in the old shape load no script (spec 136 slice 6a, FR-039; DECISIONS #675).
 *
 * WordPress enqueues a block's `viewScript` after its render callback, for every block of the type.
 * Tabs in the old shape need none: their radio inputs work without one, and they are drawn as they
 * were. Their render takes back the view script it enqueued, unless the page had it already (tabs
 * that hold blocks drawn before), so a page with only old tabs loads exactly what it loaded before.
 *
 * @package Corex\Tests\Unit\Ui
 */

declare(strict_types=1);

use Brain\Monkey\Functions;
use Corex\Ui\Blocks\TabsViewScript;

beforeEach(function () {
    $this->queue = (object) ['queue' => []];
    Functions\when('wp_scripts')->alias(fn (): object => $this->queue);
    $this->dequeued = [];
    Functions\when('wp_dequeue_script')->alias(function (string $handle): void {
        $this->dequeued[] = $handle;
        $this->queue->queue = array_values(array_diff($this->queue->queue, [$handle]));
    });
});

/** A tabs block as WordPress gives it to the filters: parsed, and its instance with its type. */
function tabsViewScriptBlock(array $innerBlocks = []): array
{
    return [
        ['blockName' => 'corex/tabs', 'attrs' => [], 'innerBlocks' => $innerBlocks],
        (object) ['block_type' => (object) ['view_script_handles' => ['corex-tabs-view-script']]],
    ];
}

/** Draws one tabs block through the two filters, enqueuing its view script between them, as WordPress does. */
function tabsViewScriptDraw(TabsViewScript $script, object $queue, array $innerBlocks = []): string
{
    [$parsed, $instance] = tabsViewScriptBlock($innerBlocks);
    $script->before($parsed);
    $queue->queue = array_values(array_unique([...$queue->queue, 'corex-tabs-view-script']));

    return $script->after('<div class="corex-tabs"></div>', $parsed, $instance);
}

it('FR-039: tabs in the old shape take back the view script their render enqueued', function () {
    $html = tabsViewScriptDraw(new TabsViewScript(), $this->queue);

    expect($html)->toBe('<div class="corex-tabs"></div>')
        ->and($this->dequeued)->toBe(['corex-tabs-view-script'])
        ->and($this->queue->queue)->toBe([]);
});

it('FR-034: tabs that hold blocks keep their view script', function () {
    tabsViewScriptDraw(new TabsViewScript(), $this->queue, [['blockName' => 'corex/tab']]);

    expect($this->dequeued)->toBe([])
        ->and($this->queue->queue)->toBe(['corex-tabs-view-script']);
});

it('FR-034: old tabs drawn after tabs that hold blocks leave the script those need', function () {
    $script = new TabsViewScript();
    tabsViewScriptDraw($script, $this->queue, [['blockName' => 'corex/tab']]);
    tabsViewScriptDraw($script, $this->queue);

    expect($this->dequeued)->toBe([])
        ->and($this->queue->queue)->toBe(['corex-tabs-view-script']);
});

it('FR-034: once tabs that hold blocks were drawn, old tabs never take the script back, even when the queues noted are out of step', function () {
    $script = new TabsViewScript();
    [$old, $oldInstance] = tabsViewScriptBlock();
    [$new, $newInstance] = tabsViewScriptBlock([['blockName' => 'corex/tab']]);
    // Old tabs note an empty queue; tabs that hold blocks are then drawn with no `render_block_data`
    // (a WP_Block rendered directly), so they take the old tabs' note and leave none for them.
    $script->before($old);
    $this->queue->queue = ['corex-tabs-view-script'];
    $script->after('<div class="corex-tabs"></div>', $new, $newInstance);
    $script->after('<div class="corex-tabs"></div>', $old, $oldInstance);

    expect($this->dequeued)->toBe([])
        ->and($this->queue->queue)->toBe(['corex-tabs-view-script']);
});

it('FR-039: once the script tabs needed is dequeued by someone else, old tabs drawn after take it back again', function () {
    $script = new TabsViewScript();
    tabsViewScriptDraw($script, $this->queue, [['blockName' => 'corex/tab']]);
    $this->queue->queue = [];
    tabsViewScriptDraw($script, $this->queue);

    expect($this->dequeued)->toBe(['corex-tabs-view-script'])
        ->and($this->queue->queue)->toBe([]);
});

it('FR-034: tabs that hold blocks drawn after old tabs enqueue it again', function () {
    $script = new TabsViewScript();
    tabsViewScriptDraw($script, $this->queue);
    tabsViewScriptDraw($script, $this->queue, [['blockName' => 'corex/tab']]);

    expect($this->queue->queue)->toBe(['corex-tabs-view-script']);
});

it('leaves every other block, and its scripts, as they are', function () {
    $script = new TabsViewScript();
    $paragraph = ['blockName' => 'core/paragraph', 'innerBlocks' => []];

    expect($script->before($paragraph))->toBe($paragraph)
        ->and($script->after('<p>A</p>', $paragraph, (object) []))->toBe('<p>A</p>')
        ->and($this->dequeued)->toBe([]);
});
