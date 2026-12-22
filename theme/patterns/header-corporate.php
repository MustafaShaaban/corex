<?php

/**
 * Title: Header — Corporate (top bar)
 * Slug: corex/header-corporate
 * Categories: corex, header
 * Block Types: core/template-part/header
 * Description: A corporate header: a utility row (a short menu, the Brand phone and email until an owner edits it, and the language switcher) above the bar with the logo, the menu and the call to action.
 *
 * @package Corex
 */

defined('ABSPATH') || exit;

?>
<!-- wp:group {"tagName":"header","className":"corex-header corex-header--corporate corex-header--menu-holds-actions","layout":{"type":"default"}} -->
<header class="wp-block-group corex-header corex-header--corporate corex-header--menu-holds-actions">
	<!-- wp:group {"className":"corex-header__utility","backgroundColor":"surface-alt","layout":{"type":"constrained"}} -->
	<div class="wp-block-group corex-header__utility has-surface-alt-background-color has-background">
		<!-- wp:group {"className":"corex-header__utility-inner","layout":{"type":"flex","flexWrap":"wrap","justifyContent":"space-between","verticalAlignment":"center"}} -->
		<div class="wp-block-group corex-header__utility-inner">
			<!-- wp:template-part {"slug":"utility-menu"} /-->

			<!-- wp:corex/language-switcher {"form":"menu"} /-->
		</div>
		<!-- /wp:group -->
	</div>
	<!-- /wp:group -->

	<!-- wp:group {"className":"corex-header__main","layout":{"type":"constrained"},"style":{"spacing":{"padding":{"top":"var:preset|spacing|30","bottom":"var:preset|spacing|30"}}}} -->
	<div class="wp-block-group corex-header__main" style="padding-top:var(--wp--preset--spacing--30);padding-bottom:var(--wp--preset--spacing--30)">
		<!-- wp:group {"className":"corex-header__inner","layout":{"type":"flex","justifyContent":"space-between","flexWrap":"wrap","verticalAlignment":"center"}} -->
		<div class="wp-block-group corex-header__inner">
			<!-- wp:site-logo {"width":160} /-->

			<!-- wp:group {"className":"corex-header__actions","layout":{"type":"flex","flexWrap":"nowrap","verticalAlignment":"center"}} -->
			<div class="wp-block-group corex-header__actions">
				<!-- wp:navigation {"overlayMenu":"mobile","overlay":"mobile-menu-utility","className":"corex-header__nav","layout":{"type":"flex"}} /-->

				<!-- wp:template-part {"slug":"header-actions"} /-->
			</div>
			<!-- /wp:group -->
		</div>
		<!-- /wp:group -->
	</div>
	<!-- /wp:group -->
</header>
<!-- /wp:group -->
