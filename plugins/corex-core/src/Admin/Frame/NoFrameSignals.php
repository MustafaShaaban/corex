<?php

/**
 * @package Corex
 */

declare(strict_types=1);

namespace Corex\Admin\Frame;

defined('ABSPATH') || exit;

/**
 * A frame with nothing to say: a CoreX install without the config plugin.
 */
final class NoFrameSignals implements FrameSignals
{
    public function unreadOn(string $slug): int
    {
        return 0;
    }

    public function mode(): ?ModeBadge
    {
        return null;
    }

    public function bell(): string
    {
        return '';
    }
}
