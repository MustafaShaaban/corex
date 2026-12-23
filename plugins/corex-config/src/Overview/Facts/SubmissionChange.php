<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Overview\Facts;

defined('ABSPATH') || exit;

/**
 * How much more or fewer submissions than in the period before, in percent, and only when both
 * periods are recorded whole (spec 133, FR-050).
 *
 * CoreX keeps no count of what arrived, only the submissions themselves, so a removed one lowers the
 * count of the day it came. These are the ways a submission leaves, and what tells of each:
 *
 * - the trash: it is still a post, dated the day it came, so one from either period is seen;
 * - deleted for good, by a person or when the trash expires: the activity record says it happened and
 *   not which day the submission was from, so any deletion since the earlier period began counts;
 * - the retention rule: with a window shorter than the two periods, submissions of theirs are due;
 * - the site is newer than the earlier period: a submission from before it began is the only sign
 *   that submissions were being kept on its first day.
 *
 * What cannot be seen: a submission deleted by code that is not CoreX's leaves no record.
 */
final class SubmissionChange
{
    /**
     * @param array{first:string|null,trashed:int,deleted:int,retentionDays:int} $kept
     *   `first` the day of the oldest submission kept; `trashed` those of the two periods in the
     *   trash; `deleted` deletions recorded since the earlier one began; `retentionDays` 0 for no rule
     *
     * @return int|null null when it cannot honestly be said
     */
    public function percent(OverviewPeriod $period, int $current, int $earlier, array $kept): ?int
    {
        $whole = $earlier > 0
            && $kept['trashed'] === 0
            && $kept['deleted'] === 0
            && ($kept['retentionDays'] === 0 || $kept['retentionDays'] >= 2 * $period->days)
            && $kept['first'] !== null
            && $kept['first'] < $period->earlierFirstDay();

        return $whole ? (int) round(($current - $earlier) / $earlier * 100) : null;
    }
}
