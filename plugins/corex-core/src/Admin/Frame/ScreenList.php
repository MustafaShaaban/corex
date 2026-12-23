<?php

/**
 * @package Corex
 */

declare(strict_types=1);

namespace Corex\Admin\Frame;

defined('ABSPATH') || exit;

/**
 * Where each CoreX screen stands in the admin's rail: its group, its icon and its order (spec 133,
 * FR-010 and FR-011). One declared list, passed through the filter `corex_admin_screens`.
 *
 * It arranges the screens a person may open and nothing else: it is given their addresses, so an
 * entry for a page that is not among them draws nothing. Whether somebody may open a screen stays
 * with the ability its menu entry was registered with.
 */
final class ScreenList
{
    /** The icon of a page whose entry is missing or not valid. */
    public const NEUTRAL_ICON = 'option-page';

    /** It comes first, alone and with no group, so it is not an entry of the filtered list. */
    private const OVERVIEW = 'corex-settings';

    private const ICONS = [
        'overview', 'submissions', 'forms', 'mail', 'data', 'blog', 'assistant', 'insights',
        'notifications', 'security', 'releases', 'setup', 'addons', 'access', 'settings', 'guides',
        self::NEUTRAL_ICON,
    ];

    /**
     * The addresses CoreX's own screens are registered at, each with the key its screen passes to
     * `AdminPage::open()`.
     *
     * @return array<string,string>
     */
    public static function sections(): array
    {
        return [
            'corex-settings'            => 'overview',
            'corex-submissions'         => 'submissions',
            'corex-forms'               => 'forms',
            'corex-email-studio'        => 'email',
            'corex-data-models'         => 'data-models',
            'corex-blog-pro'            => 'blog-pro',
            'corex-assistant'           => 'assistant',
            'corex-insights'            => 'insights',
            'corex-notifications'       => 'notifications',
            'corex-operations-security' => 'operations-security',
            'corex-releases'            => 'releases',
            'corex-setup'               => 'setup',
            'corex-addons'              => 'addons',
            'corex-access'              => 'access',
            'corex-settings-config'     => 'settings',
            'corex-guides'              => 'guides',
        ];
    }

    /** @return list<string> */
    public function slugs(): array
    {
        return array_keys(self::sections());
    }

    /**
     * The name a CoreX screen shows, or null for a page that is not CoreX's own. The names carry a
     * context, because the menu's word is not always the one the same English has elsewhere.
     *
     * This is the only list of the names (FR-017): the rail, the browser's tab, the headings and
     * the access screens all read it.
     */
    public static function nameOf(string $slug): ?string
    {
        return match ($slug) {
            'corex-settings'            => _x('Overview', 'CoreX menu', 'corex'),
            'corex-submissions'         => _x('Inbox', 'CoreX menu', 'corex'),
            'corex-forms'               => _x('Forms & Flows', 'CoreX menu', 'corex'),
            'corex-email-studio'        => _x('Email', 'CoreX menu', 'corex'),
            'corex-data-models'         => _x('Data', 'CoreX menu', 'corex'),
            'corex-blog-pro'            => _x('Blog', 'CoreX menu', 'corex'),
            'corex-assistant'           => _x('Assistant', 'CoreX menu', 'corex'),
            'corex-insights'            => _x('Performance', 'CoreX menu', 'corex'),
            'corex-notifications'       => _x('Notifications', 'CoreX menu', 'corex'),
            'corex-operations-security' => _x('Security & mode', 'CoreX menu', 'corex'),
            'corex-releases'            => _x('Updates', 'CoreX menu', 'corex'),
            'corex-setup'               => _x('Setup', 'CoreX menu', 'corex'),
            'corex-addons'              => _x('Add-ons', 'CoreX menu', 'corex'),
            'corex-access'              => _x('Access', 'CoreX menu', 'corex'),
            'corex-settings-config'     => _x('Settings', 'CoreX menu', 'corex'),
            'corex-guides'              => _x('Guides', 'CoreX menu', 'corex'),
            default                     => null,
        };
    }

    /** A screen's name, given its address or its section key; the key itself for one CoreX does not know. */
    public static function titleOf(string $screen): string
    {
        $slug = array_search($screen, self::sections(), true);

        return self::nameOf($slug === false ? $screen : $slug) ?? $screen;
    }

