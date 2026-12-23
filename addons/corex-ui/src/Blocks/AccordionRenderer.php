<?php

/**
 * @package Corex\Ui
 */

declare(strict_types=1);

namespace Corex\Ui\Blocks;

defined('ABSPATH') || exit;

use Corex\Blocks\BlockRenderer;

/**
 * Renders `corex/accordion` (spec 136, FR-030 to FR-032, FR-039, FR-041, FR-042): questions that open to show their
 * answers, as native `<details>`/`<summary>`, accessible and operable from the keyboard with no script.
 *
 * An accordion holds `corex/accordion-item` blocks, which draw themselves; this prints the root around
 * what they drew. One saved in the old shape (no inner blocks, its questions and answers in `items`) is
 * drawn from that attribute, in the same markup as the items, until an editor opens it and the editor
 * migrates it. `items` is the spec-029 array (`[{title, content}]`). The shape before it, one
 * `Title | Content` per line, never reaches this: block.json types `items` as an array, so WordPress
 * drops the string before render and only the editor migrates it (DECISIONS #683). Nothing to show
 * renders nothing.
 *
 * One that opens one item at a time can always keep one open: one of its items is printed open, the
 * root says so with an attribute, and only then does the view script load (`accordion/view.js`).
 */
final class AccordionRenderer implements BlockRenderer
{
    public function __construct(
        private readonly AccordionItemMarkup $markup,
        private readonly InnerContent $inner,
        private readonly AccordionOpenItem $openItem,
        private readonly AccordionViewScript $script,
    ) {
    }

    /**
     * @param array<string,mixed> $attributes
     */
    public function render(array $attributes, string $content, object $block): string
    {
        $isOneOpen = ! empty($attributes['oneOpen']);
        $keepsOneOpen = $isOneOpen && ! empty($attributes['keepOneOpen']);

        $holdsItems = $this->inner->holdsBlocks($block);
        $items = $holdsItems ? $content : $this->oldItems($attributes, $isOneOpen, $keepsOneOpen);

        if (trim($items) === '') {
            return '';
        }

        if ($holdsItems && $isOneOpen) {
            $items = $this->openItem->one($items, $keepsOneOpen);
        }

        if ($keepsOneOpen) {
            $this->script->load();
        }

        return '<div class="corex-accordion"' . ($keepsOneOpen ? ' data-corex-accordion-keep-open' : '') . '>' . $items . '</div>';
    }

    /**
     * The items of an accordion in the old shape, drawn from its `items`.
     *
     * @param array<string,mixed> $attributes
     */
    private function oldItems(array $attributes, bool $isOneOpen, bool $keepsOneOpen): string
    {
        $items = is_array($attributes['items'] ?? null) ? $this->parse($attributes['items']) : [];
        $level = $this->markup->level($attributes['headingLevel'] ?? 0);
        $name = $isOneOpen && $items !== [] ? wp_unique_id('corex-accordion-') : '';
        $html = '';

        // Title and content were inline RichText (spec 029): the answer is passed through wp_kses_post.
        foreach ($items as $index => [$title, $body]) {
            $html .= $this->markup->item($title, $body === '' ? '' : wp_kses_post($body), $level, $name, $keepsOneOpen && $index === 0);
        }

        return $html;
    }

    /**
     * The spec-029 array (`[{title, content}]`) as title/body pairs, skipping any with no title.
     *
     * @param array<int,array{title?:string,content?:string}> $raw
     *
     * @return list<array{0:string,1:string}> title/body pairs (title non-empty)
     */
    private function parse(array $raw): array
    {
        $items = [];

        foreach ($raw as $item) {
            $title = trim((string) ($item['title'] ?? ''));
            $body  = trim((string) ($item['content'] ?? ''));

            if ($title !== '') {
                $items[] = [$title, $body];
            }
        }

        return $items;
    }
}
