<?php

/**
 * An Overview reading with answers written in the test (spec 133, slice 4).
 *
 * @package Corex\Tests\Support
 */

declare(strict_types=1);

namespace Corex\Tests\Support;

use Corex\Config\Overview\Facts\DayCounts;
use Corex\Config\Overview\Facts\EmailFacts;
use Corex\Config\Overview\Facts\OverviewPeriod;
use Corex\Config\Overview\Facts\OverviewReading;
use Corex\Config\Overview\Facts\PerformanceFacts;
use Corex\Config\Overview\Facts\SignInFacts;
use Corex\Config\Security\LoginProtection\LoginProtectionSummary;
use DateTimeImmutable;
use DateTimeZone;
use RuntimeException;

final class OverviewReadings
{
    /**
     * A week to 14 March 2026 in which nothing happened, with the answers given in place of its own.
     *
     * @param array<string,mixed> $answers by the name of the reading's method
     */
    public static function week(array $answers = [], string $form = ''): OverviewReading
    {
        $quiet = [
            'tiles'          => ['health' => null, 'environment' => null, 'login' => LoginProtectionSummary::unreadable(), 'addons' => null],
            'submissions'    => ['state' => 'ready', 'form' => $form, 'days' => self::days(), 'change' => null, 'removed' => false, 'forms' => [], 'choices' => []],
            'inbox'          => ['open' => 0, 'yours' => 0, 'unread' => 0],
            'email'          => ['state' => EmailFacts::READY, 'sent' => 0, 'failed' => 0, 'captured' => 0, 'waiting' => 0],
            'failedEmails'   => ['failed' => 0, 'addresses' => 0, 'unlisted' => 0],
            'failedThisWeek' => ['failed' => 0, 'addresses' => 0, 'unlisted' => 0],
            'signIns'        => ['state' => SignInFacts::NEVER],
            'performance'    => ['state' => PerformanceFacts::NONE],
            'needs'          => ['items' => [], 'unchecked' => []],
        ];

        return new OverviewReading(
            self::period(),
            $form,
            array_map(static fn (mixed $answer): callable => static fn (): mixed => $answer, [...$quiet, ...$answers]),
        );
    }

    /** The same week with one source that cannot be read. */
    public static function failing(string $source): OverviewReading
    {
        $week    = self::week();
        $sources = [];
        foreach (['tiles', 'submissions', 'inbox', 'email', 'failedEmails', 'failedThisWeek', 'signIns', 'performance', 'needs'] as $name) {
            $sources[$name] = $name === $source
                ? static fn (): never => throw new RuntimeException('The source could not be read.')
                : $week->{$name}(...);
        }

        return new OverviewReading(self::period(), '', $sources);
    }

    /** @param array<string,int> $counted by day, `2026-03-12` */
    public static function days(array $counted = [], ?string $recordedFrom = null): DayCounts
    {
        return DayCounts::of(self::period()->dayList(), $counted, $recordedFrom);
    }

    private static function period(): OverviewPeriod
    {
        return OverviewPeriod::of(7, new DateTimeImmutable('2026-03-14 15:00:00', new DateTimeZone('UTC')));
    }
}
