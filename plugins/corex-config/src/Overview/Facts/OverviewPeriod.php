<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Overview\Facts;

defined('ABSPATH') || exit;

use DateTimeImmutable;

/**
 * The period the Overview counts in: 7, 30 or 90 days of the site's own calendar, today included,
 * and the period of the same length just before it (spec 133, user story 2).
 *
 * It is made from "now" in the site's zone (`current_datetime()`), and every day in it is a calendar
 * day of that zone, moved by days and never by 24 hours: a day is 23 or 25 hours long when the
 * clocks change.
 */
final readonly class OverviewPeriod
{
    public const CHOICES = [7, 30, 90];

    public const DEFAULT_DAYS = 30;

    private const DAY = 'Y-m-d';

    private function __construct(public int $days, public DateTimeImmutable $today, private DateTimeImmutable $now)
    {
    }

    /** @param mixed $asked what the address asks for; anything but one of the three is 30 days */
    public static function of(mixed $asked, DateTimeImmutable $now): self
    {
        $days = is_int($asked) || (is_string($asked) && ctype_digit($asked)) ? (int) $asked : 0;

        return new self(
            in_array($days, self::CHOICES, true) ? $days : self::DEFAULT_DAYS,
            $now->setTime(0, 0),
            $now,
        );
    }

    public function firstDay(): string
    {
        return $this->daysAgo($this->days - 1);
    }

    /** Today. */
    public function lastDay(): string
    {
        return $this->daysAgo(0);
    }

    /** The day the period stops before, for a query that asks for "earlier than". */
    public function dayAfter(): string
    {
        return $this->daysAgo(-1);
    }

    public function earlierFirstDay(): string
    {
        return $this->daysAgo(2 * $this->days - 1);
    }

    public function earlierLastDay(): string
    {
        return $this->daysAgo($this->days);
    }

    /**
     * This moment on the earlier period's last day, as `Y-m-d H:i:s`. Today is not over, so the
     * earlier period is compared up to the same time of its own last day.
     */
    public function earlierNow(): string
    {
        return $this->now->modify('-' . $this->days . ' days')->format('Y-m-d H:i:s');
    }

    /** @return list<string> each day as `Y-m-d`, oldest first */
    public function dayList(): array
    {
        return array_map($this->daysAgo(...), range($this->days - 1, 0));
    }

    private function daysAgo(int $days): string
    {
        return $this->today->modify(sprintf('%+d days', -$days))->format(self::DAY);
    }
}
