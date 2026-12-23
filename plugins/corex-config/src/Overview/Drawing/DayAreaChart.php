<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Overview\Drawing;

defined('ABSPATH') || exit;

use Corex\Config\Overview\Facts\DayCounts;

/**
 * A count for each day as a line over its area (spec 133, user story 2), drawn on the server. The
 * whole chart is one image with a sentence for its name; {@see DayTable} has its numbers. Places are
 * given from the inline start, so in Arabic time runs from the right.
 */
final class DayAreaChart
{
    /** Days between two dates under the chart, by the days of the period. */
    private const DATE_EVERY = [7 => 1, 30 => 7, 90 => 14];

    /** How close to an edge, in percent, the busiest day's words stop being centred on it. */
    private const EDGE = 14.0;

    public function __construct(private readonly DayWords $words)
    {
    }

    /**
     * @param string $name the chart in one sentence
     * @param string $peak the busiest day's words over its point, '' for none
     */
    public function draw(DayCounts $counts, string $name, string $peak): string
    {
        $values = array_map(intval(...), array_values($counts->days));
        $step   = $this->step($counts->busiestCount);

        return '<div class="corex-overview__chart" role="img" aria-label="' . esc_attr($name) . '"><div class="corex-overview__plot">'
            . $this->scale($step)
            . $this->line($values, 2 * $step)
            . $this->peak($counts, 2 * $step, $peak)
            . $this->dates(array_map(strval(...), array_keys($counts->days)))
            . '</div></div>';
    }

    /** The scale is nought, a step and two steps: the smallest of 1, 2, 5, 10, 20, 50… that holds the busiest day. */
    private function step(int $most): int
    {
        for ($ten = 1; ; $ten *= 10) {
            foreach ([1, 2, 5] as $times) {
                if (2 * $times * $ten >= $most) {
                    return $times * $ten;
                }
            }
        }
    }

    private function scale(int $step): string
    {
        $lines = '';
        foreach ([0, $step, 2 * $step] as $place => $value) {
            $lines .= '<span class="corex-overview__grid-line" style="inset-block-start:' . (100 - 50 * $place) . '%"><span>'
                . esc_html(number_format_i18n($value)) . '</span></span>';
        }

        return $lines;
    }

    /** @param list<int> $values */
    private function line(array $values, int $top): string
    {
        $path = '';
        foreach ($values as $index => $value) {
            $path .= ($index === 0 ? 'M' : 'L') . $this->across($index, count($values)) . ' ' . $this->down($value, $top);
        }

        return '<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">'
            . '<path class="corex-overview__area" d="' . esc_attr($path) . 'L100 100L0 100Z"/>'
            . '<path class="corex-overview__line" d="' . esc_attr($path) . '" vector-effect="non-scaling-stroke"/></svg>';
    }

    private function peak(DayCounts $counts, int $top, string $words): string
    {
        if ($counts->busiestDay === null || $words === '') {
            return '';
        }

        $across = $this->across((int) array_search($counts->busiestDay, array_keys($counts->days), true), count($counts->days));
        $side   = match (true) {
            (float) $across < self::EDGE         => ' is-at-start',
            (float) $across > 100.0 - self::EDGE => ' is-at-end',
            default                              => '',
        };

        return '<span class="corex-overview__peak' . $side . '" style="inset-inline-start:' . $across . '%;inset-block-start:'
            . $this->down($counts->busiestCount, $top) . '%"><span>' . esc_html($words) . '</span></span>';
    }

    /** @param list<string> $days */
    private function dates(array $days): string
    {
        $last  = count($days) - 1;
        $every = self::DATE_EVERY[count($days)] ?? max(1, intdiv(count($days), 4));
        $html  = '';
        // A date too close to "Today" would run into it.
        for ($index = 0; $index < $last && ($last - $index) * 5 >= $every * 3; $index += $every) {
            $html .= '<span class="corex-overview__date' . ($index === 0 ? ' is-first' : '') . '" style="inset-inline-start:'
                . $this->across($index, count($days)) . '%">' . esc_html($this->words->short($days[$index])) . '</span>';
        }

        return $html . '<span class="corex-overview__date is-last">' . esc_html__('Today', 'corex') . '</span>';
    }

    /** With a point in every language: these are numbers of a style and a path, not words. */
    private function across(int $index, int $count): string
    {
        return number_format($count > 1 ? $index / ($count - 1) * 100 : 0, 2, '.', '');
    }

    private function down(int $value, int $top): string
    {
        return number_format(100 - $value / $top * 100, 2, '.', '');
    }
}
