( function ( window, document ) {
	'use strict';

	const PHONE_MENU =
		'.wp-block-navigation__responsive-container.is-menu-open, .corex-mobile-menu';
	const SUBMENU_TOGGLE = '.wp-block-navigation-submenu__toggle';
	const OPEN_GROUP_TOGGLES =
		'.wp-block-navigation-submenu__toggle[aria-expanded="true"], [data-corex-mega-menu] > button[aria-expanded="true"]';

	const parts = [];
	let started = null;

	function init( root ) {
		started = root || document;
		document.addEventListener( 'click', onGroupClick, true );
		parts.forEach( function ( part ) {
			part.init( started );
		} );
	}

	function destroy() {
		document.removeEventListener( 'click', onGroupClick, true );
		parts.forEach( function ( part ) {
			part.destroy();
		} );
		started = null;
	}

	function extend( part ) {
		parts.push( part );
		if ( started ) {
			part.init( started );
		}
	}

	function onGroupClick( event ) {
		const toggle =
			event.target.closest && event.target.closest( SUBMENU_TOGGLE );
		const phoneMenu = toggle && toggle.closest( PHONE_MENU );
		if (
			! phoneMenu ||
			toggle.getAttribute( 'aria-expanded' ) === 'true'
		) {
			return;
		}
		phoneMenu
			.querySelectorAll( OPEN_GROUP_TOGGLES )
			.forEach( function ( other ) {
				if ( ! other.parentElement.contains( toggle ) ) {
					other.click();
				}
			} );
	}

	window.Corex = window.Corex || {};
	window.Corex.navigation = { init, destroy, extend };

	if ( document.readyState === 'loading' ) {
		document.addEventListener( 'DOMContentLoaded', function () {
			init( document );
		} );
	} else {
		init( document );
	}
} )( window, document );
