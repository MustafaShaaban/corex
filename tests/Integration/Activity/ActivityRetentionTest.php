<?php

/**
 * Activity entries are deleted once their own retention date has passed (spec 117, FR-022;
 * DECISIONS #793), on real WordPress.
 *
 * The Access screen says entries are kept 180 days, every entry is written with the date it is kept
 * until, and nothing deleted one: `ActivityService::pruneExpired()` had no caller. The activity table
 * is now one of the stores the daily retention sweep prunes.
 *
 * The entries these tests write are dated in 2001, so a prune they run by hand reaches no real entry
 * of the site.
 *
 * @package Corex\Tests\Integration\Activity
 */

declare(strict_types=1);

use Corex\Activity\ActivityEvent;
use Corex\Activity\ActivityService;
use Corex\Boot;
use Corex\Config\Activity\ActivityRetention;
use Corex\Config\Activity\ActivityTable;
use Corex\Config\Retention\RetentionScheduler;
use Corex\Config\Retention\RetentionSweep;
use Corex\Database\Schema\Migrator;

const ACTIVITY_RETENTION_KIND = 'integration.activity_retention';

function activityRetentionEntry(string $name, string $occurredAt, string $keptUntil): void
{
    $utc = new DateTimeZone('UTC');
    Boot::app()->container()->make(ActivityService::class)->record(
        actorId: 0,
        actorKind: ActivityEvent::ACTOR_SYSTEM,
        actorLabel: 'Retention test',
        area: ActivityEvent::AREA_OPERATIONS,
        kind: ACTIVITY_RETENTION_KIND,
        targetType: 'test',
        targetId: $name,
        targetLabel: $name,
        outcome: ActivityEvent::OUTCOME_SUCCESS,
        summary: ['key' => ACTIVITY_RETENTION_KIND, 'args' => []],
        context: [],
        sensitivity: ActivityEvent::SENSITIVITY_RESTRICTED,
        retentionUntil: new DateTimeImmutable($keptUntil, $utc),
        occurredAt: new DateTimeImmutable($occurredAt, $utc),
    );
}

/** @return list<string> the names of these tests' entries that are left */
function activityRetentionEntriesLeft(): array
{
    global $wpdb;

    return array_map('strval', $wpdb->get_col($wpdb->prepare(
        'SELECT target_id FROM ' . (new Migrator())->fullName(ActivityTable::NAME) . ' WHERE kind = %s ORDER BY id ASC',
        ACTIVITY_RETENTION_KIND,
    )));
}

/** The cutoff the sweep hands the store when it runs at this moment. */
function activityRetentionCutoffAt(string $now): DateTimeImmutable
{
    return (new DateTimeImmutable($now, new DateTimeZone('UTC')))->modify('-180 days');
}

afterEach(function () {
    global $wpdb;

    $wpdb->delete((new Migrator())->fullName(ActivityTable::NAME), ['kind' => ACTIVITY_RETENTION_KIND]);
});

it('deletes an entry whose retention date has passed and keeps one whose date has not', function () {
    activityRetentionEntry('expired', '2001-01-01 10:00:00', '2001-06-30 10:00:00');
    activityRetentionEntry('current', '2001-03-01 10:00:00', '2001-08-28 10:00:00');

    $removed = Boot::app()->container()->make(ActivityRetention::class)
        ->pruneOlderThan(activityRetentionCutoffAt('2001-07-01 00:00:00'));

    expect($removed)->toBe(1)
        ->and(activityRetentionEntriesLeft())->toBe(['current']);
});

it('honours an entry written with a longer or a shorter retention than 180 days', function () {
    activityRetentionEntry('kept-a-year', '2001-01-01 10:00:00', '2002-01-01 10:00:00');
    activityRetentionEntry('kept-30-days', '2001-06-01 10:00:00', '2001-07-01 10:00:00');

    Boot::app()->container()->make(ActivityRetention::class)
        ->pruneOlderThan(activityRetentionCutoffAt('2001-08-01 00:00:00'));

    expect(activityRetentionEntriesLeft())->toBe(['kept-a-year']);
});

it('keeps an entry whose date is still ahead when the cutoff it is given comes out too late', function () {
    $tomorrow = (new DateTimeImmutable('+1 day', new DateTimeZone('UTC')))->format('Y-m-d H:i:s');
    activityRetentionEntry('due-tomorrow', '2001-01-01 10:00:00', $tomorrow);

    Boot::app()->container()->make(ActivityRetention::class)
        ->pruneOlderThan(new DateTimeImmutable('-178 days'));

    expect(activityRetentionEntriesLeft())->toBe(['due-tomorrow']);
});

it('deletes activity in batches until none is left', function () {
    foreach (range(1, 7) as $day) {
        activityRetentionEntry('day-' . $day, sprintf('2001-01-%02d 10:00:00', $day), sprintf('2001-06-%02d 10:00:00', $day));
    }

    $removed = (new ActivityRetention(Boot::app()->container()->make(ActivityService::class), batchSize: 3))
        ->pruneOlderThan(activityRetentionCutoffAt('2001-07-01 00:00:00'));

    expect($removed)->toBe(7)
        ->and(activityRetentionEntriesLeft())->toBe([]);
});

it('removes nothing, and does not fail, where the activity table is missing', function () {
    global $wpdb;

    $prefix = $wpdb->prefix;
    $shown = $wpdb->suppress_errors(true);
    $wpdb->prefix = 'no_such_site_';
    try {
        $removed = Boot::app()->container()->make(ActivityRetention::class)
            ->pruneOlderThan(activityRetentionCutoffAt('2001-07-01 00:00:00'));
    } finally {
        $wpdb->prefix = $prefix;
        $wpdb->suppress_errors($shown);
    }

    expect($removed)->toBe(0);
});

it('deletes expired activity in the daily retention run, and keeps the rest', function () {
    activityRetentionEntry('expired', '2001-01-01 10:00:00', '2001-06-30 10:00:00');
    activityRetentionEntry('current', '2001-01-01 10:00:00', '2099-01-01 10:00:00');

    do_action(RetentionScheduler::HOOK);
    $plan = array_column(Boot::app()->container()->make(RetentionSweep::class)->preview(), 'retentionDays', 'key');

    expect(activityRetentionEntriesLeft())->toBe(['current'])
        ->and($plan)->toHaveKey('activity', 180);
});
