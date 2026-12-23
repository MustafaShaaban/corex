<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Overview\Facts;

defined('ABSPATH') || exit;

/**
 * A count for each day of a period, its total and its busiest day: what a chart draws and its table
 * says (spec 133, FR-051). A day nobody recorded is null, which is not a zero.
 */
final readonly class DayCounts
{
    /**
     * @param array<string,int|null> $days       every day of the period, oldest first, by `Y-m-d`
     * @param string|null            $busiestDay null when nothing was counted; the later of two equal days
     */
    private function __construct(
        public array $days,
        public int $total,
        public ?string $busiestDay,
        public int $busiestCount,
    ) {
    }

    /**
     * @param list<string>      $days         the period's days, oldest first
     * @param array<string,int> $counted      what was counted, by day; a day left out had none
     * @param string|null       $recordedFrom the first day whose records are all still kept, when some are not
     */
    public static function of(array $days, array $counted, ?string $recordedFrom = null): self
    {
        $filled  = [];
        $busiest = null;
        foreach ($days as $day) {
            $filled[$day] = $recordedFrom !== null && $day < $recordedFrom ? null : ($counted[$day] ?? 0);
            if ($filled[$day] > 0 && $filled[$day] >= ($filled[$busiest] ?? 0)) {
                $busiest = $day;
            }
        }

        return new self($filled, (int) array_sum($filled), $busiest, (int) ($filled[$busiest] ?? 0));
    }
}
