/**
 * The frame around every CoreX admin screen (spec 133, FR-012, FR-015 and FR-016).
 *
 * What the page cannot do by itself: "Skip to content" stands first in the page, before WordPress's
 * own menu, CoreX in that menu is a plain link, and on a phone the list of screens opens from a
 * button and closes again.
 *
 * Without this script the list is printed in the page above the content and the button stays
 * hidden, so nothing here is needed to reach a screen.
 */
( function () {
	const NARROW = '(max-width: 782px)';

	const skip = document.querySelector( '.corex-skip-link' );
	if ( skip ) {
		document.body.prepend( skip );
	}

	// The stylesheet hides CoreX's submenu in WordPress's menu here. On a touch screen WordPress
	// opens a submenu instead of following its link, so an item that kept one would do nothing.
	document
		.querySelectorAll(
			'.corex-admin-screen #toplevel_page_corex-settings, .corex-admin-screen #toplevel_page_corex-settings > a'
		)
		.forEach( ( part ) => part.classList.remove( 'wp-has-submenu' ) );

	const rail = document.getElementById( 'corex-admin-rail' );
	const button = document.querySelector( '.corex-admin__menu-open' );
	const close = document.querySelector( '.corex-admin__menu-close' );
	if ( ! rail || ! button || ! close ) {
		return;
	}

	const behind = document.querySelectorAll(
		'.corex-admin__bar, .corex-admin__main'
	);

	function isOpen() {
		return rail.classList.contains( 'is-open' );
	}

	function setOpen( open ) {
		rail.classList.toggle( 'is-open', open );
		button.setAttribute( 'aria-expanded', String( open ) );
		behind.forEach( ( part ) => part.toggleAttribute( 'inert', open ) );
	}

	function openMenu() {
		setOpen( true );
		close.focus();
	}

	function closeMenu() {
		if ( ! isOpen() ) {
			return;
		}
		// First out of `inert`: a part that is inert cannot take the focus.
		setOpen( false );
		button.focus();
	}

	button.addEventListener( 'click', openMenu );
	close.addEventListener( 'click', closeMenu );

	rail.addEventListener( 'click', ( event ) => {
		if ( event.target.closest( 'a' ) ) {
			closeMenu();
		}
	} );

	document.addEventListener( 'keydown', ( event ) => {
		if ( event.key === 'Escape' ) {
			closeMenu();
		}
	} );

	// A press beside the list, on the page it covers.
	document.addEventListener( 'click', ( event ) => {
		if (
			! rail.contains( event.target ) &&
			! button.contains( event.target )
		) {
			closeMenu();
		}
	} );

	// On a wide screen the list is in the page: nothing may stay behind it.
	window.matchMedia( NARROW ).addEventListener( 'change', ( event ) => {
		if ( ! event.matches ) {
			setOpen( false );
		}
	} );
} )();
