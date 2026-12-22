<?php

/**
 * @package Corex\Ui
 */

declare(strict_types=1);

namespace Corex\Ui\Blocks;

defined('ABSPATH') || exit;

/**
 * The markup of a dialog block that holds blocks (spec 136, FR-037, FR-039; design D-2): a button that opens
 * it and a native `<dialog>`, which gives the focus trap, Escape and the backdrop for free, with a header (the
 * title and the close button) that stays and a body that scrolls.
 *
 * The body holds what the inner blocks drew, printed as they drew it. A dialog saved before it held blocks has
 * its text in `content`, which is drawn, scrubbed, in the same markup until an editor opens it. With no title
 * and nothing in it, it draws nothing.
 *
 * The dialog always has a name. With a title it is labelled by its heading. With none it carries the label of
 * its trigger, which is never empty: a dialog with no name is announced as "dialog" and nothing more
 * (DECISIONS #316).
 *
 * Only the view script answers the trigger and the close button. With scripting off the style sheet shows the
 * dialog in the page, where the block is, and hides the two buttons (`shared/_dialog-panel.scss`), so what it
 * holds is not lost.
 *
 * The close button comes before the body, in the header. The order is not for looks: a browser opening a
 * dialog puts focus on the first thing in it that takes focus, and scrolls to it (DECISIONS #315).
 */
final class DialogMarkup
{
    /** The kit's cross, painted in the text colour. The editor draws the same one (`shared/dialog-edit.js`). */
    private const CROSS = '<svg class="%s__cross" viewBox="0 0 24 24" aria-hidden="true" focusable="false">'
        . '<path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"></path></svg>';

    public function __construct(private readonly InnerContent $inner)
    {
    }

    /**
     * @param string              $name       the block's class, which every class of it starts with (`corex-modal`)
     * @param array<string,mixed> $attributes the block's attributes: `title`, `triggerLabel` and the old `content`
     * @param string              $content    what its inner blocks drew
     * @param object              $block      the block being drawn (`WP_Block`)
     * @param string              $modifier   a class of the panel's own beside `$name`, '' for none
     */
    public function render(string $name, array $attributes, string $content, object $block, string $modifier = ''): string
    {
        $title = trim((string) ($attributes['title'] ?? ''));
        $body  = $this->body($attributes, $content, $block);

        if ($title === '' && $body === '') {
            return '';
        }

        $triggerLabel = trim((string) ($attributes['triggerLabel'] ?? ''));
        if ($triggerLabel === '') {
            $triggerLabel = __('Open', 'corex');
        }

        $id      = uniqid($name . '-');
        $titleId = $id . '-title';

        $heading = $title !== ''
            ? sprintf('<h2 id="%s" class="%s__title">%s</h2>', esc_attr($titleId), esc_attr($name), esc_html($title))
            : '';
        $label = $title !== ''
            ? sprintf(' aria-labelledby="%s"', esc_attr($titleId))
            : sprintf(' aria-label="%s"', esc_attr($triggerLabel));

        return sprintf(
            '<div class="%1$s-wrap">'
            . '<button type="button" class="%1$s__trigger" aria-haspopup="dialog" aria-controls="%2$s">%3$s</button>'
            . '<dialog id="%2$s" class="%4$s"%5$s>'
            . '<div class="%1$s__header">%6$s'
            . '<button type="button" class="%1$s__close" data-%1$s-close aria-label="%7$s">%8$s</button>'
            . '</div>'
            . '<div class="%1$s__body">%9$s</div>'
            . '</dialog></div>',
            esc_attr($name),
            esc_attr($id),
            esc_html($triggerLabel),
            esc_attr(trim($name . ' ' . $modifier)),
            $label,
            $heading,
            esc_attr__('Close', 'corex'),
            sprintf(self::CROSS, esc_attr($name)),
            $body,
        );
    }

    /**
     * What the dialog holds: what its blocks drew, already safe, or the text of one saved in the old shape. An
     * empty paragraph an editor left behind is nothing.
     *
     * @param array<string,mixed> $attributes
     */
    private function body(array $attributes, string $content, object $block): string
    {
        if ($this->inner->holdsBlocks($block)) {
            return $this->inner->isBlank($content) ? '' : $content;
        }

        $text = trim((string) ($attributes['content'] ?? ''));

        return $text === '' ? '' : wp_kses_post($text);
    }
}
