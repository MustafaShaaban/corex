<?php

/**
 * @package Corex
 */

declare(strict_types=1);

namespace Corex\Admin\Frame;

defined('ABSPATH') || exit;

/**
 * What the frame around a CoreX screen says about the site (spec 133, FR-013 and FR-014). The
 * foundation draws the frame and knows none of this: corex-config, which does, binds its answer over
 * {@see NoFrameSignals}.
 *
 * An answer that cannot be read is the empty one. The frame is on every screen, so nothing here may
 * stop a screen from opening.
 */
interface FrameSignals
{
    /** How many unread things wait on the screen at this address, for the person looking. */
    public function unreadOn(string $slug): int;

    /** The site's mode, or null when it is in Production. */
    public function mode(): ?ModeBadge;

    /** The notification bell as trusted HTML, or an empty string without one. */
    public function bell(): string;
}
