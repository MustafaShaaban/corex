/**
 * The frame around every CoreX admin screen (spec 133, FR-015 and FR-016).
 */

let widthChanged;

function page() {
	document.body.innerHTML = `
		<div id="adminmenu"><li id="toplevel_page_corex-settings" class="wp-has-submenu wp-menu-open">
			<a class="wp-has-submenu" href="#overview">CoreX</a></li></div>
		<div id="wpwrap"><a class="screen-reader-shortcut" href="#wpbody-content">Skip to main content</a>
			<a class="corex-skip-link" href="#corex-page-title">Skip to content</a>
			<aside class="corex-admin__rail" id="corex-admin-rail">
				<button type="button" class="corex-admin__menu-close">Close</button>
				<nav><a class="corex-admin__nav-item" href="#inbox"><span>Inbox</span></a></nav>
			</aside>
			<div class="corex-admin__bar">
				<button type="button" class="corex-admin__menu-open" aria-expanded="false">Menu</button>
			</div>
			<main class="corex-admin__main"><button type="button" id="save">Save</button></main>
		</div>`;
}

function load() {
	jest.isolateModules( () =>
		require( '../plugins/corex-core/assets/js/corex-admin-frame.js' )
	);
}

const rail = () => document.getElementById( 'corex-admin-rail' );
const button = () => document.querySelector( '.corex-admin__menu-open' );
const main = () => document.querySelector( '.corex-admin__main' );

function press( key ) {
	document.activeElement.dispatchEvent(
		new window.KeyboardEvent( 'keydown', { key, bubbles: true } )
	);
}

function expectClosed() {
	expect( rail().classList.contains( 'is-open' ) ).toBe( false );
	expect( button().getAttribute( 'aria-expanded' ) ).toBe( 'false' );
	expect( main().hasAttribute( 'inert' ) ).toBe( false );
}

beforeEach( () => {
	document.body.className = 'corex-admin-screen';
	window.matchMedia = jest.fn( () => ( {
		matches: true,
		addEventListener: ( type, listener ) => {
			widthChanged = listener;
		},
	} ) );
	page();
	load();
} );

it( 'puts "Skip to content" first in the page, before WordPress\'s own links (FR-015)', () => {
	expect( document.querySelector( 'a' ).className ).toBe( 'corex-skip-link' );
	expect( document.querySelectorAll( '.corex-skip-link' ) ).toHaveLength( 1 );
} );

it( 'leaves CoreX in the menu of WordPress a plain link, since its submenu is hidden (FR-012)', () => {
	const item = document.getElementById( 'toplevel_page_corex-settings' );

	expect( item.className ).toBe( 'wp-menu-open' );
	expect( item.querySelector( 'a' ).className ).toBe( '' );
} );

it( 'opens the list from the button, says so, and moves into it (FR-016)', () => {
	button().click();

	expect( rail().classList.contains( 'is-open' ) ).toBe( true );
	expect( button().getAttribute( 'aria-expanded' ) ).toBe( 'true' );
	expect( main().hasAttribute( 'inert' ) ).toBe( true );
	expect( document.activeElement.className ).toBe(
		'corex-admin__menu-close'
	);
} );

it.each( [
	[ 'Escape', () => press( 'Escape' ) ],
	[
		'the close button',
		() => document.querySelector( '.corex-admin__menu-close' ).click(),
	],
	[
		'a chosen screen',
		() => document.querySelector( '.corex-admin__nav-item span' ).click(),
	],
	[ 'a press beside it', () => document.body.click() ],
] )(
	'closes on %s and gives the focus back to the button (FR-016)',
	( name, act ) => {
		button().click();
		act();

		expectClosed();
		expect( document.activeElement ).toBe( button() );
	}
);

it( 'leaves the focus alone when Escape is pressed with the list closed (FR-016)', () => {
	document.getElementById( 'save' ).focus();
	press( 'Escape' );

	expect( document.activeElement.id ).toBe( 'save' );
} );

it( 'leaves nothing behind the list when the window becomes wide (FR-016)', () => {
	button().click();
	widthChanged( { matches: false } );

	expectClosed();
} );

it( 'does nothing on a page without the frame', () => {
	document.body.innerHTML = '<p>Posts</p>';

	expect( load ).not.toThrow();
} );
