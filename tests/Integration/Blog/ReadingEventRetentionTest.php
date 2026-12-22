<?php

/**
 * Blog reading events are deleted once their own retention date has passed (DECISIONS #793), on
 * real WordPress.
 *
 * The Blog Pro guide says reading events are kept 180 days and every event is written with the date
 * it is kept until, but nothing deleted one. Their table is now one of the stores the daily
 * retention sweep prunes.
 *
 * The events these tests write are dated in 2001, so a prune they run by hand reaches no real event
 * of the site.
 *
 * @package Corex\Tests\Integration\Blog
 */

declare(strict_types=1);

use Corex\Boot;
use Corex\Config\Blog\ReadingEvent;
use Corex\Config\Blog\ReadingEventRepository;
use Corex\Config\Blog\ReadingEventRetention;
use Corex\Config\Blog\ReadingEventTable;
use Corex\Config\Retention\RetentionScheduler;
use Corex\Config\Retention\RetentionSweep;
use Corex\Database\Schema\Migrator;

/** What marks these tests' events among the site's own. */
const READING_RETENTION_VISITOR = 'reading-event-retention-test';

function readingRetentionEvent(string $occurredAt, ?string $keptUntil = null): void
{
    global $wpdb;

    $visitor = hash('sha256', READING_RETENTION_VISITOR);
    Boot::app()->container()->make(ReadingEventRepository::class)->append(new ReadingEvent(
        postId: 1,
        eventType: ReadingEvent::VIEW,
        visitorHash: $visitor,
        occurredAt: new DateTimeImmutable($occurredAt, new DateTimeZone('UTC')),
    ));

    if ($keptUntil !== null) {
        $wpdb->update(
            (new Migrator())->fullName(ReadingEventTable::NAME),
            ['retention_until' => $keptUntil],
            ['visitor_hash' => $visitor, 'occurred_at' => $occurredAt],
        );
    }
}

/** @return list<string> when each of these tests' events that are left occurred */
function readingRetentionEventsLeft(): array
{
    global $wpdb;

    return array_map('strval', $wpdb->get_col($wpdb->prepare(
        'SELECT occurred_at FROM ' . (new Migrator())->fullName(ReadingEventTable::NAME) . ' WHERE visitor_hash = %s ORDER BY occurred_at ASC',
        hash('sha256', READING_RETENTION_VISITOR),
    )));
}

/** The cutoff the sweep hands the store when it runs at this moment. */
function readingRetentionCutoffAt(string $now): DateTimeImmutable
{
    return (new DateTimeImmutable($now, new DateTimeZone('UTC')))->modify('-180 days');
}

afterEach(function () {
    global $wpdb;

    $wpdb->delete(
        (new Migrator())->fullName(ReadingEventTable::NAME),
        ['visitor_hash' => hash('sha256', READING_RETENTION_VISITOR)],
    );
});

it('deletes a reading event after its 180 days and keeps one inside them', function () {
    readingRetentionEvent('2001-01-01 10:00:00');
    readingRetentionEvent('2001-03-01 10:00:00');

    $removed = Boot::app()->container()->make(ReadingEventRetention::class)
        ->pruneOlderThan(readingRetentionCutoffAt('2001-07-01 00:00:00'));

    expect($removed)->toBe(1)
        ->and(readingRetentionEventsLeft())->toBe(['2001-03-01 10:00:00']);
});

it('honours a reading event stored with a longer or a shorter retention than 180 days', function () {
    readingRetentionEvent('2001-01-01 10:00:00', '2002-01-01 10:00:00');
    readingRetentionEvent('2001-06-01 10:00:00', '2001-07-01 10:00:00');

    Boot::app()->container()->make(ReadingEventRetention::class)
        ->pruneOlderThan(readingRetentionCutoffAt('2001-08-01 00:00:00'));

    expect(readingRetentionEventsLeft())->toBe(['2001-01-01 10:00:00']);
});

it('keeps a reading event whose date is still ahead when the cutoff it is given comes out too late', function () {
    $tomorrow = (new DateTimeImmutable('+1 day', new DateTimeZone('UTC')))->format('Y-m-d H:i:s');
    readingRetentionEvent('2001-01-01 10:00:00', $tomorrow);

    Boot::app()->container()->make(ReadingEventRetention::class)
        ->pruneOlderThan(new DateTimeImmutable('-178 days'));

    expect(readingRetentionEventsLeft())->toBe(['2001-01-01 10:00:00']);
});

it('deletes reading events in batches until none is left', function () {
    foreach (range(1, 7) as $day) {
        readingRetentionEvent(sprintf('2001-01-%02d 10:00:00', $day));
    }

    $removed = (new ReadingEventRetention(Boot::app()->container()->make(ReadingEventRepository::class), batchSize: 3))
        ->pruneOlderThan(readingRetentionCutoffAt('2001-08-01 00:00:00'));

    expect($removed)->toBe(7)
        ->and(readingRetentionEventsLeft())->toBe([]);
});

it('removes nothing, and does not fail, where the reading events table is missing', function () {
    global $wpdb;

    $prefix = $wpdb->prefix;
    $shown = $wpdb->suppress_errors(true);
    $wpdb->prefix = 'no_such_site_';
    try {
        $removed = Boot::app()->container()->make(ReadingEventRetention::class)
            ->pruneOlderThan(readingRetentionCutoffAt('2001-07-01 00:00:00'));
    } finally {
        $wpdb->prefix = $prefix;
        $wpdb->suppress_errors($shown);
    }

    expect($removed)->toBe(0);
});

it('deletes expired reading events in the daily retention run, and keeps the rest', function () {
    readingRetentionEvent('2001-01-01 10:00:00');
    readingRetentionEvent('2001-01-02 10:00:00', '2099-01-01 10:00:00');

    do_action(RetentionScheduler::HOOK);
    $plan = array_column(Boot::app()->container()->make(RetentionSweep::class)->preview(), 'retentionDays', 'key');

    expect(readingRetentionEventsLeft())->toBe(['2001-01-02 10:00:00'])
        ->and($plan)->toHaveKey('blog_reading_events', 180);
});
