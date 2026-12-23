<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Overview\Drawing;

defined('ABSPATH') || exit;

/**
 * The small line icons of the Overview (spec 133). Decoration beside a word that says the same, so
 * each is hidden from a screen reader; its size and colour are the stylesheet's.
 */
final class OverviewIcon
{
    private const SHAPES = [
        'check'    => '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
        'dot'      => '<circle cx="12" cy="12" r="4" fill="currentColor" stroke="none"/>',
        'shield'   => '<path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z"/><path d="M9 12l2 2 4-4"/>',
        'warning'  => '<path d="M12 4l9 16H3zM12 10v4M12 17h.01"/>',
        'addons'   => '<rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="13" width="8" height="8" rx="1.5"/><path d="M11 7h4v6"/>',
        'inbox'    => '<path d="M4 13l3-8h10l3 8v6H4zM4 13h5l1 2h4l1-2h5"/>',
        'mail'     => '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M4 7l8 6 8-6"/>',
        'update'   => '<path d="M12 3v9M8.5 8.5L12 12l3.5-3.5"/><path d="M4 13v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5"/>',
        'document' => '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
        'failed'   => '<circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/>',
        'clock'    => '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
        'chevron'  => '<path d="M7 10l5 5 5-5"/>',
    ];

    /** @param string $name one of the shapes above; an unknown one draws nothing */
    public static function svg(string $name): string
    {
        if (! isset(self::SHAPES[$name])) {
            return '';
        }

        return '<svg class="corex-overview__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"'
            . ' stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' . self::SHAPES[$name] . '</svg>';
    }
}
