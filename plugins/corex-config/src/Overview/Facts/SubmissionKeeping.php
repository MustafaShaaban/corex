<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Overview\Facts;

defined('ABSPATH') || exit;

use Corex\Activity\ActivityService;
use Corex\Config\Retention\SubmissionRetention;
use Corex\Config\Submissions\SubmissionAccessScope;
use Corex\Config\Submissions\SubmissionFigures;
use Throwable;

/**
 * Reads what {@see SubmissionChange} decides by: whether the submissions of the period and of the one
 * before are all still there. The activity record is kept 180 days, as long as the two longest
 * periods together, so a deletion inside them has not been forgotten.
 */
final class SubmissionKeeping
{
    public function __construct(
        private readonly SubmissionFigures $figures,
        private readonly SubmissionRetention $retention,
        private readonly ActivityService $activity,
    ) {
    }

    /**
     * @return array{first:string|null,trashed:int,deleted:int,retentionDays:int}|null null when it
     *                                                                                 could not be read
     */
    public function read(SubmissionAccessScope $scope, OverviewPeriod $period, string $form): ?array
    {
        try {
            return $this->figures->kept($scope, $period->earlierFirstDay(), $form) + [
                'deleted'       => $this->deletedSince($period),
                'retentionDays' => $this->retention->days(),
            ];
        } catch (Throwable) {
            return null;
        }
    }

    /** Whether any was deleted: 1 or 0, for one is enough to leave the comparison out. */
    private function deletedSince(OverviewPeriod $period): int
    {
        return count($this->activity->query([
            'kind'      => 'submission.deleted',
            'date_from' => $period->today->modify('-' . (2 * $period->days - 1) . ' days'),
        ], 1, 1));
    }
}
