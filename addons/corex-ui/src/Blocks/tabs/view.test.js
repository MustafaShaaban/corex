/**
 * Jest: the tabs as a visitor's browser makes them (spec 136 slice 6a, User Story 5 criteria 2 to 7;
 * FR-033, FR-034), over jsdom. The page prints every panel under its title; this script turns them
 * into a tab list at and above the tabs' breakpoint (the theme's navigation breakpoint, unless the
 * theme gives tabs their own), and an accordion below it.
 * `matchMedia` is stubbed (jsdom has none), so the tests say which side of the breakpoint they are on.
 * The same cases run in a browser in `tests/e2e/tabs.spec.js`.
 */

/**
 * The markup `TabsRenderer` and `TabRenderer` print.
 *
 * @param {Array<Array<string|boolean>>} tabs  Each tab's label, fragment and panel markup, and whether it asks to open.
 * @param {string}                       [dir] The block's direction, when it has one.
 * @return {string} The tabs.
 */
function tabsHtml( tabs, dir ) {
	return (
		`<div class="corex-tabs wp-block-corex-tabs"${
			dir ? ` dir="${ dir }"` : ''
		}>` +
		tabs
			.map(
				( [ label, id, panel = '<p>Text</p>', open = false ] ) =>
					`<div class="corex-tabs__section wp-block-corex-tab"${
						open ? ' data-corex-tabs-open' : ''
					}><div class="corex-tabs__title">${ label }</div>` +
					`<div class="corex-tabs__panel" id="${ id }">${ panel }</div></div>`
			)
			.join( '' ) +
		'</div>'
	);
}

const THREE = [
	[ 'Overview', 'overview' ],
	[ 'Pricing', 'pricing', '<p>Plans</p><a href="/plans">See the plans</a>' ],
	[ 'FAQ', 'faq' ],
];

let listeners;
let movements;
let wide;
let query;

/**
 * Loads the page and runs the script once.
 *
 * @param {string}  html              The body.
 * @param {Object}  [options]
 * @param {boolean} [options.desktop] Whether the window is at or above the breakpoint.
 * @param {string}  [options.hash]    The address's fragment on load.
 * @param {string}  [options.token]   The theme's navigation breakpoint token; '' for none.
 * @param {string}  [options.own]     The theme's breakpoint token for tabs; '' for none.
 */
function load(
	html,
	{ desktop = true, hash = '', token = '782px', own = '' } = {}
) {
	document.body.innerHTML = html;
	const { style } = document.documentElement;
	style.setProperty( '--wp--custom--nav--breakpoint', token );
	style.setProperty( '--wp--custom--tabs--breakpoint', own );
	window.history.replaceState( null, '', `/page/${ hash }` );
	window.history.replaceState.mockClear();
	wide = desktop;
	jest.resetModules();
	require( './view.js' );
}

/**
 * Crosses the breakpoint, as resizing the window does.
 *
 * @param {boolean} desktop Whether the window is now at or above the breakpoint.
 */
function resize( desktop ) {
	wide = desktop;
	listeners.forEach( ( listener ) => listener( { matches: wide } ) );
}

const roots = () => [ ...document.querySelectorAll( '.corex-tabs' ) ];
const tabsOf = ( root ) => [
	...root.querySelectorAll( ':scope > [role="tablist"] > [role="tab"]' ),
];
const sectionsOf = ( root ) => [
	...root.querySelectorAll( ':scope > .corex-tabs__section' ),
];
const panelOf = ( section ) =>
	section.querySelector( ':scope > .corex-tabs__panel' );
const shown = ( root ) =>
	sectionsOf( root ).map(
		( section ) => ! section.hidden && ! panelOf( section ).hidden
	);
const press = ( element, key ) =>
	element.dispatchEvent(
		new window.KeyboardEvent( 'keydown', { key, bubbles: true } )
	);

