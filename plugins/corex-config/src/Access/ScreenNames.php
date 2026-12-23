<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Access;

use Corex\Admin\Frame\ScreenList;

defined('ABSPATH') || exit;

/**
 * The name a person reads for a CoreX screen, from either of the keys a refusal is recorded
 * under: the section key a screen opens with (`settings`) or its page slug
 * (`corex-settings-config`). The access audit tab, the activity log and the Performance
 * screen's security card name a refused screen with it (spec 114), so all three say the same word for it.
 */
final class ScreenNames
{
    /** The screen's name, or the key itself for a screen CoreX does not know. */
    public static function of(string $section): string
    {
        return ScreenList::titleOf(match ($section) {
            // What the Data screen was recorded as before spec 069 gave it its address.
            'data', 'corex-data' => 'data-models',
            default              => $section,
        });
    }
}
