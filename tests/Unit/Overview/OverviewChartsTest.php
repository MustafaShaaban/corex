<?php

/**
 * What the Overview's charts draw for the numbers they are given (spec 133, FR-034, FR-035 and
 * FR-051). No WordPress.
 *
 * @package Corex\Tests\Unit\Overview
 */

declare(strict_types=1);

use Brain\Monkey\Functions;
use Corex\Config\Overview\Drawing\DayAreaChart;
use Corex\Config\Overview\Drawing\DayBars;
use Corex\Config\Overview\Drawing\DayTable;
use Corex\Config\Overview\Drawing\DayWords;
use Corex\Config\Overview\Drawing\ScoreLine;
use Corex\Config\Overview\Facts\DayCounts;
use Corex\Config\Overview\Facts\OverviewPeriod;

beforeEach(function () {
    foreach (['__', '_x', 'esc_html', 'esc_attr', 'esc_html__'] as $same) {
        Functions\when($same)->returnArg();
    }
    // A decimal comma, as many languages write one: it must not reach a style or a path.
    Functions\when('number_format_i18n')->alias(static fn ($number, int $decimals = 0): string => number_format($number, $decimals, ',', '.'));
    Functions\when('wp_date')->alias(static fn (string $format, int $time): string => gmdate($format, $time));
    Functions\when('get_option')->justReturn('H:i');
});

/** @param array<string,int> $counted */
function countsOver(int $period, array $counted, ?string $recordedFrom = null): DayCounts
{
    return DayCounts::of(OverviewPeriod::of($period, new DateTimeImmutable('2026-12-23 12:00'))->dayList(), $counted, $recordedFrom);
}

it('puts the busiest day on a scale of round numbers that holds it', function (int $most, array $scale, string $down) {
    $html = (new DayAreaChart(new DayWords()))->draw(countsOver(7, ['2026-12-20' => $most]), 'In words', 'The peak');

    preg_match_all('/grid-line"[^>]*><span>([^<]+)</', $html, $lines);
    expect($lines[1])->toBe($scale)
        ->and($html)->toContain('style="inset-inline-start:50.00%;inset-block-start:' . $down . '%"><span>The peak<')
        ->and($html)->toContain('role="img" aria-label="In words"');
})->with([
    'one'        => [1, ['0', '1', '2'], '50.00'],
    'fifteen'    => [15, ['0', '10', '20'], '25.00'],
    'on a line'  => [40, ['0', '20', '40'], '0.00'],
    'thousands'  => [1500, ['0', '1.000', '2.000'], '25.00'],
]);

it('keeps the words of a busiest day at an edge inside the chart', function (string $day, string $class) {
    $html = (new DayAreaChart(new DayWords()))->draw(countsOver(30, [$day => 3]), 'In words', 'The peak');

    expect($html)->toContain('class="corex-overview__peak' . $class . '"');
})->with([
    'the first day' => ['2026-11-24', ' is-at-start'],
    'the middle'    => ['2026-12-08', ''],
    'today'         => ['2026-12-23', ' is-at-end'],
]);

it('writes dates that do not run into "Today"', function (int $period, array $dates) {
    $html = (new DayAreaChart(new DayWords()))->draw(countsOver($period, []), 'In words', '');

    preg_match_all('/corex-overview__date[^>]*>([^<]+)</', $html, $found);
    expect($found[1])->toBe($dates)
        ->and($html)->not->toContain('corex-overview__peak');
})->with([
    '7 days'  => [7, ['17 Dec', '18 Dec', '19 Dec', '20 Dec', '21 Dec', '22 Dec', 'Today']],
    '30 days' => [30, ['24 Nov', '1 Dec', '8 Dec', '15 Dec', 'Today']],
    '90 days' => [90, ['25 Sep', '9 Oct', '23 Oct', '6 Nov', '20 Nov', '4 Dec', 'Today']],
]);

it('draws a day with no record as a gap and says it in the table, never as a zero (FR-035)', function () {
    $counts = countsOver(7, ['2026-12-21' => 4, '2026-12-22' => 2], '2026-12-20');
    $bars   = (new DayBars())->draw($counts, 'In words');
    $table  = (new DayTable(new DayWords()))->draw($counts, 'Sign-ins refused');

    preg_match_all('/<td>([^<]+)</', $table, $cells);
    expect(substr_count($bars, 'class="is-unrecorded"'))->toBe(3)
        ->and($bars)->toContain('<span class="is-busiest" style="block-size:100.00%">')
        ->and($bars)->toContain('<span style="block-size:50.00%">')
        ->and($cells[1])->toBe(['Not recorded', 'Not recorded', 'Not recorded', '0', '4', '2', '0'])
        ->and($table)->toContain('<time datetime="2026-12-21">Mon 21 Dec 2026</time>');
});

it('leaves a check that gave no score out of the line, in its place', function () {
    $html = (new ScoreLine())->draw([80, null, 90], 'In words');

    expect($html)->toContain('d="M0.00 66.67L100.00 0.00"')
        ->and((new ScoreLine())->draw([null, null], 'In words'))->toBe('');
});

it('says a moment as a person would (FR-037)', function (string $moment, string $said) {
    $today = new DateTimeImmutable('2026-12-23 12:00', new DateTimeZone('UTC'));

    expect((new DayWords())->moment((new DateTimeImmutable($moment, new DateTimeZone('UTC')))->getTimestamp(), $today))->toBe($said);
})->with([
    'today'        => ['2026-12-23 10:20', 'Today, 10:20'],
    'yesterday'    => ['2026-12-22 23:59', 'Yesterday'],
    'this year'    => ['2026-12-09 08:00', '9 Dec'],
    'another year' => ['2025-12-09 08:00', '9 Dec 2025'],
]);
