<?php

/**
 * Unit tests for what the corex/drawer renderer (spec 068, US9; spec 136 slice 8b, FR-037) adds to the parts it
 * shares with the modal (`DialogRenderersTest`): the side of the window its panel is on.
 *
 * @package Corex\Tests\Unit\Ui
 */

declare(strict_types=1);

use Brain\Monkey\Functions;
use Corex\Ui\Blocks\DialogMarkup;
use Corex\Ui\Blocks\DrawerRenderer;
use Corex\Ui\Blocks\InnerContent;

it('FR-037: puts the panel on the side chosen, and at the end for no side or one it does not know', function (array $side, string $class) {
    Functions\stubs(['__', 'esc_attr__', 'esc_html', 'esc_attr', 'wp_kses_post']);

    $html = (new DrawerRenderer(new DialogMarkup(new InnerContent())))
        ->render(['title' => 'Hi', ...$side], '', (object) []);

    expect($html)->toContain('<dialog id=')
        ->toMatch('~<dialog [^>]*class="corex-drawer ' . $class . '"~');
})->with([
    'the start' => [['side' => 'start'], 'corex-drawer--start'],
    'the end'   => [['side' => 'end'], 'corex-drawer--end'],
    'none'      => [[], 'corex-drawer--end'],
    'unknown'   => [['side' => 'diagonal" x="'], 'corex-drawer--end'],
]);