    /**
     * The given screens in the rail's groups. A group with no screen is left out.
     *
     * @param list<string> $slugs the pages this person may open, in the order they were registered
     *
     * @return list<array{group:string,label:string,screens:list<array{slug:string,icon:string}>}>
     */
    public function arrange(array $slugs): array
    {
        $entries = $this->entries();
        $placed  = [];
        foreach ($slugs as $slug) {
            $entry = $slug === self::OVERVIEW
                ? ['group' => '', 'icon' => 'overview', 'order' => 0]
                : $this->valid($entries[$slug] ?? null);
            $placed[$entry['group']][] = ['slug' => $slug] + $entry;
        }

        $groups = [];
        foreach ($this->groupLabels() as $group => $label) {
            if (! isset($placed[$group])) {
                continue;
            }

            // PHP's sort is stable, so two pages with one order stay as they were registered.
            usort($placed[$group], static fn (array $a, array $b): int => $a['order'] <=> $b['order']);
            $groups[] = [
                'group'   => $group,
                'label'   => $label,
                'screens' => array_map(
                    static fn (array $screen): array => ['slug' => $screen['slug'], 'icon' => $screen['icon']],
                    $placed[$group],
                ),
            ];
        }

        return $groups;
    }

    /** The name of the group a page is in, or '' for Overview, which is in none. */
    public function groupOf(string $slug): string
    {
        return $slug === self::OVERVIEW
            ? ''
            : $this->groupLabels()[$this->valid($this->entries()[$slug] ?? null)['group']];
    }

    /** @return array<string,string> */
    private function groupLabels(): array
    {
        return [
            ''         => '',
            'work'     => _x('Work', 'CoreX menu', 'corex'),
            'insights' => _x('Insights', 'CoreX menu', 'corex'),
            'site'     => _x('Site', 'CoreX menu', 'corex'),
            'account'  => _x('Account', 'CoreX menu', 'corex'),
            'more'     => _x('More', 'CoreX menu', 'corex'),
        ];
    }

    /** @return array<array-key,mixed> */
    private function entries(): array
    {
        $declared = [
            'corex-submissions'         => ['group' => 'work', 'icon' => 'submissions', 'order' => 10],
            'corex-forms'               => ['group' => 'work', 'icon' => 'forms', 'order' => 20],
            'corex-email-studio'        => ['group' => 'work', 'icon' => 'mail', 'order' => 30],
            'corex-data-models'         => ['group' => 'work', 'icon' => 'data', 'order' => 40],
            'corex-blog-pro'            => ['group' => 'work', 'icon' => 'blog', 'order' => 50],
            'corex-assistant'           => ['group' => 'work', 'icon' => 'assistant', 'order' => 60],
            'corex-insights'            => ['group' => 'insights', 'icon' => 'insights', 'order' => 10],
            'corex-notifications'       => ['group' => 'insights', 'icon' => 'notifications', 'order' => 20],
            'corex-operations-security' => ['group' => 'site', 'icon' => 'security', 'order' => 10],
            'corex-releases'            => ['group' => 'site', 'icon' => 'releases', 'order' => 20],
            'corex-setup'               => ['group' => 'site', 'icon' => 'setup', 'order' => 30],
            'corex-addons'              => ['group' => 'account', 'icon' => 'addons', 'order' => 10],
            'corex-access'              => ['group' => 'account', 'icon' => 'access', 'order' => 20],
            'corex-settings-config'     => ['group' => 'account', 'icon' => 'settings', 'order' => 30],
            'corex-guides'              => ['group' => 'account', 'icon' => 'guides', 'order' => 40],
        ];

        /**
         * Filters where the CoreX screens stand in the admin's rail.
         *
         * @param array<string,array{group:string,icon:string,order:int}> $screens keyed by page slug.
         *        `group` is work, insights, site, account or more; `icon` is a name from the rail's
         *        own set; `order` is a whole number, CoreX's own being 10, 20, 30 and so on.
         */
        $filtered = apply_filters('corex_admin_screens', $declared);

        return is_array($filtered) ? $filtered : $declared;
    }

    /** @return array{group:string,icon:string,order:int} */
    private function valid(mixed $entry): array
    {
        $group = is_array($entry) ? ($entry['group'] ?? null) : null;
        $icon  = is_array($entry) ? ($entry['icon'] ?? null) : null;
        $order = is_array($entry) ? ($entry['order'] ?? null) : null;

        $isValid = is_string($group) && $group !== '' && isset($this->groupLabels()[$group])
            && in_array($icon, self::ICONS, true)
            && is_int($order);

        return $isValid
            ? ['group' => $group, 'icon' => $icon, 'order' => $order]
            : ['group' => 'more', 'icon' => self::NEUTRAL_ICON, 'order' => PHP_INT_MAX];
    }
}
