<?php

/**
 * @package Corex
 */

declare(strict_types=1);

namespace Corex\Admin\Frame;

defined('ABSPATH') || exit;

/**
 * The list of CoreX screens at the side of each of them (spec 133, FR-010 to FR-013). At 782px and
 * below it is the menu the top bar's button opens (FR-016).
 */
final class Rail
{
    private const COUNT_CAP = 99;

    public function __construct(
        private readonly ScreenList $screens = new ScreenList(),
        private readonly OpenScreens $open = new OpenScreens(),
        private readonly FrameSignals $signals = new NoFrameSignals(),
    ) {
    }

    /**
     * @param list<array{label:string,url:string,current:bool}> $subnav the current screen's own pages
     * @param string $appearance how the admin looks to this person now: `dark`, `light` or `system`
     */
    public function render(string $section, array $subnav = [], string $appearance = 'system'): string
    {
        $labels  = $this->labels();
        $slugs   = $this->slugs($labels);
        $current = $this->open->current($section, $slugs);

        $nav = '';
        foreach ($this->screens->arrange($slugs) as $group) {
            $items = '';
            foreach ($group['screens'] as ['slug' => $slug, 'icon' => $icon]) {
                $name   = $this->screens->nameOf($slug) ?? $labels[$slug];
                $items .= $this->item($slug, $icon, $name, $slug === $current, $subnav);
            }
            $nav .= $this->group($group['group'], $group['label'], $items);
        }

        return '<aside class="corex-admin__rail" id="corex-admin-rail">'
            . '<div class="corex-admin__brand">' . CorexMark::svg() . '<bdi>Corex</bdi></div>'
            . '<button type="button" class="corex-admin__menu-close" aria-label="' . esc_attr__('Close the CoreX menu', 'corex') . '">'
            . '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18"/></svg></button>'
            . '<nav class="corex-admin__nav" aria-label="' . esc_attr__('CoreX', 'corex') . '">' . $nav . '</nav>'
            . AppearanceControl::forRail($appearance) . '</aside>';
    }

    /** The name of the group the screen being drawn is in, which stands above its heading. */
    public function groupOf(string $section): string
    {
        $current = $this->open->current($section, $this->slugs($this->labels()));

        return $current === '' ? '' : $this->screens->groupOf($current);
    }

    /** @return array<array-key,string> */
    private function labels(): array
    {
        return $this->open->all() ?? array_fill_keys($this->screens->slugs(), '');
    }

    /**
     * PHP makes an integer of a key like '2026', and a page's address is a string.
     *
     * @param array<array-key,string> $labels
     *
     * @return list<string>
     */
    private function slugs(array $labels): array
    {
        return array_map('strval', array_keys($labels));
    }

    private function group(string $group, string $label, string $items): string
    {
        if ($label === '') {
            return '<div class="corex-admin__nav-group">' . $items . '</div>';
        }

        $id = 'corex-rail-' . $group;

        return '<div class="corex-admin__nav-group" role="group" aria-labelledby="' . esc_attr($id) . '">'
            . '<p class="corex-admin__rail-group" id="' . esc_attr($id) . '">' . esc_html($label) . '</p>' . $items . '</div>';
    }

    /**
     * @param list<array{label:string,url:string,current:bool}> $subnav
     */
    private function item(string $slug, string $icon, string $name, bool $isCurrent, array $subnav): string
    {
        // With pages of its own, the screen's entry is the current place (`true`) and the open page
        // under it is the current page: one element in a page says `page`.
        $hasPages = $isCurrent && $subnav !== [];
        $current  = $hasPages ? ' aria-current="true"' : ' aria-current="page"';

        return sprintf(
            '<a class="corex-admin__nav-item%1$s" href="%2$s"%3$s>'
            . '<span class="corex-admin__nav-icon corex-admin__nav-icon--%4$s" aria-hidden="true"></span>'
            . '<span class="corex-admin__nav-name">%5$s</span>%6$s</a>%7$s',
            $isCurrent ? ' is-active' : '',
            esc_url($this->open->url($slug)),
            $isCurrent ? $current : '',
            esc_attr($icon),
            esc_html($name),
            $this->count($this->signals->unreadOn($slug)),
            $hasPages ? $this->subnav($name, $subnav) : '',
        );
    }

    private function count(int $unread): string
    {
        if ($unread < 1) {
            return '';
        }

        $shown = $unread > self::COUNT_CAP ? self::COUNT_CAP . '+' : number_format_i18n($unread);

        return '<span class="corex-admin__nav-count" aria-hidden="true">' . esc_html($shown) . '</span>'
            . '<span class="screen-reader-text">' . esc_html(sprintf(
                /* translators: read after a screen's name, as in "Inbox, 3 unread". %s: how many are unread. */
                _n(', %s unread', ', %s unread', $unread, 'corex'),
                number_format_i18n($unread),
            )) . '</span>';
    }

    /**
     * A screen's own pages, nested under its entry as the design draws the Settings pages.
     *
     * @param list<array{label:string,url:string,current:bool}> $pages
     */
    private function subnav(string $screen, array $pages): string
    {
        $items = '';
        foreach ($pages as $page) {
            $items .= sprintf(
                '<li><a class="corex-admin__subnav-item%1$s" href="%2$s"%3$s>%4$s</a></li>',
                $page['current'] ? ' is-active' : '',
                esc_url($page['url']),
                $page['current'] ? ' aria-current="page"' : '',
                esc_html($page['label']),
            );
        }

        /* translators: %s: the name of a CoreX screen, such as Settings. */
        $name = sprintf(__('%s pages', 'corex'), $screen);

        return '<ul class="corex-admin__subnav" aria-label="' . esc_attr($name) . '">' . $items . '</ul>';
    }
}
