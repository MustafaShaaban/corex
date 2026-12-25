<?php

/**
 * @package Corex
 */

declare(strict_types=1);

namespace Corex\Theme;

defined('ABSPATH') || exit;

/**
 * Registers a sheet whose media conditions hold a width a theme may change (spec 137, FR-004; spec 149, FR-020).
 *
 * The sheet is written with CoreX's own widths. While the theme keeps them the file is served as it is; with another
 * width the same rules are printed inline with that width in place of CoreX's.
 */
final class ThemeWidthSheet
{
    /**
     * @param array<string,string> $widths each width the sheet is written with, and the theme's
     */
    public function register(string $handle, string $path, string $url, string $version, array $widths): void
    {
        $changed = array_filter($widths, static fn (string $width, string $written): bool => $width !== $written, ARRAY_FILTER_USE_BOTH);

        if ($changed === []) {
            wp_register_style($handle, $url, [], $version);
            // As for any block style: WordPress may print a small file inline from its path.
            wp_style_add_data($handle, 'path', $path);

            return;
        }

        wp_register_style($handle, false, [], $version);
        // All at once, so a width put in is never taken for one to replace.
        wp_add_inline_style($handle, strtr((string) file_get_contents($path), $widths));
    }
}
