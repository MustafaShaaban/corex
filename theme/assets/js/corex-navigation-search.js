( function ( window, document ) {
	'use strict';

	function init() {
		document.addEventListener( 'focusin', onSearchFocus );
	}

	function destroy() {
		document.removeEventListener( 'focusin', onSearchFocus );
	}

	function onSearchFocus( event ) {
		const input =
			event.target && event.target.closest
				? event.target.closest(
						'.corex-header__search.wp-block-search__button-only .wp-block-search__input'
					)
				: null;
		if ( input ) {
			keepSearchInWindow( input.closest( '.corex-header__search' ), 10 );
		}
	}

	function keepSearchInWindow( form, frames ) {
		const input = form.querySelector( '.wp-block-search__input' );
		if ( ! input ) {
			return;
		}
		if (
			form.classList.contains( 'wp-block-search__searchfield-hidden' )
		) {
			if ( frames > 0 ) {
				window.requestAnimationFrame( function () {
					keepSearchInWindow( form, frames - 1 );
				} );
			}
			return;
		}
		form.classList.remove( 'corex-header__search--flip' );
		const box = input.getBoundingClientRect();
		if (
			box.left < 0 ||
			box.right > document.documentElement.clientWidth
		) {
			form.classList.add( 'corex-header__search--flip' );
		}
	}

	window.Corex.navigation.extend( { init, destroy } );
} )( window, document );
