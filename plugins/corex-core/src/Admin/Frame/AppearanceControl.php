<?php

/**
 * @package Corex
 */

declare(strict_types=1);

namespace Corex\Admin\Frame;

defined('ABSPATH') || exit;

/**
 * Where a person chooses how the CoreX admin looks to them: Dark, Light or System (spec 133, FR-020).
 * It is a button in the top bar, and on a phone the foot of the opened menu. The script of the top bar
 * makes both work, so without scripts neither is shown.
 */
final class AppearanceControl
{
    public static function forBar(string $chosen): string
    {
        return '<div class="corex-admin__appearance" data-corex-appearance>'
            . '<button type="button" class="corex-admin__bar-button" data-corex-appearance-open aria-expanded="false"'
            . ' aria-controls="corex-appearance-choices" aria-label="' . esc_attr__('Appearance: dark, light or system', 'corex') . '">'
            . '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="8"/><path d="M12 4v16M12 8h6.5M12 12h8M12 16h6.5"/></svg></button>'
            . '<div class="corex-admin__appearance-panel" id="corex-appearance-choices" hidden>'
            . self::choices($chosen, 'aria-label="' . esc_attr__('Appearance', 'corex') . '"') . '</div></div>';
    }

    public static function forRail(string $chosen): string
    {
        return '<div class="corex-admin__rail-appearance" data-corex-appearance>'
            . '<p class="corex-admin__rail-group" id="corex-rail-appearance">' . esc_html__('Appearance', 'corex') . '</p>'
            . self::choices($chosen, 'aria-labelledby="corex-rail-appearance"') . '</div>';
    }

    private static function choices(string $chosen, string $name): string
    {
        $buttons = '';
        $labels  = [
            'dark'   => _x('Dark', 'admin appearance', 'corex'),
            'light'  => _x('Light', 'admin appearance', 'corex'),
            'system' => _x('System', 'admin appearance', 'corex'),
        ];
        foreach ($labels as $choice => $label) {
            $buttons .= sprintf(
                '<button type="button" class="corex-admin__appearance-choice" data-corex-appearance-choice="%1$s" aria-pressed="%2$s">%3$s</button>',
                esc_attr($choice),
                $choice === $chosen ? 'true' : 'false',
                esc_html($label),
            );
        }

        return '<div class="corex-admin__appearance-choices" role="group" ' . $name . '>' . $buttons . '</div>'
            . '<p class="corex-admin__appearance-note" role="status" data-corex-appearance-note></p>';
    }
}
