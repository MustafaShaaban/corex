<?php

/**
 * Title: Utility menu
 * Slug: corex/utility-menu
 * Categories: corex
 * Inserter: no
 * Description: A short menu above the header's bar, read from the Brand settings: the phone and the email as links. Shown by the utility-menu template part until an owner edits it; with neither set nothing is printed.
 *
 * Spec 137 FR-036. The Navigation block is named "Utility", a second navigation beside the header's own (FR-040),
 * and never folds: below the breakpoint the row leaves the bar and the `mobile-menu-utility` phone menu shows this
 * same part.
 *
 * @package Corex
 */

defined('ABSPATH') || exit;

require_once get_template_directory() . '/inc/pattern-links.php';

// phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- block markup; WordPress escapes each link's label and address when it renders them.
echo corex_pattern_utility_menu(corex_pattern_brand('phone'), corex_pattern_brand('email'));
