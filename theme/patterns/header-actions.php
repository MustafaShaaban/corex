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

$corex_action_label  = corex_pattern_brand('primary_action_label');
$corex_action_button = corex_pattern_button(
    corex_pattern_brand('primary_action_link'),
    $corex_action_label !== '' ? $corex_action_label : __('Get started', 'corex'),
);
?>
<?php if ($corex_action_button !== '') : ?>
<!-- wp:buttons {"className":"corex-header__cta","layout":{"type":"flex","verticalAlignment":"center"}} -->
<div class="wp-block-buttons corex-header__cta"><?php echo $corex_action_button; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- corex_pattern_button() escapes the link and the label. ?></div>
<!-- /wp:buttons -->
<?php endif; ?>
