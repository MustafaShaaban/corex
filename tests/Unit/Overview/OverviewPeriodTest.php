<?php

/**
 * The period the Overview counts in (spec 133, user story 2, FR-050): 7, 30 or 90 days of the site's own
 * calendar, today included, and the period of the same length before it.
 *
 * @package Corex\Tests\Unit\Overview
 */

declare(strict_types=1);

use Corex\Config\Overview\Facts\DayCounts;
use Corex\Config\Overview\Facts\OverviewPeriod;
use Corex\Config\Overview\Facts\SubmissionChange;

function overviewPeriod(mixed $days = 30, string $now = '2026-12-22 15:30:00', string $zone = 'UTC'): OverviewPeriod
{
    return OverviewPeriod::of($days, new DateTimeImmutable($now, new DateTimeZone($zone)));
}

it('is 7, 30 or 90 days, and 30 for anything else', function (mixed $asked, int $days) {
    expect(overviewPeriod($asked)->days)->toBe($days)
        ->and(overviewPeriod($asked)->dayList())->toHaveCount($days);
})->with([[7, 7], ['7', 7], [30, 30], ['90', 90], [null, 30], ['', 30], [31, 30], ['7 days', 30], [[7], 30], [-7, 30]]);

it('ends today and starts so that today is one of its days', function () {
    $period = overviewPeriod(7);

    expect($period->lastDay())->toBe('2026-12-22')
        ->and($period->firstDay())->toBe('2026-12-16')
        ->and($period->dayAfter())->toBe('2026-12-23')
        ->and($period->earlierFirstDay())->toBe('2026-12-09')
        ->and($period->earlierLastDay())->toBe('2026-12-15');
});

it('counts days in the zone of the site', function () {
    // 23:30 in UTC is already the next day in Riyadh.
    $now = (new DateTimeImmutable('2026-12-22 23:30:00', new DateTimeZone('UTC')))->setTimezone(new DateTimeZone('Asia/Riyadh'));

    expect(OverviewPeriod::of(7, $now)->lastDay())->toBe('2026-12-23');
});

it('holds each day once across a change of the clocks', function () {
    $days = overviewPeriod(7, '2026-10-27 00:30:00', 'Europe/Berlin')->dayList();

    expect($days)->toBe(['2026-10-21', '2026-10-22', '2026-10-23', '2026-10-24', '2026-10-25', '2026-10-26', '2026-10-27']);
});

it('names every day, zeros included, with the total and the busiest day', function () {
    $counts = DayCounts::of(['2026-12-01', '2026-12-02', '2026-12-03'], ['2026-12-02' => 4, '2025-01-01' => 9]);

    expect($counts->days)->toBe(['2026-12-01' => 0, '2026-12-02' => 4, '2026-12-03' => 0])
        ->and($counts->total)->toBe(4)
        ->and($counts->busiestDay)->toBe('2026-12-02')
        ->and($counts->busiestCount)->toBe(4);
});

it('has no busiest day when nothing was counted, and takes the later of two equal ones', function () {
    expect(DayCounts::of(['2026-12-01'], [])->busiestDay)->toBeNull()
        ->and(DayCounts::of(['2026-12-01', '2026-12-02'], ['2026-12-01' => 2, '2026-12-02' => 2])->busiestDay)->toBe('2026-12-02');
});

it('leaves a day nobody recorded unknown, never zero', function () {
    $counts = DayCounts::of(['2026-12-01', '2026-12-02', '2026-12-03'], ['2026-12-01' => 7, '2026-12-03' => 1], '2026-12-02');

    expect($counts->days)->toBe(['2026-12-01' => null, '2026-12-02' => 0, '2026-12-03' => 1])
        ->and($counts->total)->toBe(1);
});

/** @param array<string,mixed> $kept */
function submissionChange(int $now, int $before, array $kept = [], int $days = 30): ?int
{
    return (new SubmissionChange())->percent(overviewPeriod($days), $now, $before, $kept + [
        'first' => '2026-01-01', 'trashed' => 0, 'deleted' => 0, 'retentionDays' => 0,
    ]);
}

it('gives the change in percent when both periods are recorded whole', function () {
    expect(submissionChange(223, 189))->toBe(18)
        ->and(submissionChange(5, 10))->toBe(-50)
        ->and(submissionChange(10, 10))->toBe(0)
        ->and(submissionChange(20, 10, ['retentionDays' => 60]))->toBe(100);
});

it('gives no change when either period could be missing submissions', function (array $kept) {
    expect(submissionChange(20, 10, $kept))->toBeNull();
})->with([
    'one of them is in the trash' => [['trashed' => 1]],
    'one was deleted since' => [['deleted' => 1]],
    'retention takes them inside the two periods' => [['retentionDays' => 59]],
    // The earlier period of 30 days begins on 24 October.
    'the first one arrived on the earlier period\'s first day' => [['first' => '2026-10-24']],
    'no first one is known' => [['first' => null]],
]);

it('gives no change against a period that had none', function () {
    expect(submissionChange(20, 0))->toBeNull();
});
