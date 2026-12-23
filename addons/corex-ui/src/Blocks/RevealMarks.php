<?php

/**
 * @package Corex\Ui
 */

declare(strict_types=1);

namespace Corex\Ui\Blocks;

defined('ABSPATH') || exit;

use WP_HTML_Tag_Processor;

/**
 * The data attributes of the blocks that reveal, written into and taken out of what blocks drew (spec 149, FR-051). The
 * sheet and the script (`shared/reveal.scss`, `shared/reveal.js`) go by them.
 *
 * - `data-corex-reveal` on a block that has the setting: its effect (`fade` or `rise`), then `inner` when its inner blocks
 *   come one after another, and `open` when it reveals as the page opens too.
 * - `data-corex-reveal-turn` on each of those inner blocks: how many come before it.
 */
final class RevealMarks
{
    private const BLOCK = 'data-corex-reveal';

    private const TURN = 'data-corex-reveal-turn';

    /** What a block can print before its own first tag: none of them is drawn. */
    private const NOT_DRAWN = ['STYLE', 'SCRIPT', 'LINK', 'META'];

    /**
     * Writes a block's setting on its first tag. A block that drew no tag comes back as it was.
     *
     * @param list<string> $words
     */
    public function block(string $html, array $words): string
    {
        return $this->onFirstTag($html, self::BLOCK, implode(' ', $words));
    }

    /** Gives an inner block a turn, with no number yet: the block that holds it counts them. */
    public function turn(string $html): string
    {
        return $this->onFirstTag($html, self::TURN, true);
    }

    /** Gives each card of a Post Template a turn: they are what a Query Loop shows, and WordPress draws them as its `li`. */
    public function cards(string $html): string
    {
        $tags = new WP_HTML_Tag_Processor($html);
        $depth = 0;
        while ($tags->next_tag(['tag_closers' => 'visit'])) {
            $tag = $tags->get_tag();
            if ($tag === 'UL' || $tag === 'OL') {
                $depth += $tags->is_tag_closer() ? -1 : 1;
            } elseif ($tag === 'LI' && $depth === 1 && ! $tags->is_tag_closer()) {
                $tags->set_attribute(self::TURN, true);
            }
        }

        return $tags->get_updated_html();
    }

    /**
     * Numbers the turns that have no number yet, in the order of the page: those of the block just drawn. With none the
     * markup comes back as it was.
     */
    public function number(string $html): string
    {
        $tags = new WP_HTML_Tag_Processor($html);
        $before = 0;
        while ($tags->next_tag()) {
            if ($tags->get_attribute(self::TURN) === true) {
                $tags->set_attribute(self::TURN, (string) $before);
                ++$before;
            }
        }

        return $tags->get_updated_html();
    }

    /**
     * Takes every mark out.
     *
     * @return array{0: string, 1: int} the markup, and how many blocks had the setting
     */
    public function without(string $html): array
    {
        if (! str_contains($html, self::BLOCK)) {
            return [$html, 0];
        }

        $tags = new WP_HTML_Tag_Processor($html);
        $blocks = 0;
        while ($tags->next_tag()) {
            $blocks += $tags->get_attribute(self::BLOCK) === null ? 0 : 1;
            $tags->remove_attribute(self::BLOCK);
            $tags->remove_attribute(self::TURN);
        }

        return [$tags->get_updated_html(), $blocks];
    }

    private function onFirstTag(string $html, string $name, string|bool $value): string
    {
        $tags = new WP_HTML_Tag_Processor($html);
        while ($tags->next_tag()) {
            if (! in_array($tags->get_tag(), self::NOT_DRAWN, true)) {
                $tags->set_attribute($name, $value);
                break;
            }
        }

        return $tags->get_updated_html();
    }
}
