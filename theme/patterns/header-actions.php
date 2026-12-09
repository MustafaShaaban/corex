<?php

/**
 * Title: Header actions
 * Slug: corex/header-actions
 * Categories: corex
 * Inserter: no
 * Description: The header's call to action, read from the Brand settings: the primary action's label and link. Shown by the header-actions template part, in the bar and in the phone menu.
 *
 * One part, so the bar and the phone menu hold the same action (spec 137, FR-023). The label is the Brand one, or
 * "Get started" when none is set; with no Brand link nothing is printed.
 *
 * @package Corex
 */

defined('ABSPATH') || exit;

require_once get_template_directory() . '/inc/pattern-links.php';

// phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- corex_pattern_header_action() escapes the link and the label.
echo corex_pattern_header_action(corex_pattern_brand('primary_action_link'), corex_pattern_brand('primary_action_label'));
