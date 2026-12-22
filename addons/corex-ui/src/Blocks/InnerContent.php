<?php

/**
 * @package Corex\Ui
 */

declare(strict_types=1);

namespace Corex\Ui\Blocks;

defined('ABSPATH') || exit;

use Countable;

/**
 * What a block that holds blocks asks of what it holds (spec 136, "Blocks that hold blocks").
 */
final class InnerContent
{
    /**
     * Whether a block holds blocks. One that holds none and has its old attribute filled is in the old
     * shape (FR-039).
     *
     * @param object $block the block being drawn (`WP_Block`)
     */
    public function holdsBlocks(object $block): bool
    {
        $inner = $block->inner_blocks ?? [];

        return (is_array($inner) || $inner instanceof Countable) && count($inner) > 0;
    }

    /**
     * Whether markup says nothing: whitespace, or only paragraphs that hold nothing but spaces, no-break
     * spaces and line breaks. The editor starts what holds blocks with an empty paragraph, and one left
     * empty is saved and drawn as `<p></p>` (DECISIONS #683).
     */
    public function isBlank(string $html): bool
    {
        $blank = '(?:\s|&nbsp;|&#160;|&#xa0;|\x{00A0}|<br\s*\/?>)*';
        $rest = preg_replace('~<p\b[^>]*>' . $blank . '</p>~iu', '', $html);

        return $rest !== null && preg_match('~^' . $blank . '$~iu', $rest) === 1;
    }
}
