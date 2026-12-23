<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\AdminUi;

defined('ABSPATH') || exit;

/**
 * How the CoreX admin looks to each person, kept with their account (spec 133, FR-020). On a network it
 * is one choice for every site: it is about the person, not about a site.
 */
final class AppearanceStore
{
    public const CHOICES = ['dark', 'light', 'system'];

    private const META_KEY = 'corex_admin_appearance';

    /** What the person chose, or null when they have not. */
    public function of(int $userId): ?string
    {
        $chosen = get_user_meta($userId, self::META_KEY, true);

        return in_array($chosen, self::CHOICES, true) ? $chosen : null;
    }

    public function save(int $userId, string $appearance): void
    {
        update_user_meta($userId, self::META_KEY, $appearance);
    }
}
