/**
 * Jest unit tests for the buildless CoreX navigation behavior (Spec 058 / M3).
 * Loads the module against jsdom and asserts the mega-menu enhancements over native
 * <details> — single-open (siblings close), Escape closes + returns focus to summary,
 * outside-click closes — the transparent-header scroll state, and listener teardown.
 * Rendered RTL/reduced-motion remain browser-gated (CSS-owned).
 * What only some headers use is in parts, loaded after the main file as WordPress loads them.
 */

const MODULE = '../theme/assets/js/corex-navigation.js';

const PARTS = [ 'saved', 'sticky', 'search' ];

function load( parts = PARTS ) {
	jest.isolateModules( () => {
		require( MODULE );
		parts.forEach( ( part ) =>
			require( `../theme/assets/js/corex-navigation-${ part }.js` )
		);
	} );
	return window.Corex.navigation;
}

function setMegaDom() {
	document.body.innerHTML = `
		<header class="corex-header">
			<details class="corex-mega" id="m1"><summary>Products</summary>
				<div class="corex-mega__panel"><a href="#a">Item A</a></div>
			</details>
			<details class="corex-mega" id="m2"><summary>Solutions</summary>
				<div class="corex-mega__panel"><a href="#b">Item B</a></div>
			</details>
			<a href="#outside" id="outside">Outside</a>
		</header>`;
}

beforeEach( () => {
	delete window.Corex;
	global.requestAnimationFrame = ( cb ) => setTimeout( cb, 0 );
	Object.defineProperty( window, 'scrollY', {
		value: 0,
		configurable: true,
		writable: true,
	} );
} );

const flush = () => new Promise( ( resolve ) => setTimeout( resolve, 0 ) );

it( 'closes sibling panels when one mega panel opens', () => {
	setMegaDom();
	load();

	const m1 = document.getElementById( 'm1' );
	const m2 = document.getElementById( 'm2' );

	m2.open = true;
	m1.open = true;
	m1.dispatchEvent( new window.Event( 'toggle' ) );

	expect( m1.open ).toBe( true );
	expect( m2.open ).toBe( false );
} );

it( 'closes the open panel on Escape and returns focus to its summary', () => {
	setMegaDom();
	load();

	const m1 = document.getElementById( 'm1' );
	m1.open = true;
	m1.dispatchEvent(
		new window.KeyboardEvent( 'keydown', { key: 'Escape', bubbles: true } )
	);

	expect( m1.open ).toBe( false );
	expect( document.activeElement ).toBe( m1.querySelector( 'summary' ) );
} );

it( 'closes the open panel on an outside click', () => {
	setMegaDom();
	load();

	const m1 = document.getElementById( 'm1' );
	m1.open = true;
	document.getElementById( 'outside' ).click();

	expect( m1.open ).toBe( false );
} );

it( 'leaves clicks inside an open panel alone', () => {
	setMegaDom();
	load();

	const m1 = document.getElementById( 'm1' );
	m1.open = true;
	m1.querySelector( 'a' ).click();

	expect( m1.open ).toBe( true );
} );

it( 'toggles the transparent header state on scroll', async () => {
	document.body.innerHTML =
		'<header class="corex-header corex-header--transparent">x</header>';
	load();

	const header = document.querySelector( '.corex-header--transparent' );
	expect( header.getAttribute( 'data-corex-header-state' ) ).toBe( 'top' );

	Object.defineProperty( window, 'scrollY', {
		value: 200,
		configurable: true,
		writable: true,
	} );
	window.dispatchEvent( new window.Event( 'scroll' ) );
	await flush();

	expect( header.getAttribute( 'data-corex-header-state' ) ).toBe(
		'scrolled'
	);
} );

it( 'toggles a solid sticky header state on scroll too', async () => {
	document.body.innerHTML =
		'<header class="corex-header corex-header--sticky">x</header>';
	load();

	const header = document.querySelector( '.corex-header--sticky' );
	expect( header.getAttribute( 'data-corex-header-state' ) ).toBe( 'top' );

	Object.defineProperty( window, 'scrollY', {
		value: 200,
		configurable: true,
		writable: true,
	} );
	window.dispatchEvent( new window.Event( 'scroll' ) );
	await flush();

	expect( header.getAttribute( 'data-corex-header-state' ) ).toBe(
		'scrolled'
	);
} );

