<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Overview\Facts;

defined('ABSPATH') || exit;

use Corex\Access\CorexAbility;
use Corex\Container\ContainerInterface;
use Corex\Email\Log\DeliveryFigures;
use Corex\Multisite\PluginActivationInspector;
use DateTimeImmutable;

/**
 * How the site's email went (spec 133, user story 2). Counts alone, never an address.
 *
 * The email add-on is optional (Principle IX): with it off there is nothing to count, which is its
 * own answer and not a zero. A count that fails is not caught here: it is no zero either.
 */
final class EmailFacts
{
    public const EMAIL_PLUGIN = 'corex-email/corex-email.php';

    /** The email add-on is off. */
    public const OFF = 'off';

    /** The add-on is on, and this person may not open its screen. */
    public const HIDDEN = 'hidden';

    public const READY = 'ready';

    public const WEEK = 7;

    public function __construct(
        private readonly PluginActivationInspector $plugins,
        private readonly ContainerInterface $container,
    ) {
    }

    public function state(): string
    {
        if (! $this->plugins->isActive(self::EMAIL_PLUGIN) || ! class_exists(DeliveryFigures::class)) {
            return self::OFF;
        }

        return current_user_can(CorexAbility::MANAGE_EMAIL) ? self::READY : self::HIDDEN;
    }

    /**
     * @return array{state:'off'|'hidden'}|array{
     *   state: 'ready',
     *   sent: int,
     *   failed: int,
     *   captured: int,
     *   waiting: int
     * } `captured` are emails the site kept instead of sending; `waiting` is the queue now, whatever
     *   the period
     */
    public function gather(OverviewPeriod $period): array
    {
        $state = $this->state();
        if ($state !== self::READY) {
            return ['state' => $state];
        }

        return ['state' => $state]
            + $this->figures()->between($period->firstDay(), $period->dayAfter())
            + ['waiting' => $this->figures()->waiting()];
    }

    /** @return array{failed:int,addresses:int|null,unlisted:int} the failures of the last seven days, today included */
    public function week(DateTimeImmutable $now): array
    {
        return $this->failures(OverviewPeriod::of(self::WEEK, $now));
    }

    /**
     * `addresses` is null when how many different ones there were cannot be counted, and `unlisted`
     * of the failed are not on the email log screen.
     *
     * @return array{failed:int,addresses:int|null,unlisted:int}
     */
    public function failures(OverviewPeriod $period): array
    {
        return $this->figures()->failures($period->firstDay(), $period->dayAfter());
    }

    private function figures(): DeliveryFigures
    {
        return $this->container->make(DeliveryFigures::class);
    }
}
