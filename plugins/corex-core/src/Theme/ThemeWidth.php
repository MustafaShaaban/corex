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
 * a number too large to be finite included, is the default. Space around a token counts for nothing, as in a browser,
 * where a script reads it (spec 136, FR-034a).
 */
final class ThemeWidth
{
    /**
     * @param string $default the width in `px` of a token that is none
     * @param string $least   the narrowest width there is, in `px`
     */
    public function px(mixed $token, string $default, string $least = '0px'): string
    {
        return $this->firstPx([$token], $default, $least);
    }

    /**
     * The width of the first token that is one.
     *
     * @param array<mixed> $tokens
     * @param string       $default the width in `px` where none is
     * @param string       $least   the narrowest width there is, in `px`
     */
    public function firstPx(array $tokens, string $default, string $least = '0px'): string
    {
        $number = (float) $default;
        foreach ($tokens as $token) {
            if (is_string($token) && preg_match('/^(\d+(?:\.\d+)?)px$/D', trim($token, " \t\n\r\f"), $match) === 1
                // Four hundred digits are still digits, and a float makes them INF, which is no width.
                && is_finite((float) $match[1])) {
                $number = (float) $match[1];
                break;
            }
        }

        return rtrim(rtrim(sprintf('%.4F', max($number, (float) $least)), '0'), '.') . 'px';
    }
}
