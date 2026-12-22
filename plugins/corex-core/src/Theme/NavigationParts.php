<?php

/**
 * @package Corex
 */

declare(strict_types=1);

namespace Corex\Theme;

defined('ABSPATH') || exit;

/**
 * Loads the parts of the header's stylesheet and script that only some headers use (spec 137,
 * FR-039 and FR-044; constitution VI).
 *
 * `corex-navigation.css` and `.js` hold what every CoreX header and footer needs. Each part below is
 * a file of its own beside them, and it loads after them, on a page whose rendered markup holds a
 * class it is for. The markup is asked, and not the block's name, because one header brings its
 * classes from a pattern, another from the editor and another from a version of CoreX before this one.
 *
 * A child theme that ships its own `corex-navigation.css` or `.js` owns the whole of it, as it did
 * when there were no parts, so no part of ours is added to it. A part the child ships itself loads.
 */
final class NavigationParts
{
    private const MAIN = 'corex-navigation';

    /** Every part's markup holds this, so a block without it is passed over at once. */
    private const COMMON = 'corex-';

    /**
     * What each part is for, in the order the parts load: a class whole, never a piece of a longer one.
     *
     * - saved: the top bar, search overlay and `<details>` mega panel of a header saved by an
     *   earlier version;
     * - sticky: a header that sticks, or that is transparent until the page scrolls;
     * - search: the bar's Search block that shows its button alone;
     * - utility: the utility row, and its links wherever they are;
     * - phone-menu: the menu a phone opens.
     */
    private const PARTS = [
        'saved' => '~(?<![\w-])(?:corex-header__(?:topbar|search-(?:toggle|icon|form|field|panel))'
            . '|corex-mega(?:__[\w-]+)?)(?![\w-])|data-corex-search-toggle~',
        'sticky' => '~(?<![\w-])corex-header--(?:transparent|sticky)(?![\w-])~',
        'search' => '~class="(?=[^"]*wp-block-search__button-only)[^"]*(?<![\w-])corex-header__search(?![\w-])~',
        'utility' => '~(?<![\w-])corex-header__utility~',
        'phone-menu' => '~(?<![\w-])corex-mobile-menu(?:__|(?![\w-]))~',
    ];

    /** The parts that have a script. */
    private const SCRIPTED = ['saved', 'sticky', 'search'];

    /** @var array<string, true> The parts this request's markup has asked for so far. */
    private array $seen = [];

    /**
     * `render_block`, after the main files have been enqueued for the same block. A header's inner
     * blocks render before the block that brings the main file, so what was seen is kept until then.
     *
     * @param string               $content The block's markup, returned unchanged.
     * @param array<string, mixed> $block   The parsed block.
     */
    public function enqueueOnRender(string $content, array $block): string
    {
        $this->look($content);

        if ($this->seen === []) {
            return $content;
        }

        if (wp_should_load_block_assets_on_demand() && wp_style_is(self::MAIN, 'enqueued')) {
            $this->enqueueStyles(array_keys($this->seen));
        }

        if (wp_script_is(self::MAIN, 'enqueued')) {
            $this->enqueueScripts(array_keys($this->seen));
        }

        return $content;
    }

    /** `enqueue_block_assets`: where WordPress loads every block's style, it loads every part's too. */
    public function enqueueWhereEveryBlockLoads(): void
    {
        if (! wp_should_load_block_assets_on_demand() && wp_style_is(self::MAIN, 'enqueued')) {
            $this->enqueueStyles(array_keys(self::PARTS));
        }
    }

    private function look(string $content): void
    {
        if (count($this->seen) === count(self::PARTS) || ! str_contains($content, self::COMMON)) {
            return;
        }

        foreach (self::PARTS as $part => $classes) {
            if (! isset($this->seen[$part]) && preg_match($classes, $content) === 1) {
                $this->seen[$part] = true;
            }
        }
    }

    /** @param string[] $parts */
    private function enqueueStyles(array $parts): void
    {
        foreach ($parts as $part) {
            $handle = self::MAIN . '-' . $part;
            $relative = 'assets/css/' . $handle . '.css';

            if (wp_style_is($handle, 'enqueued') || ! $this->isOurs('assets/css/' . self::MAIN . '.css', $relative)) {
                continue;
            }

            wp_enqueue_style($handle, get_theme_file_uri($relative), [self::MAIN], COREX_CORE_VERSION);
            // The path lets WordPress print a small stylesheet in the page instead of asking for it.
            wp_style_add_data($handle, 'path', get_theme_file_path($relative));
        }
    }

    /** @param string[] $parts */
    private function enqueueScripts(array $parts): void
    {
        foreach (array_intersect($parts, self::SCRIPTED) as $part) {
            $handle = self::MAIN . '-' . $part;
            $relative = 'assets/js/' . $handle . '.js';

            if (wp_script_is($handle, 'enqueued') || ! $this->isOurs('assets/js/' . self::MAIN . '.js', $relative)) {
                continue;
            }

            wp_enqueue_script($handle, get_theme_file_uri($relative), [self::MAIN], COREX_CORE_VERSION, true);
        }
    }

    /** Whether the part exists and belongs with the main file this page loads. */
    private function isOurs(string $main, string $part): bool
    {
        return is_file(get_theme_file_path($part))
            && ($this->isChilds($part) || ! $this->isChilds($main));
    }

    private function isChilds(string $file): bool
    {
        return get_theme_file_path($file) !== get_parent_theme_file_path($file);
    }
}
