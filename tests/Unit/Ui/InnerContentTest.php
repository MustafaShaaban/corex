<?php

/**
 * What the blocks that hold blocks ask of what they hold (spec 136, FR-030 to FR-039): whether there are
 * inner blocks at all, the test of the new shape against the old one, and whether what they drew says
 * nothing.
 *
 * @package Corex\Tests\Unit\Ui
 */

declare(strict_types=1);

use Corex\Ui\Blocks\InnerContent;

it('FR-039: a block holds blocks when its inner blocks, a list or a countable, are not empty', function (object $block, bool $holds) {
    expect((new InnerContent())->holdsBlocks($block))->toBe($holds);
})->with([
    'no inner_blocks'   => [(object) [], false],
    'an empty list'     => [(object) ['inner_blocks' => []], false],
    'a list'            => [(object) ['inner_blocks' => [new stdClass()]], true],
    'an empty countable' => [(object) ['inner_blocks' => new ArrayObject()], false],
    'a countable'       => [(object) ['inner_blocks' => new ArrayObject([new stdClass()])], true],
    'not a list'        => [(object) ['inner_blocks' => 'x'], false],
]);

it('is blank when it holds only whitespace and blank paragraphs', function (string $html, bool $blank) {
    expect((new InnerContent())->isBlank($html))->toBe($blank);
})->with([
    'nothing'                       => ['', true],
    'whitespace'                    => ["\n  \n", true],
    'an empty paragraph'            => ["\n<p></p>\n", true],
    'blank paragraphs'              => ["<p class=\"wp-block-paragraph\">&nbsp;</p><p><br></p><p>\u{00A0}</p>", true],
    'a lone line break'             => ['<br />', true],
    'text'                          => ['<p>A</p>', false],
    'bare text'                     => ['A', false],
    'an image after a blank line'   => ['<p></p><img src="/a.jpg" alt="">', false],
    'a preformatted block'          => ['<pre></pre>', false],
]);
