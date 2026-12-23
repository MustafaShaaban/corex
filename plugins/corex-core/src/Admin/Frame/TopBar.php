<?php

/**
 * @package Corex
 */

declare(strict_types=1);

namespace Corex\Admin\Frame;

defined('ABSPATH') || exit;

/**
 * The bar over a CoreX screen: the site's mode while it is not Production, and the notification bell
 * (spec 133, FR-014). On a phone it also holds the button that opens the list of screens (FR-016).
 */
final class TopBar
{
    public function __construct(private readonly FrameSignals $signals = new NoFrameSignals())
    {
    }

    public function render(): string
    {
        return '<div class="corex-admin__bar">'
            . '<button type="button" class="corex-admin__menu-open" aria-label="' . esc_attr__('Open the CoreX menu', 'corex')
            . '" aria-expanded="false" aria-controls="corex-admin-rail">'
            . '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>'
            . '<div class="corex-admin__brand corex-admin__brand--bar" aria-hidden="true">' . CorexMark::svg() . '<bdi>Corex</bdi></div>'
            . $this->mode() . $this->signals->bell() . '</div>';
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
