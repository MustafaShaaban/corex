<?php

/**
 * @package Corex
 */

declare(strict_types=1);

namespace Corex\Theme;

defined('ABSPATH') || exit;

/**
 * The width a theme's token stands for in a media condition (spec 137, FR-004; spec 149, FR-020).
 *
 * A media condition cannot read a custom property, so PHP writes the token into it. Only a whole or decimal number of
 * `px` is taken, written back from the number itself, so nothing a theme wrote reaches the page as CSS. Anything else,
 * a number too large to be finite included, is the default.
 */
final class ThemeWidth
{
    /**
     * @param string $default the width in `px` of a token that is none
     * @param string $least   the narrowest width there is, in `px`
     */
    public function px(mixed $token, string $default, string $least = '0px'): string
    {
        $number = is_string($token) && preg_match('/^\d+(?:\.\d+)?px$/D', $token) === 1 ? (float) $token : INF;

        // Four hundred digits are still digits, and a float makes them INF, which is no width.
        if (! is_finite($number)) {
            $number = (float) $default;
        }

        return rtrim(rtrim(sprintf('%.4F', max($number, (float) $least)), '0'), '.') . 'px';
    }
}
