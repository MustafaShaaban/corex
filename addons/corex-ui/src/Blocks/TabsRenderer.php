<?php

/**
 * @package Corex\Ui
 */

declare(strict_types=1);

namespace Corex\Ui\Blocks;

defined('ABSPATH') || exit;

use Corex\Blocks\BlockRenderer;

/**
 * Renders `corex/tabs` (spec 136, FR-033, FR-034, FR-035, FR-039, FR-046, FR-047).
 *
 * Tabs hold `corex/tab` blocks, which draw themselves (`TabRenderer`): each its title, then its panel.
 * This prints the root around what they drew; with scripts off every panel is shown under its title,
 * and the block's view script (`tabs/view.js`, loaded only where the block is) turns them into tabs.
 * Tabs set to "Advance by itself" carry the seconds on the root, for that script, and tabs kept as tabs
 * on a phone say so there; others carry nothing.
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
    /** The seconds each tab stays, when none are set: the default in `block.json`. */
    private const DEFAULT_SECONDS = 5;

    /** The fewest seconds a tab stays (FR-035); the editor's field has the same floor and top. */
    private const MIN_SECONDS = 4;

    /** The most. A browser's timer runs at once when asked to wait longer than it can count. */
    private const MAX_SECONDS = 60;

    public function __construct(private readonly InnerContent $inner)
    {
    }

    /**
     * @param array<string,mixed> $attributes
     */
    public function render(array $attributes, string $content, object $block): string
    {
        if ($this->inner->holdsBlocks($block)) {
            return trim($content) === ''
                ? ''
                : '<div class="corex-tabs"' . $this->advance($attributes) . $this->phone($attributes) . '>' . $content . '</div>';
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

    /**
     * The attribute that makes the tabs advance, or nothing when they do not.
     *
     * @param array<string,mixed> $attributes
     */
    private function advance(array $attributes): string
    {
        if (($attributes['advance'] ?? false) !== true) {
            return '';
        }

        $seconds = $attributes['seconds'] ?? null;
        $seconds = is_numeric($seconds) ? (float) $seconds : self::DEFAULT_SECONDS;
        $seconds = (int) max(self::MIN_SECONDS, min(self::MAX_SECONDS, $seconds));

        return ' data-corex-tabs-advance="' . esc_attr((string) $seconds) . '"';
    }

    /**
     * The attribute that keeps the tabs as tabs on a phone, or nothing when they are its accordion.
     *
     * @param array<string,mixed> $attributes
     */
    private function phone(array $attributes): string
    {
        return ($attributes['phone'] ?? '') === 'tabs' ? ' data-corex-tabs-phone="tabs"' : '';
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