beforeEach( () => {
	listeners = [];
	movements = [];
	document.documentElement.getAnimations = () => movements;
	window.matchMedia = jest.fn( ( media ) => {
		query = media;

		return {
			get matches() {
				return wide;
			},
			addEventListener: ( _type, listener ) => listeners.push( listener ),
		};
	} );
	window.history.replaceState = jest.fn(
		window.history.replaceState.bind( window.history )
	);
	window.HTMLElement.prototype.scrollIntoView = jest.fn();
} );

afterEach( () => {
	document.body.innerHTML = '';
	document.documentElement.removeAttribute( 'style' );
} );

test( 'FR-034a: once the tabs are drawn the page waits no longer, and an animation of the site on its root goes on', () => {
	const drawn = [];
	const movement = ( animationName ) => ( {
		animationName,
		cancel: jest.fn( () => drawn.push( tabsOf( roots()[ 1 ] ).length ) ),
	} );
	const [ wait, own ] = [
		movement( 'corex-wait' ),
		movement( 'site-fade' ),
	];
	movements = [ wait, own ];
	load( tabsHtml( THREE ) + tabsHtml( [ [ 'One', 'one' ] ] ) );

	expect( drawn ).toEqual( [ 1 ] );
	expect( wait.cancel ).toHaveBeenCalledTimes( 1 );
	expect( own.cancel ).not.toHaveBeenCalled();
} );

describe( 'criterion 2: a tab list, each tab with its state, each panel named by its tab', () => {
	test( 'one tablist before the panels; three tabs, the first selected; each panel a tabpanel named by its tab', () => {
		load( tabsHtml( THREE ) );
		const [ root ] = roots();
		const tabs = tabsOf( root );

		expect( root.querySelectorAll( '[role="tablist"]' ) ).toHaveLength( 1 );
		expect( root.firstElementChild.getAttribute( 'role' ) ).toBe(
			'tablist'
		);
		expect( tabs.map( ( tab ) => tab.textContent ) ).toEqual( [
			'Overview',
			'Pricing',
			'FAQ',
		] );
		expect(
			tabs.map( ( tab ) => tab.getAttribute( 'aria-selected' ) )
		).toEqual( [ 'true', 'false', 'false' ] );
		expect( tabs.every( ( tab ) => tab.tagName === 'BUTTON' ) ).toBe(
			true
		);
		sectionsOf( root ).forEach( ( section, index ) => {
			const panel = panelOf( section );
			expect( panel.getAttribute( 'role' ) ).toBe( 'tabpanel' );
			expect( tabs[ index ].getAttribute( 'aria-controls' ) ).toBe(
				panel.id
			);
			expect(
				document.getElementById(
					panel.getAttribute( 'aria-labelledby' )
				)
			).toBe( tabs[ index ] );
		} );
		expect( shown( root ) ).toEqual( [ true, false, false ] );
		expect( root.querySelectorAll( 'input' ) ).toHaveLength( 0 );
		expect( root.classList.contains( 'is-tabs' ) ).toBe( true );
	} );

	test( 'a tab keeps the inline markup of its label', () => {
		load( tabsHtml( [ [ 'Our <strong>plans</strong>', 'plans' ] ] ) );

		expect( tabsOf( roots()[ 0 ] )[ 0 ].innerHTML ).toBe(
			'Our <strong>plans</strong>'
		);
	} );
} );

