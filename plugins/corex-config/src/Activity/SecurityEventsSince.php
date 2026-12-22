<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Activity;

defined('ABSPATH') || exit;

use Corex\Config\Access\AccessHistory;

/**
 * From when the activity log has security events (spec 114, US-SAFE-13, FR-016).
 *
 * Mode changes, refusals and sign-in lockouts reach the activity log from this release on.
 * Earlier ones stay in their own logs and are not copied, so the Security events card says from
 * when it has records instead of implying there were none before.
 */
final class SecurityEventsSince
{
    public const OPTION = 'corex_security_events_since';

    /** Stores the start, unless one is stored already: `add_option` leaves an existing value alone. */
    public function mark(int $at): void
    {
        add_option(self::OPTION, (string) $at, '', true);
    }

    /**
     * From when the log is whole, as a Unix time: the stored start (now, when nothing has been marked
     * yet), or the start of the period entries are kept when that is later. What happened before it
     * may have been deleted, so the card cannot say that nothing did (DECISIONS #793).
     */
    public function since(): int
    {
        $marked = (int) get_option(self::OPTION, (string) time());

        return max($marked, time() - AccessHistory::ACTIVITY_DAYS * DAY_IN_SECONDS);
    }
}
