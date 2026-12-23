<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\AdminUi;

defined('ABSPATH') || exit;

/**
 * The word WordPress's own menu shows for CoreX (spec 133, FR-012).
 *
 * The registered menu title stays as it is: WordPress makes every CoreX screen's hook name from it, and
 * client sites hang assets on those names. This runs when WordPress is about to draw the menu, after
 * the names are made and access is decided, and changes the visible word alone.
 */
final class WordPressMenuWord
{
    private const LABEL = 0;
    private const ELEMENT_ID = 5;
    private const COREX = 'toplevel_page_corex-settings';

    public function register(): void
    {
        add_filter('add_menu_classes', [$this, 'rename']);
    }

    /**
     * @param array<int|string,array<int,string>> $menu
     *
     * @return array<int|string,array<int,string>>
     */
    public function rename(array $menu): array
    {
        foreach ($menu as $position => $entry) {
            if (($entry[self::ELEMENT_ID] ?? '') === self::COREX) {
                $menu[$position][self::LABEL] = __('CoreX', 'corex');
            }
        }

        return $menu;
    }
}