function setSearchDom() {
	document.body.innerHTML = `
		<header class="corex-header">
			<button type="button" class="corex-header__search-toggle"
				data-corex-search-toggle aria-expanded="false" aria-controls="corex-search">
				<span class="screen-reader-text">Search</span>
			</button>
			<div id="corex-search" class="corex-header__search-panel" data-corex-search-panel hidden>
				<form role="search"><input type="search" id="s" /></form>
			</div>
			<a href="#elsewhere" id="elsewhere">Elsewhere</a>
		</header>`;
}

it( 'opens the search overlay and moves focus into it', () => {
	setSearchDom();
	load();

	const toggle = document.querySelector( '[data-corex-search-toggle]' );
	const panel = document.querySelector( '[data-corex-search-panel]' );
	toggle.click();

	expect( toggle.getAttribute( 'aria-expanded' ) ).toBe( 'true' );
	expect( panel.hasAttribute( 'hidden' ) ).toBe( false );
	expect( document.activeElement ).toBe( panel.querySelector( 'input' ) );
} );

it( 'closes the search overlay on Escape and returns focus to the toggle', () => {
	setSearchDom();
	load();

	const toggle = document.querySelector( '[data-corex-search-toggle]' );
	const panel = document.querySelector( '[data-corex-search-panel]' );
	toggle.click();

	panel.dispatchEvent(
		new window.KeyboardEvent( 'keydown', { key: 'Escape', bubbles: true } )
	);

	expect( toggle.getAttribute( 'aria-expanded' ) ).toBe( 'false' );
	expect( panel.hasAttribute( 'hidden' ) ).toBe( true );
	expect( document.activeElement ).toBe( toggle );
} );

it( 'closes the search overlay on an outside click', () => {
	setSearchDom();
	load();

	const toggle = document.querySelector( '[data-corex-search-toggle]' );
	const panel = document.querySelector( '[data-corex-search-panel]' );
	toggle.click();
	document.getElementById( 'elsewhere' ).click();

	expect( toggle.getAttribute( 'aria-expanded' ) ).toBe( 'false' );
	expect( panel.hasAttribute( 'hidden' ) ).toBe( true );
} );

it( 'removes its listeners on destroy', () => {
	setMegaDom();
	const nav = load();
	nav.destroy();

	const m1 = document.getElementById( 'm1' );
	m1.open = true;
	document.getElementById( 'outside' ).click();

	// After teardown the outside-click handler no longer closes the panel.
	expect( m1.open ).toBe( true );
} );

/*
 * Spec 137 FR-025: inside an opened phone menu one group is open at a time. WordPress opens and
 * closes its own sub-menus and the mega item's script its panel; the theme's script closes the
 * other open group of either kind when a WordPress sub-menu opens, so it works with the add-on off.
 */
describe( 'FR-047: the header changes state past the scroll distance token', () => {
	const PROPERTY = '--wp--custom--header--scroll-distance';

	afterEach( () => {
		document.documentElement.style.removeProperty( PROPERTY );
	} );

	/**
	 * The sticky header's state after the page has scrolled the given distance.
	 *
	 * @param {number} distance The page's scroll, in pixels.
	 * @return {Promise<string>} `top` or `scrolled`.
	 */
	async function stateAt( distance ) {
		document.body.innerHTML =
			'<header class="corex-header corex-header--sticky">x</header>';
		load();
		window.scrollY = distance;
		window.dispatchEvent( new window.Event( 'scroll' ) );
		await flush();
		const state = document
			.querySelector( '.corex-header--sticky' )
			.getAttribute( 'data-corex-header-state' );
		window.Corex.navigation.destroy();

		return state;
	}

	it( 'reads 8 pixels when the theme sets no distance (a theme at v0.48.1)', async () => {
		expect( await stateAt( 8 ) ).toBe( 'top' );
		expect( await stateAt( 9 ) ).toBe( 'scrolled' );
	} );

	it( "reads the theme's distance in pixels", async () => {
		document.documentElement.style.setProperty( PROPERTY, ' 40px ' );

		expect( await stateAt( 40 ) ).toBe( 'top' );
		expect( await stateAt( 41 ) ).toBe( 'scrolled' );
	} );

	it.each( [ '2rem', '-16px', 'calc(8px * 5)', 'far', '40' ] )(
		'reads %s as 8 pixels',
		async ( value ) => {
			document.documentElement.style.setProperty( PROPERTY, value );

			expect( await stateAt( 8 ) ).toBe( 'top' );
			expect( await stateAt( 9 ) ).toBe( 'scrolled' );
		}
	);
} );

