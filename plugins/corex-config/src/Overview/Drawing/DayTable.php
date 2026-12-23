<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Overview\Drawing;

defined('ABSPATH') || exit;

use Corex\Config\Overview\Facts\DayCounts;

/**
 * The numbers of a chart as a table, closed until it is asked for (spec 133, FR-051): every day of
 * the period, with a zero said as a zero and a day nobody recorded said as that.
 */
final class DayTable
{
    public function __construct(private readonly DayWords $words)
    {
    }

    /** @param string $counted what is counted, heading its column and naming the table */
    public function draw(DayCounts $counts, string $counted): string
    {
        $rows = '';
        foreach ($counts->days as $day => $count) {
            $rows .= '<tr><th scope="row"><time datetime="' . esc_attr((string) $day) . '">'
                . esc_html($this->words->inTable((string) $day)) . '</time></th><td>'
                . esc_html($count === null ? __('Not recorded', 'corex') : number_format_i18n($count)) . '</td></tr>';
        }

        return self::folded(
            __('Show as a table', 'corex'),
            '<table class="corex-overview__table"><thead><tr><th scope="col">' . esc_html__('Day', 'corex')
                . '</th><th scope="col">' . esc_html($counted) . '</th></tr></thead><tbody>' . $rows . '</tbody></table>',
            $counted,
        );
    }

    /**
     * Something longer than its card, closed until asked for. With a name it scrolls inside the
     * card, and can then be reached and scrolled with the keyboard.
     */
    public static function folded(string $summary, string $body, string $scrollsAs = ''): string
    {
        return '<details class="corex-overview__more"><summary>' . esc_html($summary) . '</summary>'
            . ($scrollsAs === ''
                ? $body
                : '<div class="corex-overview__scroll" role="region" tabindex="0" aria-label="' . esc_attr($scrollsAs) . '">' . $body . '</div>')
            . '</details>';
    }
}
