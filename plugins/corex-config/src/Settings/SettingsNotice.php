<?php

declare(strict_types=1);

namespace Corex\Config\Settings;

defined('ABSPATH') || exit;

/**
 * A notice in a Settings page: the shell's `.corex-state`, with its first line in bold and a quieter
 * second one (spec 133, FR-038). Drawn between a page's cards or in one, so without a heading.
 */
final class SettingsNotice
{
    private const ICONS = [
        'success' => 'yes-alt',
        'warning' => 'warning',
        'error'   => 'dismiss',
        'info'    => 'info-outline',
    ];

    /**
     * @param string $tone  one of success, warning, error and info
     * @param string $lead  the first line, as text
     * @param string $rest  the second line, as text; empty for none
     * @param string $link  a link drawn under both, already escaped
     * @param string $class further classes
     * @param string $attrs further attributes, already escaped, with a leading space
     */
    public static function draw(
        string $tone,
        string $lead,
        string $rest = '',
        string $link = '',
        string $class = '',
        string $attrs = '',
    ): string {
        return sprintf(
            '<div class="%1$s"%2$s>%3$s<div class="corex-settings-notice__words"><p class="corex-settings-notice__lead">%4$s</p>%5$s%6$s</div></div>',
            esc_attr(trim('corex-state corex-state--' . $tone . ' corex-settings-notice ' . $class)),
            $attrs,
            self::icon($tone),
            esc_html($lead),
            $rest === '' ? '' : '<p>' . esc_html($rest) . '</p>',
            $link === '' ? '' : '<p class="corex-settings-notice__link">' . $link . '</p>',
        );
    }

    /** The mark that says a tone without its colour. */
    public static function icon(string $tone): string
    {
        return '<span class="dashicons dashicons-' . esc_attr(self::ICONS[$tone] ?? self::ICONS['info']) . '" aria-hidden="true"></span>';
    }
}
