<?php

/**
 * Title: Header — Sticky
 * Slug: corex/header-sticky
 * Categories: corex, header
 * Block Types: core/template-part/header
 * Description: A solid header that sticks to the top of the viewport and gains a subtle elevation once the page scrolls. Brand, navigation, a search overlay, and a primary call-to-action.
 *
 * @package Corex
 */

defined('ABSPATH') || exit;

?>
<!-- wp:group {"tagName":"header","className":"corex-header corex-header--sticky corex-header--menu-holds-actions","layout":{"type":"constrained"},"style":{"spacing":{"padding":{"top":"var:preset|spacing|30","bottom":"var:preset|spacing|30"}}}} -->
<header class="wp-block-group corex-header corex-header--sticky corex-header--menu-holds-actions" style="padding-top:var(--wp--preset--spacing--30);padding-bottom:var(--wp--preset--spacing--30)">
	<!-- wp:group {"className":"corex-header__inner","layout":{"type":"flex","justifyContent":"space-between","flexWrap":"wrap","verticalAlignment":"center"}} -->
	<div class="wp-block-group corex-header__inner">
		<!-- wp:site-logo {"width":150} /-->

		<!-- wp:group {"className":"corex-header__actions","layout":{"type":"flex","flexWrap":"wrap","verticalAlignment":"center"}} -->
		<div class="wp-block-group corex-header__actions">
			<!-- wp:navigation {"overlayMenu":"mobile","overlay":"mobile-menu-search","className":"corex-header__nav","layout":{"type":"flex"}} /-->

			<!-- wp:search {"label":"<?php echo esc_attr__('Search', 'corex'); ?>","showLabel":false,"placeholder":"<?php echo esc_attr__('Search…', 'corex'); ?>","buttonText":"<?php echo esc_attr__('Search', 'corex'); ?>","buttonPosition":"button-only","buttonUseIcon":true,"isSearchFieldHidden":true,"className":"corex-header__search"} /-->

			<!-- wp:corex/language-switcher {"form":"menu"} /-->

			<!-- wp:template-part {"slug":"header-actions"} /-->
		</div>
		<!-- /wp:group -->
	</div>
	<!-- /wp:group -->
</header>
<!-- /wp:group -->
