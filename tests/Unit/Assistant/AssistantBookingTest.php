<?php

/**
 * The CoreX Assistant's booking hours (spec 129, "pick a time"): which moments a visitor may ask for,
 * and how a saved value is read back.
 *
 * @package Corex\Tests\Unit\Assistant
 */

declare(strict_types=1);

use Corex\Assistant\Booking\BookingHours;

/** A Monday, 2026-11-09 06:00 in Cairo (UTC+2): 04:00 UTC. */
const ASSISTANT_MONDAY_6AM_CAIRO = 1_794_196_800;

function assistantHours(array $saved): BookingHours
{
    return BookingHours::fromArray(['enabled' => true, 'timezone' => 'Africa/Cairo'] + $saved, 'UTC');
}

it('offers nothing until the owner turns the booking on', function () {
    expect(BookingHours::fromArray([], 'Africa/Cairo')->slots(ASSISTANT_MONDAY_6AM_CAIRO))->toBe([])
        ->and(BookingHours::fromArray([], 'Africa/Cairo')->timezone)->toBe('Africa/Cairo');
});

it('offers each working day’s slots in the business’s zone, after the notice, for the days shown', function () {
    $hours = assistantHours(['days' => [1, 2], 'start' => '09:00', 'end' => '11:00', 'slot' => 60, 'notice' => 240, 'horizon' => 3]);

    $slots = array_map(
        static fn (int $at): string => (new DateTimeImmutable('@' . $at))->setTimezone(new DateTimeZone('Africa/Cairo'))->format('D H:i'),
        $hours->slots(ASSISTANT_MONDAY_6AM_CAIRO),
    );

    // Monday 09:00 is three hours away, inside the four hours' notice; 10:00 is the first.
    expect($slots)->toBe(['Mon 10:00', 'Tue 09:00', 'Tue 10:00']);
});

it('closes the next day when closing time is at or before opening time', function () {
    $hours = assistantHours(['days' => [1], 'start' => '22:00', 'end' => '01:00', 'slot' => 60, 'notice' => 0, 'horizon' => 1]);

    $slots = array_map(
        static fn (int $at): string => (new DateTimeImmutable('@' . $at))->setTimezone(new DateTimeZone('Africa/Cairo'))->format('D H:i'),
        $hours->slots(ASSISTANT_MONDAY_6AM_CAIRO),
    );

    expect($slots)->toBe(['Mon 22:00', 'Mon 23:00', 'Tue 00:00'])
        ->and($hours->hoursIn('Asia/Riyadh', ASSISTANT_MONDAY_6AM_CAIRO))->toBe('23:00 – 02:00');
});

it('keeps only what it can use from a saved value, and reads its own output the same', function () {
    $hours = BookingHours::fromArray([
        'enabled' => 1,
        'timezone' => 'Mars/Olympus',
        'days' => ['3', 3, 9, 'x', 0],
        'start' => '25:00',
        'end' => '18:30',
        'slot' => 7,
        'notice' => 99999,
        'horizon' => 0,
    ], 'Asia/Dubai');

    expect($hours->toArray())->toBe([
        'enabled' => true,
        'timezone' => 'Asia/Dubai',
        'days' => [0, 3],
        'start' => '09:00',
        'end' => '18:30',
        'slot' => 30,
        'notice' => BookingHours::MAX_NOTICE,
        'horizon' => 1,
    ])
        ->and(BookingHours::fromArray($hours->toArray(), 'UTC')->toArray())->toBe($hours->toArray());
});

/** @param list<int> $slots @return list<string> */
function assistantOnWallClock(array $slots, string $zone): array
{
    return array_map(static fn (int $at): string => (new DateTimeImmutable('@' . $at))->setTimezone(new DateTimeZone($zone))->format('D H:i'), $slots);
}

it('keeps the hours on the business’s wall clock across a clock change', function () {
    // Europe/London leaves summer time on Sunday 25 October 2026.
    $hours = BookingHours::fromArray(['enabled' => true, 'timezone' => 'Europe/London', 'start' => '09:00', 'end' => '10:00', 'slot' => 60, 'notice' => 0, 'horizon' => 2]);
    $saturday = (new DateTimeImmutable('2026-10-24 06:00', new DateTimeZone('Europe/London')))->getTimestamp();

    expect(assistantOnWallClock($hours->slots($saturday), 'Europe/London'))->toBe(['Sat 09:00', 'Sun 09:00']);
});