describe( 'FR-025: one group open at a time in the phone menu', () => {
	function setPhoneMenuDom( container ) {
		const submenu = ( id ) =>
			`<li class="wp-block-navigation-item has-child open-on-click">` +
			`<button type="button" id="${ id }" class="wp-block-navigation-item__content wp-block-navigation-submenu__toggle" aria-expanded="false">${ id }</button>` +
			`<ul class="wp-block-navigation__submenu-container">` +
			`<li class="wp-block-navigation-item has-child open-on-click">` +
			`<button type="button" id="${ id }-child" class="wp-block-navigation-submenu__toggle" aria-expanded="false">child</button>` +
			`<ul class="wp-block-navigation__submenu-container"></ul></li></ul></li>`;
		document.body.innerHTML =
			`<nav class="wp-block-navigation"><div class="${ container }"><ul>` +
			submenu( 'company' ) +
			submenu( 'resources' ) +
			`<li class="corex-mega-menu" data-corex-mega-menu><button type="button" id="mega" aria-expanded="false">Services</button></li>` +
			`</ul></div></nav>`;

		// WordPress's script and the mega item's script toggle their own state on a click.
		document
			.querySelectorAll( 'button[aria-expanded]' )
			.forEach( ( button ) =>
				button.addEventListener( 'click', () =>
					button.setAttribute(
						'aria-expanded',
						button.getAttribute( 'aria-expanded' ) === 'true'
							? 'false'
							: 'true'
					)
				)
			);
	}

	const expanded = ( id ) =>
		document.getElementById( id ).getAttribute( 'aria-expanded' );

	afterEach( () => {
		window.Corex?.navigation?.destroy();
		document.body.innerHTML = '';
	} );

	it.each( [
		'wp-block-navigation__responsive-container is-menu-open',
		'corex-mobile-menu',
	] )(
		'opening a sub-menu closes the other open sub-menu in %s',
		( container ) => {
			setPhoneMenuDom( container );
			load();

			document.getElementById( 'company' ).click();
			document.getElementById( 'resources' ).click();

			expect( expanded( 'company' ) ).toBe( 'false' );
			expect( expanded( 'resources' ) ).toBe( 'true' );
		}
	);

	it( 'opening a sub-menu closes an open mega item through its own trigger', () => {
		setPhoneMenuDom( 'corex-mobile-menu' );
		load();

		document.getElementById( 'mega' ).click();
		document.getElementById( 'company' ).click();

		expect( expanded( 'mega' ) ).toBe( 'false' );
		expect( expanded( 'company' ) ).toBe( 'true' );
	} );

	it( 'opening a nested sub-menu keeps its parent open', () => {
		setPhoneMenuDom( 'corex-mobile-menu' );
		load();

		document.getElementById( 'company' ).click();
		document.getElementById( 'company-child' ).click();

		expect( expanded( 'company' ) ).toBe( 'true' );
		expect( expanded( 'company-child' ) ).toBe( 'true' );
	} );

	it( 'closing a sub-menu touches nothing else', () => {
		setPhoneMenuDom( 'corex-mobile-menu' );
		load();

		document.getElementById( 'company' ).click();
		document.getElementById( 'company' ).click();

		expect( expanded( 'company' ) ).toBe( 'false' );
		expect( expanded( 'resources' ) ).toBe( 'false' );
	} );

	it( 'leaves the desktop menu to WordPress', () => {
		setPhoneMenuDom( 'wp-block-navigation__responsive-container' );
		load();

		document.getElementById( 'company' ).click();
		document.getElementById( 'resources' ).click();
		expect( expanded( 'company' ) ).toBe( 'true' );
	} );

	it( 'destroy removes the capture listener it added', () => {
		const add = jest.spyOn( document, 'addEventListener' );
		const remove = jest.spyOn( document, 'removeEventListener' );
		load();
		const added = add.mock.calls.find(
			( [ type, , capture ] ) => type === 'click' && capture === true
		);

		window.Corex.navigation.destroy();

		expect( added ).toBeDefined();
		expect( remove ).toHaveBeenCalledWith( 'click', added[ 1 ], true );
		add.mockRestore();
		remove.mockRestore();
	} );
} );