describe( 'criterion 3: the keyboard', () => {
	test( 'roving tabindex: only the selected tab is in the tab order', () => {
		load( tabsHtml( THREE ) );

		expect( tabsOf( roots()[ 0 ] ).map( ( tab ) => tab.tabIndex ) ).toEqual(
			[ 0, -1, -1 ]
		);
	} );

	test( 'Right, Right, Home, End move focus and selection: second, third, first, third', () => {
		load( tabsHtml( THREE ) );
		const [ root ] = roots();
		const tabs = tabsOf( root );
		const steps = [];
		tabs[ 0 ].focus();

		[ 'ArrowRight', 'ArrowRight', 'Home', 'End' ].forEach( ( key ) => {
			press( document.activeElement, key );
			steps.push( [
				tabs.indexOf( document.activeElement ),
				tabs.findIndex(
					( tab ) => tab.getAttribute( 'aria-selected' ) === 'true'
				),
			] );
		} );

		expect( steps ).toEqual( [
			[ 1, 1 ],
			[ 2, 2 ],
			[ 0, 0 ],
			[ 2, 2 ],
		] );
		expect( shown( root ) ).toEqual( [ false, false, true ] );
		expect( tabs.map( ( tab ) => tab.tabIndex ) ).toEqual( [ -1, -1, 0 ] );
	} );

	test( 'Right from the last tab goes to the first, Left from the first to the last', () => {
		load( tabsHtml( THREE ) );
		const tabs = tabsOf( roots()[ 0 ] );
		tabs[ 0 ].focus();

		press( tabs[ 0 ], 'ArrowLeft' );
		expect( document.activeElement ).toBe( tabs[ 2 ] );
		press( tabs[ 2 ], 'ArrowRight' );
		expect( document.activeElement ).toBe( tabs[ 0 ] );
	} );

	test( 'right to left, Left moves forward and Right back', () => {
		load(
			tabsHtml(
				[
					[ 'نظرة عامة', 'نظرة-عامة' ],
					[ 'الأسعار', 'الأسعار' ],
					[ 'الأسئلة', 'الأسئلة' ],
				],
				'rtl'
			)
		);
		const tabs = tabsOf( roots()[ 0 ] );
		tabs[ 0 ].focus();

		press( tabs[ 0 ], 'ArrowLeft' );
		expect( document.activeElement ).toBe( tabs[ 1 ] );
		press( tabs[ 1 ], 'ArrowRight' );
		expect( document.activeElement ).toBe( tabs[ 0 ] );
	} );

	test( 'a panel with nothing to focus is a stop of its own, so Tab moves from the tab into it; one with a link is not', () => {
		load( tabsHtml( THREE ) );
		const panels = sectionsOf( roots()[ 0 ] ).map( panelOf );

		expect( panels[ 0 ].tabIndex ).toBe( 0 );
		expect( panels[ 1 ].hasAttribute( 'tabindex' ) ).toBe( false );
	} );

	test( 'other keys do nothing', () => {
		load( tabsHtml( THREE ) );
		const tabs = tabsOf( roots()[ 0 ] );
		tabs[ 0 ].focus();

		press( tabs[ 0 ], 'ArrowDown' );
		expect( document.activeElement ).toBe( tabs[ 0 ] );
		expect( tabs[ 0 ].getAttribute( 'aria-selected' ) ).toBe( 'true' );
	} );
} );

