<?php

/**
 * What needs this person, and the headline that counts it (spec 133, user story 2, FR-036).
 *
 * Contract: the list is in order of urgency; a source that could not be read is named as unchecked,
 * never absent and never good; a source this person may not open is not mentioned.
 *
 * @package Corex\Tests\Unit\Overview
 */

declare(strict_types=1);

use Brain\Monkey\Functions;
use Corex\Config\Operations\OperationsMode;
use Corex\Config\Overview\Facts\NeedsYou;
use Corex\Config\Overview\Facts\OverviewHeadline;

beforeEach(function () {
    Functions\when('__')->returnArg();
    Functions\when('_n')->alias(static fn (string $single, string $plural, int $number): string => $number === 1 ? $single : $plural);
    Functions\when('number_format_i18n')->alias(static fn ($number): string => (string) $number);
});

/** @return array<string,mixed> every source read, with nothing wrong */
function quietFacts(): array
{
    return [
        'health'  => ['issues' => [], 'fatal' => null],
        'waiting' => ['total' => 0, 'unowned' => 0],
        'email'   => ['failed' => 0, 'addresses' => null, 'unlisted' => 0],
        'update'  => ['version' => null],
        'captcha' => ['missing' => []],
        'mailFrom' => ['set' => true],
        'login'   => ['off' => false],
    ];
}

/** @return array<string,mixed> everything wrong at once */
function busyFacts(): array
{
    return [
        'login'   => ['off' => true],
        'mailFrom' => ['set' => false],
        'captcha' => ['missing' => ['secret']],
        'update'  => ['version' => '0.48.0'],
        'email'   => ['failed' => 6, 'addresses' => 1, 'unlisted' => 0],
        'waiting' => ['total' => 2, 'unowned' => 1],
        'health'  => ['issues' => ['The disk is full.'], 'fatal' => null],
    ];
}

it('asks for nothing when every source was read and is well', function () {
    expect((new NeedsYou())->build(quietFacts()))->toBe(['items' => [], 'unchecked' => []]);
});

it('lists what needs the person by urgency, whatever order the facts came in', function () {
    $items = (new NeedsYou())->build(busyFacts())['items'];

    expect(array_column($items, 'key'))->toBe(['health', 'waiting', 'email', 'update', 'captcha', 'mailFrom', 'login'])
        ->and(array_column($items, 'title', 'key'))->toMatchArray([
            'waiting' => '2 submissions have waited more than 2 days',
            'email'   => '6 emails failed this week',
            'update'  => 'A CoreX update is ready',
        ])
        ->and(array_column($items, 'detail', 'key'))->toMatchArray([
            'health'  => 'The disk is full.',
            'waiting' => 'One has no owner.',
            'email'   => 'All were to one address.',
            'captcha' => 'The secret key is missing.',
        ]);

    foreach ($items as $item) {
        expect(array_keys($item))->toBe(['key', 'title', 'detail', 'href', 'link', 'tone'])
            ->and(array_filter($item, static fn (string $text): bool => $text === ''))->toBe([]);
    }
});

it('names a source it could not read, and never counts it as good', function () {
    $built = (new NeedsYou())->build(['email' => null, 'health' => null] + quietFacts());

    expect($built['items'])->toBe([])
        ->and(array_column($built['unchecked'], 'key'))->toBe(['health', 'email'])
        ->and(array_column($built['unchecked'], 'name'))->toBe(['Site health', 'Email delivery']);
});

it('says nothing of a source the person may not open', function () {
    $facts = busyFacts();
    unset($facts['email'], $facts['login']);
    $built = (new NeedsYou())->build($facts);

    expect(array_column($built['items'], 'key'))->toBe(['health', 'waiting', 'update', 'captcha', 'mailFrom'])
        ->and($built['unchecked'])->toBe([]);
});

it('says a recent fatal error with its date, and its source when that was given', function (string $source, string $detail) {
    $built = (new NeedsYou())->build(['health' => ['issues' => [], 'fatal' => ['date' => '20 December', 'source' => $source]]]);

    expect($built['items'][0]['detail'])->toBe($detail)->and($built['items'][0]['tone'])->toBe('danger');
})->with([
    ['', 'Last PHP fatal error: 20 December'],
    ['Shop', 'Last PHP fatal error: 20 December, in Shop'],
]);

it('says which captcha key is missing', function (array $missing, string $detail) {
    expect((new NeedsYou())->build(['captcha' => ['missing' => $missing]])['items'][0]['detail'])->toBe($detail);
})->with([
    [['site_key'], 'The site key is missing.'],
    [['secret'], 'The secret key is missing.'],
    [['site_key', 'secret'], 'The site key and the secret key are missing.'],
]);

it('says how many of the waiting submissions have no owner', function (int $total, int $unowned, string $detail) {
    expect((new NeedsYou())->build(['waiting' => ['total' => $total, 'unowned' => $unowned]])['items'][0]['detail'])->toBe($detail);
})->with([
    [3, 0, 'Each has an owner.'],
    [1, 0, 'It has an owner.'],
    [1, 1, 'It has no owner.'],
    [3, 1, 'One has no owner.'],
    [5, 4, '4 have no owner.'],
    [5, 5, 'None has an owner.'],
]);

it('says where the failed emails went only when that is known', function (int $failed, ?int $addresses, string $detail) {
    expect((new NeedsYou())->build(['email' => ['failed' => $failed, 'addresses' => $addresses, 'unlisted' => 0]])['items'][0]['detail'])->toBe($detail);
})->with([
    [6, 3, 'They were to 3 different addresses.'],
    [6, null, 'The email log says what went wrong.'],
    [1, 1, 'The email log says what went wrong.'],
]);

it('says how many of the failed emails the log it opens does not list', function (int $failed, int $unlisted, string $said) {
    $detail = (new NeedsYou())->build(['email' => ['failed' => $failed, 'addresses' => 1, 'unlisted' => $unlisted]])['items'][0]['detail'];

    expect($detail)->toEndWith($said);
})->with([
    [6, 0, 'All were to one address.'],
    [6, 1, ' 1 of them is not in that log: it was not sent with Email Studio.'],
    [6, 3, ' 3 of them are not in that log: they were not sent with Email Studio.'],
    [6, 6, ' None of them is in that log: they were not sent with Email Studio.'],
    [1, 1, ' It is not in that log: it was not sent with Email Studio.'],
]);

it('says the mode and how many things need the person', function (int $items, string $said) {
    expect((new OverviewHeadline())->say(OperationsMode::PRODUCTION, $items, 0))->toBe('Your site is live. ' . $said);
})->with([
    [0, 'Nothing needs you.'], [1, 'One thing needs you.'], [2, 'Two things need you.'], [4, 'Four things need you.'],
    [9, 'Nine things need you.'], [10, '10 things need you.'],
]);

it('never says that nothing needs the person when something could not be checked', function () {
    $headline = new OverviewHeadline();

    expect($headline->say(OperationsMode::PRODUCTION, 0, 1))->toBe('Your site is live. Could not check everything.')
        ->and($headline->say(OperationsMode::PRODUCTION, 1, 1))->toBe('Your site is live. One thing needs you.');
});

it('has a sentence of its own for each mode', function () {
    $modes = [
        OperationsMode::DEVELOPMENT, OperationsMode::STAGING, OperationsMode::PRODUCTION,
        OperationsMode::MAINTENANCE, OperationsMode::COMING_SOON, OperationsMode::FORMS_PAUSED,
    ];
    $said = array_map(static fn (string $mode): string => (new OverviewHeadline())->say($mode, 0, 0), $modes);

    expect(array_unique($said))->toHaveCount(6);
});
