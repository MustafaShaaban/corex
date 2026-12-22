<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Activity;

defined('ABSPATH') || exit;

use Corex\Activity\ActivityService;
use Corex\Config\Access\AccessHistory;
use Corex\Config\Retention\PrunableStore;
use DateTimeImmutable;

/**
 * Activity entries as one of the stores the daily retention sweep prunes (spec 117, FR-022).
 */
final class ActivityRetention implements PrunableStore
{
    public function __construct(
        private readonly ActivityService $activity,
        private readonly int $batchSize = 500,
    ) {
    }

    public function key(): string
    {
        return 'activity';
    }

    public function label(): string
    {
        return __('Activity entries', 'corex');
    }

    public function retentionDays(): int
    {
        return AccessHistory::ACTIVITY_DAYS;
    }

    public function pruneOlderThan(DateTimeImmutable $cutoff): int
    {
        // Each entry's own retention_until is the promise made when it was written, and not every
        // entry is promised 180 days: an email refusal is kept 30, an export or a release a year. So
        // the cutoff is turned back into the moment of the sweep, and entries go by their own date.
        // Never later than the clock: in a zone with summer time the days back can land an hour late.
        $now = min($cutoff->modify('+' . $this->retentionDays() . ' days'), new DateTimeImmutable('now'));
        $removed = 0;

        do {
            $batch = $this->activity->pruneExpired($now, $this->batchSize);
            $removed += $batch;
        } while ($batch === $this->batchSize);

        return $removed;
    }
}
