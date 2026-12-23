<?php

/**
 * @package Corex
 */

declare(strict_types=1);

namespace Corex\Admin\Frame;

defined('ABSPATH') || exit;

/**
 * The bar over a CoreX screen: the search (spec 133, FR-021), the site's mode while it is not
 * Production, how the admin looks to this person (FR-020), and the notification bell (FR-014). On a
 * phone it also holds the button that opens the list of screens (FR-016), and that list has the
 * appearance at its foot.
 */
final class TopBar
{
    public function __construct(private readonly FrameSignals $signals = new NoFrameSignals())
    {
    }

    /** @param string $appearance how the admin looks to this person now: `dark`, `light` or `system` */
    public function render(string $appearance = 'system'): string
    {
        return '<div class="corex-admin__bar">'
            . '<button type="button" class="corex-admin__menu-open" aria-label="' . esc_attr__('Open the CoreX menu', 'corex')
            . '" aria-expanded="false" aria-controls="corex-admin-rail">'
            . '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>'
            . '<div class="corex-admin__brand corex-admin__brand--bar" aria-hidden="true">' . CorexMark::svg() . '<bdi>Corex</bdi></div>'
            . $this->search() . $this->mode() . AppearanceControl::forBar($appearance) . $this->signals->bell() . '</div>';
    }

    /** It opens WordPress's command palette, so it is a button that is drawn as a field. */
    private function search(): string
    {
        return '<button type="button" class="corex-admin__search" data-corex-search aria-haspopup="dialog">'
            . '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>'
            . '<span class="corex-admin__search-words">' . esc_html__('Search screens, settings, forms and submissions', 'corex') . '</span></button>';
    }

    private function mode(): string
    {
        $mode = $this->signals->mode();
        if ($mode === null) {
            return '';
        }

        // The word alone, "Staging", does not say what it is the name of.
        $text = '<span class="screen-reader-text">' . esc_html__('Site mode: ', 'corex') . '</span>' . esc_html($mode->label);
        $open = 'class="corex-admin__mode corex-badge corex-badge--' . esc_attr($mode->tone) . '"';

        return $mode->url === ''
            ? '<span ' . $open . '>' . $text . '</span>'
            : '<a ' . $open . ' href="' . esc_url($mode->url) . '">' . $text . '</a>';
    }
}