describe( "FR-039: the bar's search field stays in the window", () => {
	function setSearchBlockDom() {
		document.body.innerHTML =
			'<header class="corex-header"><form class="corex-header__search wp-block-search__button-only wp-block-search__searchfield-hidden">' +
			'<div class="wp-block-search__inside-wrapper"><input class="wp-block-search__input" />' +
			'<button type="button" class="wp-block-search__button">Search</button></div></form></header>';
		const form = document.querySelector( 'form' );
		// WordPress's script opens the field on the button's click, then moves focus into it.
		form.querySelector( 'button' ).addEventListener( 'click', () => {
			form.querySelector( 'input' ).focus();
			form.classList.remove( 'wp-block-search__searchfield-hidden' );
		} );
		Object.defineProperty( document.documentElement, 'clientWidth', {
			value: 800,
			configurable: true,
		} );
		return form;
	}

	function openWith( form, left, right ) {
		form.querySelector( 'input' ).getBoundingClientRect = () => ( {
			left,
			right,
		} );
		form.querySelector( 'button' ).click();
		form.querySelector( 'input' ).blur();
		return new Promise( ( resolve ) => setTimeout( resolve, 5 ) );
	}

	afterEach( () => {
		window.Corex?.navigation?.destroy();
		document.body.innerHTML = '';
	} );

	it( 'flips a field that would leave the window at either edge, and only then', async () => {
		const form = setSearchBlockDom();
		load().init( document );

		await openWith( form, -150, 74 );
		expect( form.classList ).toContain( 'corex-header__search--flip' );

		form.classList.add( 'wp-block-search__searchfield-hidden' );
		await openWith( form, 500, 724 );
		expect( form.classList ).not.toContain( 'corex-header__search--flip' );

		form.classList.add( 'wp-block-search__searchfield-hidden' );
		await openWith( form, 600, 824 );
		expect( form.classList ).toContain( 'corex-header__search--flip' );
	} );

	it( 'leaves a field that is focused while closed alone', async () => {
		const form = setSearchBlockDom();
		load().init( document );
		const input = form.querySelector( 'input' );
		input.getBoundingClientRect = () => ( { left: -150, right: 74 } );

		input.focus();
		await new Promise( ( resolve ) => setTimeout( resolve, 5 ) );
		expect( form.classList ).not.toContain( 'corex-header__search--flip' );
	} );
} );

describe( 'FR-044: the script loads in parts', () => {
	it( 'starts alone on a page that needs no part', () => {
		setMegaDom();

		expect( () => load( [] ).destroy() ).not.toThrow();
	} );

	it( 'starts a part that arrives after it has started, and stops it on destroy', () => {
		const nav = load( [] );
		const part = { init: jest.fn(), destroy: jest.fn() };

		nav.extend( part );
		expect( part.init ).toHaveBeenCalledTimes( 1 );
		expect( part.init ).toHaveBeenCalledWith( document );

		nav.destroy();
		expect( part.destroy ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'starts a part with itself when the page is still loading', () => {
		const state = jest
			.spyOn( document, 'readyState', 'get' )
			.mockReturnValue( 'loading' );
		const nav = load( [] );
		const part = { init: jest.fn(), destroy: jest.fn() };

		nav.extend( part );
		expect( part.init ).not.toHaveBeenCalled();

		nav.init( document );
		expect( part.init ).toHaveBeenCalledTimes( 1 );

		nav.destroy();
		state.mockRestore();
	} );

	it( 'leaves what a part does to the part', async () => {
		document.body.innerHTML =
			'<header class="corex-header corex-header--sticky"></header>';
		const header = document.querySelector( 'header' );

		load( [] );
		expect( header.hasAttribute( 'data-corex-header-state' ) ).toBe(
			false
		);

		load( [ 'sticky' ] );
		expect( header.getAttribute( 'data-corex-header-state' ) ).toBe(
			'top'
		);
	} );
} );
