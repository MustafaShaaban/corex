( function ( window, document ) {
	'use strict';

	const SCROLL_DISTANCE_PROPERTY = '--wp--custom--header--scroll-distance';
	const SCROLL_DISTANCE_DEFAULT = 8;
	const PIXELS = /^\d+(?:\.\d+)?px$/;

	let headerCleanup = null;

	function scrollDistance() {
		const value = window
			.getComputedStyle( document.documentElement )
			.getPropertyValue( SCROLL_DISTANCE_PROPERTY )
			.trim();

		return PIXELS.test( value )
			? parseFloat( value )
			: SCROLL_DISTANCE_DEFAULT;
	}

	function init( root ) {
		const headers = root.querySelectorAll
			? Array.prototype.slice.call(
					root.querySelectorAll(
						'.corex-header--transparent, .corex-header--sticky'
					)
				)
			: [];
		if ( ! headers.length ) {
			return;
		}

		const distance = scrollDistance();
		let ticking = false;
		function apply() {
			const state = window.scrollY > distance ? 'scrolled' : 'top';
			headers.forEach( function ( header ) {
				header.setAttribute( 'data-corex-header-state', state );
			} );
			ticking = false;
		}
		function onScroll() {
			if ( ! ticking ) {
				ticking = true;
				window.requestAnimationFrame( apply );
			}
		}

		apply();
		window.addEventListener( 'scroll', onScroll, { passive: true } );
		headerCleanup = function () {
			window.removeEventListener( 'scroll', onScroll );
		};
	}

	function destroy() {
		if ( headerCleanup ) {
			headerCleanup();
			headerCleanup = null;
		}
	}

	window.Corex.navigation.extend( { init, destroy } );
} )( window, document );
