<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Overview\Drawing;

defined('ABSPATH') || exit;

use DateTimeImmutable;
use DateTimeZone;

/**
 * How the Overview writes a day and a recent moment (spec 133): short beside a chart, whole in a
 * sentence or a table. The order of day and month is a translator's to change.
 */
final class DayWords
{
    /** @param string $day `Y-m-d`, a day of the site */
    public function short(string $day): string
    {
        return $this->write($day, _x('j M', 'a day on a chart, as a PHP date format: 9 Dec', 'corex'));
    }

    public function withWeekday(string $day): string
    {
        return $this->write($day, _x('D j M', 'a day over a chart, as a PHP date format: Wed 9 Dec', 'corex'));
    }

    public function inSentence(string $day): string
    {
        return $this->write($day, _x('j F', 'a day inside a sentence, as a PHP date format: 9 December', 'corex'));
    }

    public function named(string $day): string
    {
        return $this->write($day, _x('l j F', 'a day with its name inside a sentence, as a PHP date format: Wednesday 9 December', 'corex'));
    }

    public function inTable(string $day): string
    {
        return $this->write($day, _x('D j M Y', 'a day in a table, as a PHP date format: Wed 9 Dec 2026', 'corex'));
    }

    /** A moment as a person would say it: "Today, 10:20", "Yesterday", "20 Dec", with the year when it is another one. */
    public function moment(int $time, DateTimeImmutable $today): string
    {
        $day = (string) wp_date('Y-m-d', $time, $today->getTimezone());
        if ($day === $today->format('Y-m-d')) {
            return sprintf(
                /* translators: %s: a time of day, e.g. 10:20. */
                __('Today, %s', 'corex'),
                (string) wp_date((string) get_option('time_format', 'H:i'), $time, $today->getTimezone()),
            );
        }

        return $this->day($day, $today);
    }

    private function day(string $day, DateTimeImmutable $today): string
    {
        if ($day === $today->modify('-1 day')->format('Y-m-d')) {
            return __('Yesterday', 'corex');
        }

        return substr($day, 0, 4) === $today->format('Y')
            ? $this->short($day)
            : $this->write($day, _x('j M Y', 'a day of another year, as a PHP date format: 9 Dec 2025', 'corex'));
    }

    /** Noon in UTC, written in UTC: the same day in every zone, whatever its clocks do. */
    private function write(string $day, string $format): string
    {
        $utc = new DateTimeZone('UTC');

        return (string) wp_date($format, (new DateTimeImmutable($day . ' 12:00', $utc))->getTimestamp(), $utc);
    }
}
