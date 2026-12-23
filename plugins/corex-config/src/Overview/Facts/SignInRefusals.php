<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Overview\Facts;

defined('ABSPATH') || exit;

use DateTimeImmutable;

/**
 * The sign-ins the site refused, as counts. A day is the site's own: the zone of the moments given.
 */
interface SignInRefusals
{
    /**
     * @param DateTimeImmutable $from   in the count
     * @param DateTimeImmutable $before not in it
     *
     * @return array<string,int> `Y-m-d` to its count, a day with none left out
     */
    public function countByDay(DateTimeImmutable $from, DateTimeImmutable $before): array;

    /** @return array{networks:int,locked:int} how many networks a day's came from, and how many of those were locked out that day */
    public function networksOn(DateTimeImmutable $day): array;

    /** When the oldest record of any sign-in is from; null when there is none. */
    public function firstRecord(): ?DateTimeImmutable;
}