it('offers at most a screen of times', function () {
    $hours = assistantHours(['start' => '00:00', 'end' => '00:00', 'slot' => 15, 'notice' => 0, 'horizon' => 30]);

    expect($hours->slots(ASSISTANT_MONDAY_6AM_CAIRO))->toHaveCount(BookingHours::MAX_SLOTS);
});

it('takes a site time zone written as an offset, as WordPress gives one set to UTC+2', function () {
    $hours = BookingHours::fromArray(['enabled' => true, 'days' => [1], 'start' => '09:00', 'end' => '10:00', 'slot' => 60, 'notice' => 0, 'horizon' => 1], '+02:00');

    expect($hours->timezone)->toBe('+02:00')
        ->and(assistantOnWallClock($hours->slots(ASSISTANT_MONDAY_6AM_CAIRO), 'Africa/Cairo'))->toBe(['Mon 09:00'])
        ->and(BookingHours::knownZone('+14:00'))->toBeTrue()
        ->and(BookingHours::knownZone('+15:00'))->toBeFalse();
});

it('writes a requested time for the team in the visitor’s zone, then the business’s, each by its city', function (string $business, string $visitor, string $line) {
    $hours = BookingHours::fromArray(['timezone' => $business]);
    $clock = static fn (int $at, string $zone): string => (new DateTimeImmutable('@' . $at))->setTimezone(new DateTimeZone($zone))->format('D g:i a');

    expect($hours->describe(ASSISTANT_MONDAY_6AM_CAIRO, $visitor, $clock))->toBe($line);
})->with([
    'from Riyadh' => ['Africa/Cairo', 'Asia/Riyadh', 'Mon 7:00 am Riyadh = Mon 6:00 am Cairo'],
    'a city with a space' => ['Africa/Cairo', 'America/Argentina/Buenos_Aires', 'Mon 1:00 am Buenos Aires = Mon 6:00 am Cairo'],
    'a business set by offset' => ['+02:00', 'UTC', 'Mon 4:00 am UTC = Mon 6:00 am UTC+02:00'],
    'the same zone' => ['Africa/Cairo', 'Africa/Cairo', 'Mon 6:00 am Cairo'],
    'a zone nobody knows' => ['Africa/Cairo', 'Mars/Olympus', 'Mon 6:00 am Cairo'],
    'the visitor in the business’s zone, by its older name' => ['Asia/Kolkata', 'Asia/Calcutta', 'Mon 9:30 am Kolkata'],
    'the business’s zone saved by its older name' => ['Asia/Calcutta', 'Asia/Kolkata', 'Mon 9:30 am Kolkata'],
    'two places on one clock' => ['Asia/Riyadh', 'Asia/Kuwait', 'Mon 7:00 am Kuwait = Mon 7:00 am Riyadh'],
    'a name that is an offset, its sign reversed' => ['Africa/Cairo', 'Etc/GMT+2', 'Mon 6:00 am Cairo'],
]);

it('reads a zone with no offset from UTC as UTC, as a new WordPress site gives it', function (string $siteZone) {
    expect(BookingHours::fromArray([], $siteZone)->timezone)->toBe('UTC')
        ->and(BookingHours::fromArray(['timezone' => $siteZone])->timezone)->toBe('UTC');
})->with(['+00:00', '-00:00']);

it('keeps a site’s zone, by its current name, and lists it for the owner once', function (string $saved, string $kept, int $added) {
    $hours = BookingHours::fromArray(['timezone' => $saved]);

    expect($hours->timezone)->toBe($kept)
        ->and(array_count_values($hours->zoneChoices())[$kept])->toBe(1)
        ->and(count($hours->zoneChoices()) - count(DateTimeZone::listIdentifiers()))->toBe($added);
})->with([
    'an older name' => ['Asia/Calcutta', 'Asia/Kolkata', 0],
    'an offset goes first' => ['+02:00', '+02:00', 1],
    'a listed place' => ['Africa/Cairo', 'Africa/Cairo', 0],
]);

it('reads every older name a browser reports as a zone this server knows', function (string $older) {
    expect(BookingHours::knownZone(BookingHours::named($older)))->toBeTrue();
})->with([
    'Africa/Asmera', 'America/Buenos_Aires', 'America/Catamarca', 'America/Coral_Harbour', 'America/Cordoba',
    'America/Godthab', 'America/Indianapolis', 'America/Jujuy', 'America/Louisville', 'America/Mendoza',
    'Asia/Calcutta', 'Asia/Katmandu', 'Asia/Rangoon', 'Asia/Saigon', 'Atlantic/Faeroe', 'Europe/Kiev',
    'Pacific/Enderbury', 'Pacific/Ponape', 'Pacific/Truk',
]);
