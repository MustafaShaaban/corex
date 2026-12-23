<?php

/**
 * @package Corex
 */

declare(strict_types=1);

namespace Corex\Admin\Frame;

defined('ABSPATH') || exit;

/**
 * The CoreX screens this person may open, read from the menu WordPress built for them.
 *
 * WordPress has already removed what they may not open, so the rail cannot show a screen it would
 * refuse.
 */
final class OpenScreens
{
    private const PARENT = 'corex-settings';

    /**
     * Each open screen's address and the label its menu entry was registered with, or null when
     * there is no admin menu to read (a unit test, or a page drawn outside wp-admin). A person who
     * may open none of them gets none, not null.
     *
     * @return array<string,string>|null
     */
    public function all(): ?array
    {
        $menu    = $GLOBALS['menu'] ?? null;
        $submenu = $GLOBALS['submenu'] ?? null;

        // WordPress moves the CoreX submenu under the first screen a person may open when they may
        // not open the Overview, and notes where it went (spec 117, FR-006).
        $parent = (string) ($GLOBALS['_wp_real_parent_file'][self::PARENT] ?? self::PARENT);

        if (is_array($submenu) && is_array($submenu[$parent] ?? null)) {
            $screens = [];
            foreach ($submenu[$parent] as $entry) {
                $screens[(string) ($entry[2] ?? '')] = wp_strip_all_tags((string) ($entry[0] ?? ''));
            }

            return $screens;
        }

        // A person who may open one screen has no submenu: WordPress removes a list of one and
        // leaves the menu entry leading to it, under the menu's own name.
        foreach (is_array($menu) ? $menu : [] as $entry) {
            if (($entry[2] ?? '') === $parent) {
                return [$parent => wp_strip_all_tags((string) ($GLOBALS['title'] ?? ''))];
            }
        }

        return is_array($menu) ? [] : null;
    }

    /**
     * Where a screen of the menu opens. What is placed in it without a page of its own, such as the
     * list of a post type (`edit.php?post_type=...`), is an address already.
     */
    public function url(string $slug): string
    {
        if (preg_match('#^https?://#i', $slug) === 1) {
            return $slug;
        }

        $isAddress = str_contains($slug, '.php') && get_plugin_page_hook($slug, self::PARENT) === null;

        return admin_url($isAddress ? $slug : 'admin.php?page=' . $slug);
    }

    /**
     * The address of the screen being drawn: the one in the browser when it is among the given
     * ones, and otherwise the one the screen's own key belongs to.
     *
     * @param list<string> $slugs
     */
    public function current(string $section, array $slugs): string
    {
        $address = (string) ($GLOBALS['plugin_page'] ?? '');

        return in_array($address, $slugs, true)
            ? $address
            : (string) array_search($section, ScreenList::sections(), true);
    }
}
