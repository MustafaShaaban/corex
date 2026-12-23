<?php

/**
 * The Overview's refused sign-ins, on the real attempts table (spec 133, user story 2).
 *
 * The rows these tests write are dated in 2001 and come from networks of their own.
 *
 * @package Corex\Tests\Integration\Overview
 */

declare(strict_types=1);

use Corex\Boot;
use Corex\Config\Overview\Facts\SignInRefusals;
use Corex\Config\Security\LoginProtection\LoginAttemptRecord;
use Corex\Config\Security\LoginProtection\LoginAttemptTable;
use Corex\Config\Security\LoginProtection\WpLoginAttemptStore;
use Corex\Database\Schema\Migrator;

const OVERVIEW_NETWORKS = ['overview-a', 'overview-b', 'overview-c'];

function overviewAttempt(string $utc, string $outcome = LoginAttemptRecord::FAILED, string $network = 'overview-a'): void
{
    $at = new DateTimeImmutable($utc, new DateTimeZone('UTC'));
    Boot::app()->container()->make(WpLoginAttemptStore::class)->record(new LoginAttemptRecord(
        identityHash: hash('sha256', $utc . $network),
        networkHash: hash('sha256', $network),
        outcome: $outcome,
        reasonCode: 'invalid_credentials',
        userId: null,
        occurredAt: $at,
        retentionUntil: $at->modify('+30 days'),
        lockedUntil: $outcome === LoginAttemptRecord::LOCKED ? $at->modify('+15 minutes') : null,
    ));
}

function overviewMidnight(string $day, string $zone): DateTimeImmutable
{
    return new DateTimeImmutable($day . ' 00:00:00', new DateTimeZone($zone));
}

beforeEach(function () {
    $this->refusals = Boot::app()->container()->make(SignInRefusals::class);
});

afterEach(function () {
    global $wpdb;

    foreach (OVERVIEW_NETWORKS as $network) {
        $wpdb->delete((new Migrator())->fullName(LoginAttemptTable::NAME), ['network_hash' => hash('sha256', $network)]);
    }
});

it('counts a refusal near midnight on the day it was at the site', function (string $zone) {
    overviewAttempt('2001-01-31 21:59:59');
    overviewAttempt('2001-01-31 22:30:00');
    overviewAttempt('2001-02-01 21:59:59');
    overviewAttempt('2001-02-01 22:00:00');
    overviewAttempt('2001-02-02 22:00:00');

    expect($this->refusals->countByDay(overviewMidnight('2001-02-01', $zone), overviewMidnight('2001-02-03', $zone)))
        ->toBe(['2001-02-01' => 2, '2001-02-02' => 1]);
})->with(['a named zone' => ['Africa/Cairo'], 'a plain offset' => ['+02:00']]);

it('follows the clock when it changes inside the days', function () {
    // Berlin went from one hour ahead to two on 25 March 2001.
    overviewAttempt('2001-03-24 22:59:59');
    overviewAttempt('2001-03-24 23:00:00');
    overviewAttempt('2001-03-25 21:59:59');
    overviewAttempt('2001-03-25 22:00:00');

    expect($this->refusals->countByDay(overviewMidnight('2001-03-24', 'Europe/Berlin'), overviewMidnight('2001-03-27', 'Europe/Berlin')))
        ->toBe(['2001-03-24' => 1, '2001-03-25' => 2, '2001-03-26' => 1]);
});

it('counts the networks of a day and those locked out, and leaves sign-ins that worked out', function () {
    // Somebody signed in before the limit was on: refusals were not recorded then.
    overviewAttempt('2001-01-20 09:00:00', LoginAttemptRecord::SUCCESS);
    overviewAttempt('2001-02-01 10:00:00');
    overviewAttempt('2001-02-01 10:01:00', LoginAttemptRecord::LOCKED);
    overviewAttempt('2001-02-01 11:00:00', LoginAttemptRecord::LOCKED);
    overviewAttempt('2001-02-01 12:00:00', network: 'overview-b');
    overviewAttempt('2001-02-01 13:00:00', LoginAttemptRecord::SUCCESS, 'overview-c');
    $day = overviewMidnight('2001-02-01', 'UTC');

    expect($this->refusals->networksOn($day))->toBe(['networks' => 2, 'locked' => 1])
        ->and($this->refusals->countByDay($day, $day->modify('+1 day')))->toBe(['2001-02-01' => 4])
        ->and($this->refusals->firstRecord()?->format('Y-m-d H:i e'))->toBe('2001-02-01 10:00 UTC');
});
