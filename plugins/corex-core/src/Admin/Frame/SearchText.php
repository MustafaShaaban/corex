<?php

/**
 * @package Corex
 */

declare(strict_types=1);

namespace Corex\Admin\Frame;

defined('ABSPATH') || exit;

/** The two rules every part of the top bar's search shares (spec 133, FR-021), an add-on's part included. */
final class SearchText
{
    /** Whether each word that was typed is somewhere in the name, in any case. */
    public static function matches(string $name, string $query): bool
    {
        $words = preg_split('/\s+/u', trim($query), -1, PREG_SPLIT_NO_EMPTY) ?: [];
        foreach ($words as $word) {
            if (mb_stripos($name, $word) === false) {
                return false;
            }
        }

        return $words !== [];
    }

    /** What is found, after the screen it is on, as WordPress names a menu's pages in the same list. */
    public static function under(string $screen, string $name): string
    {
        /* translators: 1: the name of a CoreX screen, such as Inbox. 2: what was found on it. */
        return sprintf(__('%1$s > %2$s', 'corex'), $screen, $name);
    }
}
