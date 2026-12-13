<?php

/**
 * @package Corex\Ui
 */

declare(strict_types=1);

namespace Corex\Ui\Blocks;

defined('ABSPATH') || exit;

use Corex\Blocks\BlockRenderer;
use Countable;

/**
 * Renders `corex/tabs` (spec 136, FR-033, FR-034, FR-039).
 *
 * Tabs hold `corex/tab` blocks, which draw themselves (`TabRenderer`): each its title, then its panel.
 * This prints the root around what they drew; with scripts off every panel is shown under its title,
 * and the block's view script (`tabs/view.js`, loaded only where the block is) turns them into tabs.
 *
 * Tabs saved in the old shape (no inner blocks, their labels and text in the spec-029 array `tabs`)
 * print exactly the markup they printed before, with NO view JavaScript, until an editor presses the
 * editor's "Convert" button (DECISIONS #675): each tab is a hidden radio input + a `<label>` (the
 * clickable tab) + a panel, and a CSS `:checked` sibling rule reveals the active panel. The label and
 * content are inline RichText (wp_kses_post). A tab with no label is skipped; the first kept tab is
 * checked; an empty set renders nothing.
 */
final class TabsRenderer implements BlockRenderer
{
    /**
     * @param array<string,mixed> $attributes
     */
    public function render(array $attributes, string $content, object $block): string
    {
        if ($this->holdsBlocks($block)) {
            return trim($content) === '' ? '' : '<div class="corex-tabs">' . $content . '</div>';
        }

        $tabs  = is_array($attributes['tabs'] ?? null) ? $attributes['tabs'] : [];
        $group = wp_unique_id('corex-tabs-');

        $html  = '';
        $index = 0;

        foreach ($tabs as $tab) {
            $tab   = is_array($tab) ? $tab : [];
            $label = trim((string) ($tab['label'] ?? ''));

            if ($label === '') {
                continue;
            }

            $html .= $this->tab($group, $index, $label, (string) ($tab['content'] ?? ''), $index === 0);
            $index++;
        }

        if ($html === '') {
            return '';
        }

        return '<div class="corex-tabs">' . $html . '</div>';
    }

    private function holdsBlocks(object $block): bool
    {
        $inner = $block->inner_blocks ?? [];

        return (is_array($inner) || $inner instanceof Countable) && count($inner) > 0;
    }

    private function tab(string $group, int $index, string $label, string $content, bool $checked): string
    {
        $id = $group . '-' . $index;

        return sprintf(
            '<input type="radio" name="%1$s" id="%2$s" class="corex-tabs__radio"%3$s />'
            . '<label for="%2$s" class="corex-tabs__label">%4$s</label>'
            . '<div class="corex-tabs__panel" role="tabpanel">%5$s</div>',
            esc_attr($group),
            esc_attr($id),
            $checked ? ' checked' : '',
            wp_kses_post($label),
            wp_kses_post($content)
        );
    }
}
