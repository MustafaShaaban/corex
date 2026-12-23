<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Overview\Drawing;

defined('ABSPATH') || exit;

use Corex\Config\Overview\Facts\DayCounts;

/**
 * A count for each day as small bars, the busiest one marked (spec 133, user story 2). A zero keeps
 * a stub; a day nobody recorded leaves a gap, so the two never look alike.
 */
final class DayBars
{
    /** @param string $name the chart in one sentence */
    public function draw(DayCounts $counts, string $name): string
    {
        $bars = '';
        foreach ($counts->days as $day => $count) {
            $bars .= $count === null
                ? '<span class="is-unrecorded"></span>'
                : '<span' . ($day === $counts->busiestDay ? ' class="is-busiest"' : '') . ' style="block-size:'
                    . number_format($counts->busiestCount > 0 ? $count / $counts->busiestCount * 100 : 0, 2, '.', '') . '%"></span>';
        }

        return '<div class="corex-overview__days' . (count($counts->days) > 31 ? ' is-dense' : '') . '" role="img" aria-label="'
            . esc_attr($name) . '">' . $bars . '</div>';
    }
}
