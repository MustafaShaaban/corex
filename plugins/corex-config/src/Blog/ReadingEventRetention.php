<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Blog;

defined('ABSPATH') || exit;

use Corex\Config\Retention\PrunableStore;
use DateTimeImmutable;

/**
 * Blog reading events as one of the stores the daily retention sweep prunes.
 */
final class ReadingEventRetention implements PrunableStore
{
    public function __construct(
        private readonly ReadingEventRepository $events,
        private readonly int $batchSize = 500,
    ) {
    }

    public function key(): string
    {
        return 'blog_reading_events';
    }

    public function label(): string
    {
        return __('Blog reading events', 'corex');
    }

    public function retentionDays(): int
    {
        return ReadingEventRepository::RETENTION_DAYS;
    }

    public function pruneOlderThan(DateTimeImmutable $cutoff): int
    {
        // Each event's own retention_until is the promise made when it was stored, so a later change
        // of the period does not shorten or lengthen it. The cutoff is turned back into the moment of
        // the sweep, and events go by their own date.
        // Never later than the clock: in a zone with summer time the days back can land an hour late.
        $now = min($cutoff->modify('+' . $this->retentionDays() . ' days'), new DateTimeImmutable('now'));
        $removed = 0;

        do {
            $batch = $this->events->pruneExpired($now, $this->batchSize);
            $removed += $batch;
        } while ($batch === $this->batchSize);

        return $removed;
    }
}
