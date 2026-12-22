<?php

/**
 * Title: Phone action bar
 * Slug: corex/mobile-action-bar
 * Categories: corex
 * Keywords: call to action, button, phone, sticky
 * Description: A bar fixed to the foot of the screen on phones holding the header's call to action, read from the Brand settings. Hidden from the breakpoint up, and absent when no Brand link is set.
 *
 * It shows the header-actions template part, so the bar, the header and the phone menu hold the same action, and it
 * follows the Brand settings after it is placed (spec 137, FR-027). Its rules are in the navigation collapse sheet,
 * which follows the navigation breakpoint token.
 *
 * @package Corex
 */

defined('ABSPATH') || exit;
?>
<!-- wp:group {"className":"corex-mobile-action-bar","layout":{"type":"default"}} -->
<div class="wp-block-group corex-mobile-action-bar">
	<!-- wp:template-part {"slug":"header-actions"} /-->
</div>
<!-- /wp:group -->
