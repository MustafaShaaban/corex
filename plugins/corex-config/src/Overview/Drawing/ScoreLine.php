<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Overview\Drawing;

defined('ABSPATH') || exit;

/**
 * The last few scores as a line with its newest point marked (spec 133, FR-034). Its scale is close
 * around the scores, so it shows their direction and not their size: the number beside it does that.
 */
final class ScoreLine
{
    /**
     * @param list<int|null> $scores oldest first; null for a check that gave none
     * @param string         $name   the chart in one sentence
     */
    public function draw(array $scores, string $name): string
    {
        $given = array_filter($scores, 'is_int');
        if ($given === []) {
            return '';
        }

        $low    = max(0, intdiv(max(0, min($given) - 5), 5) * 5);
        $high   = min(100, (int) ceil(max($given) / 5) * 5);
        $span   = max(5, $high - $low);
        $path   = '';
        $points = [];
        foreach ($given as $index => $score) {
            $points[] = [
                number_format(count($scores) > 1 ? $index / (count($scores) - 1) * 100 : 100, 2, '.', ''),
                number_format(100 - ($score - $low) / $span * 100, 2, '.', ''),
            ];
        }
        foreach ($points as $index => [$across, $down]) {
            $path .= ($index === 0 ? 'M' : 'L') . $across . ' ' . $down;
        }
        [$across, $down] = $points[count($points) - 1];

        return '<div class="corex-overview__score-line" role="img" aria-label="' . esc_attr($name) . '"><div class="corex-overview__plot">'
            . '<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">'
            . '<path class="corex-overview__line" d="' . esc_attr($path) . '" vector-effect="non-scaling-stroke"/></svg>'
            . '<span class="corex-overview__point" style="inset-inline-start:' . $across . '%;inset-block-start:' . $down . '%"></span>'
            . '</div></div>';
    }
}
