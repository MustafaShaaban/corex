<?php

/**
 * @package Corex
 */

declare(strict_types=1);

namespace Corex\Theme;

defined('ABSPATH') || exit;

/**
 * The width a navigation breakpoint token stands for (spec 137, FR-004; DECISIONS #692).
 *
 * The token is `settings.custom.nav.breakpoint` in the active theme's merged `theme.json`: the one
 * width at which a CoreX header changes between its desktop and its phone form. It becomes part of
 * a media condition, so `ThemeWidth` reads it, and what it does not take is the CoreX theme's own
 * width. A width below WordPress's own collapse point is read as that point: WordPress folds its
 * Navigation block below it, and a narrower switch is not supported.
 */
final class NavigationBreakpoint
{
    /** The CoreX theme's token, and the width `corex-navigation-collapse.css` is written with. */
    public const DEFAULT = '782px';

    /** Where WordPress folds the Navigation block (`wp-includes/blocks/navigation/style.css`). */
    public const FLOOR = '600px';

    public function __construct(private readonly ThemeWidth $width)
    {
    }

    /**
     * The width of the first token that is one: a block with a breakpoint of its own gives its token first,
     * then the menu's (spec 136, FR-034a).
     */
    public function width(mixed ...$tokens): string
    {
        return $this->width->firstPx($tokens, self::DEFAULT, self::FLOOR);
    }
}
