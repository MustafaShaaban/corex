<?php

/**
 * A Query Loop that took the place of a retired list block (spec 149, FR-007, FR-091): the block's stylesheet
 * loads where a loop with the block's class is printed, and nowhere else.
 *
 * @package Corex\Tests\Unit\Blocks
 */

declare(strict_types=1);

use Brain\Monkey\Filters;
use Brain\Monkey\Functions;
use Corex\Blocks\QueryLoopStyles;

beforeEach(function () {
    Functions\when('generate_block_asset_handle')->alias(static fn (string $name): string => str_replace('/', '-', $name) . '-style');
    $this->styles = new QueryLoopStyles();
    $this->styles->add('corex-posts', 'corex/posts');
    $this->styles->add('corex-projects', 'corex/projects');
});

it('FR-007: a loop with the class of a retired block brings that block\'s stylesheet, and its markup is untouched', function () {
    Functions\expect('wp_enqueue_style')->once()->with('corex-posts-style');

    expect($this->styles->enqueue('<div>loop</div>', ['attrs' => ['className' => 'alignwide  corex-posts mine']]))->toBe('<div>loop</div>');
});

it('FR-007, FR-091: any other loop brings none', function (array $block) {
    Functions\expect('wp_enqueue_style')->never();

    expect($this->styles->enqueue('<div>loop</div>', $block))->toBe('<div>loop</div>');
})->with([
    'no class'                      => [['attrs' => []]],
    'a class that only contains it' => [['attrs' => ['className' => 'corex-posts-mine']]],
]);

it('listens to the Query Loop only, once', function () {
    expect(Filters\has('render_block_core/query', [$this->styles, 'enqueue']))->not->toBeFalse()
        ->and(has_filter('render_block'))->toBeFalse();
});