describe( 'criterion 4: each tab has a stable address fragment', () => {
	test( 'a fragment on load opens its tab and brings it into view, the panels above it now closed', () => {
		load( tabsHtml( THREE ), { hash: '#pricing' } );

		expect( shown( roots()[ 0 ] ) ).toEqual( [ false, true, false ] );
		expect(
			tabsOf( roots()[ 0 ] )[ 1 ].getAttribute( 'aria-selected' )
		).toBe( 'true' );
		expect(
			window.HTMLElement.prototype.scrollIntoView
		).toHaveBeenCalled();
	} );

	test( 'with no fragment on load, nothing is scrolled', () => {
		load( tabsHtml( THREE ) );

		expect(
			window.HTMLElement.prototype.scrollIntoView
		).not.toHaveBeenCalled();
	} );

	test( 'an Arabic fragment, as the address encodes it, opens its tab', () => {
		load(
			tabsHtml( [
				[ 'نظرة عامة', 'نظرة-عامة' ],
				[ 'الأسعار', 'الأسعار' ],
			] ),
			{ hash: `#${ encodeURIComponent( 'الأسعار' ) }` }
		);

		expect( shown( roots()[ 0 ] ) ).toEqual( [ false, true ] );
	} );

	test( 'choosing a tab replaces the address, adding no history step', () => {
		load( tabsHtml( THREE ) );
		tabsOf( roots()[ 0 ] )[ 2 ].click();

		expect( window.history.replaceState ).toHaveBeenLastCalledWith(
			window.history.state,
			'',
			expect.stringMatching( /#faq$/ )
		);
		expect( window.location.hash ).toBe( '#faq' );
		expect( shown( roots()[ 0 ] ) ).toEqual( [ false, false, true ] );
	} );

	test( 'loading the page does not touch the address', () => {
		load( tabsHtml( THREE ) );

		expect( window.history.replaceState ).not.toHaveBeenCalled();
	} );

	test( 'a link to a fragment followed later opens its tab and brings it into view', () => {
		load( tabsHtml( THREE ) );
		window.location.hash = '#faq';
		window.dispatchEvent( new window.HashChangeEvent( 'hashchange' ) );

		expect( shown( roots()[ 0 ] ) ).toEqual( [ false, false, true ] );
		expect(
			window.HTMLElement.prototype.scrollIntoView
		).toHaveBeenCalled();
	} );

	test( 'a fragment of an element inside a panel opens that panel', () => {
		load(
			tabsHtml( [
				[ 'Overview', 'overview' ],
				[ 'FAQ', 'faq', '<h3 id="refunds">Refunds</h3>' ],
			] ),
			{ hash: '#refunds' }
		);

		expect( shown( roots()[ 0 ] ) ).toEqual( [ false, true ] );
	} );
} );

describe( 'criterion 10, FR-045: the tab set to open when the page loads', () => {
	const asking = ( ...indexes ) =>
		THREE.map( ( [ label, id, panel = '<p>Text</p>' ], index ) => [
			label,
			id,
			panel,
			indexes.includes( index ),
		] );
	const tabsState = ( root ) =>
		tabsOf( root ).map( ( tab ) => [
			tab.getAttribute( 'aria-selected' ),
			tab.tabIndex,
		] );

	test.each( [
		[ 'none asks: the first', [], 0 ],
		[ 'one asks', [ 2 ], 2 ],
		[ 'several ask, as after a copy: the first of them', [ 1, 2 ], 1 ],
	] )( '%s', ( _, indexes, chosen ) => {
		load( tabsHtml( asking( ...indexes ) ) );
		const [ root ] = roots();
		const expected = THREE.map( ( _tab, index ) => index === chosen );

		expect( shown( root ) ).toEqual( expected );
		expect( tabsState( root ) ).toEqual(
			expected.map( ( is ) => [ String( is ), is ? 0 : -1 ] )
		);
	} );

	test( 'opening it leaves the address, the focus and the scroll as they were', () => {
		load( tabsHtml( asking( 2 ) ) );

		expect( window.history.replaceState ).not.toHaveBeenCalled();
		expect( window.location.hash ).toBe( '' );
		expect( document.activeElement ).toBe( document.body );
		expect(
			window.HTMLElement.prototype.scrollIntoView
		).not.toHaveBeenCalled();
	} );

	test.each( [
		[ 'a tab', '#overview' ],
		[ 'something inside one', '#inside-overview' ],
	] )( 'an address that names %s wins', ( _, hash ) => {
		const tabs = asking( 2 );
		tabs[ 0 ][ 2 ] = '<h3 id="inside-overview">Inside</h3>';
		load( tabsHtml( tabs ), { hash } );

		expect( shown( roots()[ 0 ] ) ).toEqual( [ true, false, false ] );
	} );

	test( 'an address that names nothing here leaves it open', () => {
		load( tabsHtml( asking( 1 ) ) + '<p id="below">Below</p>', {
			hash: '#below',
		} );

		expect( shown( roots()[ 0 ] ) ).toEqual( [ false, true, false ] );
	} );

	test( 'an address changed on the open page to one with no tab changes nothing, as today', () => {
		load( tabsHtml( asking( 1 ) ) );
		tabsOf( roots()[ 0 ] )[ 2 ].click();
		window.history.replaceState( null, '', '/page/' );
		window.dispatchEvent( new window.HashChangeEvent( 'hashchange' ) );

		expect( shown( roots()[ 0 ] ) ).toEqual( [ false, false, true ] );
	} );

	test( 'below the breakpoint it is the open section, and crossing keeps it, both ways', () => {
		load( tabsHtml( asking( 1 ) ), { desktop: false } );
		const [ root ] = roots();
		const expanded = () =>
			sectionsOf( root ).map( ( section ) =>
				section
					.querySelector( 'button' )
					.getAttribute( 'aria-expanded' )
			);

		expect( shown( root ) ).toEqual( [ false, true, false ] );
		expect( expanded() ).toEqual( [ 'false', 'true', 'false' ] );
		resize( true );
		expect( shown( root ) ).toEqual( [ false, true, false ] );
		resize( false );
		expect( expanded() ).toEqual( [ 'false', 'true', 'false' ] );
	} );

	describe( 'on a wide page whose list does not fit', () => {
		let observers;
		let place;

		// Each tab is as wide as the list, one after another, once the place they are in is drawn.
		function rectOf() {
			const index = [ ...this.parentElement.children ].indexOf( this );
			const isTab = this.matches( '[role="tab"]' );
			const list = document.querySelector( '[role="tablist"]' );
			const left = isTab ? index * place - ( list?.scrollLeft ?? 0 ) : 0;

			return { left, right: left + place, width: place };
		}

		beforeEach( () => {
			observers = [];
			place = 0;
			window.ResizeObserver = class {
				constructor( callback ) {
					observers.push( callback );
				}
				observe() {}
			};
			jest.spyOn(
				window.HTMLElement.prototype,
				'getBoundingClientRect'
			).mockImplementation( rectOf );
		} );

		afterEach( () => {
			jest.restoreAllMocks();
			delete window.ResizeObserver;
		} );

		const open = () => {
			place = 100;
			observers.forEach( ( callback ) => callback() );

			return document.querySelector( '[role="tablist"]' ).scrollLeft;
		};

		test( 'it is brought into view when its place opens, or a late font moves it', () => {
			load( tabsHtml( asking( 2 ) ) );

			expect( open() ).toBe( 200 );
		} );

		test( 'the one brought into view is the chosen one, once a person has chosen another', () => {
			load( tabsHtml( asking( 2 ) ) );
			document.querySelectorAll( '[role="tab"]' )[ 1 ].click();

			expect( open() ).toBe( 100 );
		} );

		test( 'a list that a person has scrolled stays where they left it', () => {
			load( tabsHtml( asking( 2 ) ) );
			open();
			const list = document.querySelector( '[role="tablist"]' );
			Object.defineProperties( list, {
				scrollWidth: { value: 300 },
				clientWidth: { value: 100 },
			} );
			list.scrollLeft = 30;

			expect( open() ).toBe( 30 );
		} );

		test( 'FR-047: with none set, nothing is watched', () => {
			load( tabsHtml( THREE ) );

			expect( observers ).toEqual( [] );
		} );

		test( 'below the breakpoint its list, which is not drawn, is left alone', () => {
			load( tabsHtml( asking( 2 ) ), { desktop: false } );

			expect( open() ).toBe( 0 );
		} );
	} );

	test( 'tabs inside a panel answer for themselves: they do not open their holder, nor it them', () => {
		const inner = ( ...asks ) =>
			tabsHtml( [
				[ 'Monthly', 'monthly', '', asks.includes( 0 ) ],
				[ 'Yearly', 'yearly', '', asks.includes( 1 ) ],
			] );
		load(
			tabsHtml( [
				[ 'Overview', 'overview' ],
				[ 'Pricing', 'pricing', inner( 1 ) ],
			] )
		);
		expect( roots().map( shown ) ).toEqual( [
			[ true, false ],
			[ false, true ],
		] );

		load(
			tabsHtml( [
				[ 'Overview', 'overview' ],
				[ 'Pricing', 'pricing', inner(), true ],
			] )
		);
		expect( roots().map( shown ) ).toEqual( [
			[ false, true ],
			[ true, false ],
		] );
	} );
} );

describe( 'criterion 5: below the breakpoint, an accordion with one section open', () => {
	test( "the breakpoint is the theme's navigation token", () => {
		load( tabsHtml( THREE ), { token: '900px' } );

		expect( query ).toBe( '(min-width: 900px)' );
	} );

	test( "a token that is not a width in px is the CoreX theme's own, and none is below WordPress's 600px", () => {
		load( tabsHtml( THREE ), { token: 'calc(1px)' } );
		expect( query ).toBe( '(min-width: 782px)' );
		load( tabsHtml( THREE ), { token: '320px' } );
		expect( query ).toBe( '(min-width: 600px)' );
	} );

	test.each( [
		[ "the tabs' own wins over the menu's", '782px', '1224px', 782 ],
		[ 'it wins when it is the wider too', '1024px', '782px', 1024 ],
		[ 'a decimal width is taken', '899.5px', '1224px', 899.5 ],
		[ "one under 600px is WordPress's 600px", '320px', '1224px', 600 ],
		[ "zero is a width too: WordPress's 600px", '0px', '1224px', 600 ],
		[ "one in em is not read: the menu's", '64em', '1224px', 1224 ],
		[ "a bare number is not read: the menu's", '782', '1224px', 1224 ],
		[ "without one, the menu's", '', '1224px', 1224 ],
		[ "neither can be read: CoreX's 782px", '64em', '80em', 782 ],
		[ "neither is set: CoreX's 782px", '', '', 782 ],
	] )(
		'FR-046: tabs can have a breakpoint of their own; %s',
		( _, own, token, width ) => {
			load( tabsHtml( THREE ), { own, token } );

			expect( query ).toBe( `(min-width: ${ width }px)` );
		}
	);

	test( 'the titles are buttons that open and close their panels, the first open, the tab list hidden', () => {
		load( tabsHtml( THREE ), { desktop: false } );
		const [ root ] = roots();
		const toggles = sectionsOf( root ).map( ( section ) =>
			section.querySelector( ':scope > .corex-tabs__title > button' )
		);

		expect( root.classList.contains( 'is-accordion' ) ).toBe( true );
		expect( root.querySelector( '[role="tablist"]' ).hidden ).toBe( true );
		expect( toggles.map( ( toggle ) => toggle.textContent ) ).toEqual( [
			'Overview',
			'Pricing',
			'FAQ',
		] );
		expect(
			toggles.map( ( toggle ) => toggle.getAttribute( 'aria-expanded' ) )
		).toEqual( [ 'true', 'false', 'false' ] );
		expect( shown( root ) ).toEqual( [ true, false, false ] );
		sectionsOf( root ).forEach( ( section, index ) => {
			expect( toggles[ index ].getAttribute( 'aria-controls' ) ).toBe(
				panelOf( section ).id
			);
			expect( panelOf( section ).hasAttribute( 'role' ) ).toBe( false );
		} );
	} );

	test( "the rows take the accordion's look: its item, its summary, its chevron", () => {
		load( tabsHtml( THREE ), { desktop: false } );
		const [ section ] = sectionsOf( roots()[ 0 ] );

		expect( section.classList.contains( 'corex-accordion__item' ) ).toBe(
			true
		);
		expect(
			section
				.querySelector( 'button' )
				.classList.contains( 'corex-accordion__summary' )
		).toBe( true );
		const icon = section.querySelector( 'svg.corex-accordion__icon' );
		expect( icon.getAttribute( 'aria-hidden' ) ).toBe( 'true' );
		expect(
			panelOf( section ).classList.contains( 'corex-accordion__content' )
		).toBe( true );
	} );

	test( 'opening one closes the other; the open one closes when pressed again', () => {
		load( tabsHtml( THREE ), { desktop: false } );
		const [ root ] = roots();
		const toggle = ( index ) =>
			sectionsOf( root )[ index ].querySelector( 'button' );

		toggle( 2 ).click();
		expect( shown( root ) ).toEqual( [ false, false, true ] );
		expect( window.location.hash ).toBe( '#faq' );
		toggle( 2 ).click();
		expect( shown( root ) ).toEqual( [ false, false, false ] );
		expect( toggle( 2 ).getAttribute( 'aria-expanded' ) ).toBe( 'false' );
	} );

	test( 'crossing the breakpoint keeps the chosen section open, both ways', () => {
		load( tabsHtml( THREE ) );
		const [ root ] = roots();
		tabsOf( root )[ 1 ].click();

		resize( false );
		expect( root.classList.contains( 'is-accordion' ) ).toBe( true );
		expect( shown( root ) ).toEqual( [ false, true, false ] );
		expect( sectionsOf( root )[ 0 ].hidden ).toBe( false );

		sectionsOf( root )[ 2 ].querySelector( 'button' ).click();
		resize( true );
		expect( root.classList.contains( 'is-tabs' ) ).toBe( true );
		expect( shown( root ) ).toEqual( [ false, false, true ] );
		expect(
			sectionsOf( root )[ 0 ].classList.contains(
				'corex-accordion__item'
			)
		).toBe( false );
	} );
} );

describe( 'criterion 7: two tab blocks, and tabs inside a tab, work independently', () => {
	test( 'choosing in one leaves the other as it was', () => {
		load(
			tabsHtml( THREE ) +
				tabsHtml( [
					[ 'One', 'one' ],
					[ 'Two', 'two' ],
				] )
		);
		const [ first, second ] = roots();
		tabsOf( second )[ 1 ].click();

		expect( shown( first ) ).toEqual( [ true, false, false ] );
		expect( shown( second ) ).toEqual( [ false, true ] );
	} );

	test( 'tabs nested in a tab have their own list, and a fragment inside them opens both', () => {
		const inner = tabsHtml( [
			[ 'Monthly', 'monthly' ],
			[ 'Yearly', 'yearly' ],
		] );
		load(
			tabsHtml( [
				[ 'Overview', 'overview' ],
				[ 'Pricing', 'pricing', inner ],
			] ),
			{ hash: '#yearly' }
		);
		const [ outer, nested ] = roots();

		expect( tabsOf( outer ) ).toHaveLength( 2 );
		expect( tabsOf( nested ) ).toHaveLength( 2 );
		expect( shown( outer ) ).toEqual( [ false, true ] );
		expect( shown( nested ) ).toEqual( [ false, true ] );
	} );
} );

describe( 'FR-039: tabs in the old shape are left as they are', () => {
	test( 'the radio inputs stay, and nothing is added', () => {
		const old =
			'<div class="corex-tabs wp-block-corex-tabs"><input type="radio" name="corex-tabs-1" id="corex-tabs-1-0" class="corex-tabs__radio" checked />' +
			'<label for="corex-tabs-1-0" class="corex-tabs__label">Overview</label><div class="corex-tabs__panel" role="tabpanel">Intro</div></div>';
		document.body.innerHTML = old;
		const before = document.body.innerHTML;
		load( old );

		expect( document.body.innerHTML ).toBe( before );
		expect( document.querySelector( '[role="tablist"]' ) ).toBeNull();
	} );
} );
