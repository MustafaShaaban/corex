<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Overview\Facts;

defined('ABSPATH') || exit;

use Corex\Access\CorexAbility;
use Corex\Config\Security\LoginProtection\LoginProtectionSettingsStore;
use DateTimeImmutable;

/**
 * The sign-ins refused in a period (spec 133, user story 2).
 *
 * Records are kept for the days the login settings give, and none exist from before the limit was
 * first on. A day before either is null and never a zero, and `recordedDays` says how many days of
 * the period are left. When the limit was switched on is not recorded, so the oldest record kept
 * stands for it: a quiet start counts as not recorded, which claims less than is so and never more.
 *
 * An attempt made while its network is already locked out is refused without a record, so the counts
 * are of refusals recorded.
 */
final class SignInFacts
{
    /** Failed sign-ins are not limited, so none is recorded. */
    public const OFF = 'off';

    /** This person may not open the login protection. */
    public const HIDDEN = 'hidden';

    /** The limit is on and nothing has been recorded yet. */
    public const NEVER = 'never';

    public const READY = 'ready';

    public function __construct(
        private readonly LoginProtectionSettingsStore $settings,
        private readonly SignInRefusals $refusals,
    ) {
    }

    /**
     * @return array{state:'off'|'hidden'|'never'}|array{
     *   state: 'ready',
     *   days: DayCounts,
     *   recordedDays: int,
     *   retainDays: int,
     *   busiest: array{networks:int,locked:int}|null
     * } `busiest` is about `days->busiestDay`, and null when no day has any
     */
    public function gather(OverviewPeriod $period): array
    {
        if (! current_user_can(CorexAbility::MANAGE_OPERATIONS)) {
            return ['state' => self::HIDDEN];
        }

        $settings = $this->settings->current();
        if (! $settings->limitAttempts) {
            return ['state' => self::OFF];
        }

        $first = $this->refusals->firstRecord();
        if ($first === null) {
            return ['state' => self::NEVER];
        }

        $zone    = $period->today->getTimezone();
        $counted = $this->refusals->countByDay(
            new DateTimeImmutable($period->firstDay(), $zone),
            new DateTimeImmutable($period->dayAfter(), $zone),
        );
        $days = DayCounts::of($period->dayList(), $counted, max(
            $first->setTimezone($zone)->format('Y-m-d'),
            // The sweep deletes to the hour, so the day it has reached is no longer whole.
            $period->today->modify('-' . ($settings->retainDays - 1) . ' days')->format('Y-m-d'),
        ));

        return [
            'state'        => self::READY,
            'days'         => $days,
            'recordedDays' => count(array_filter($days->days, 'is_int')),
            'retainDays'   => $settings->retainDays,
            'busiest'      => $days->busiestDay === null
                ? null
                : $this->refusals->networksOn(new DateTimeImmutable($days->busiestDay, $zone)),
        ];
    }
}
