/**
 * Jest: tabs an editor kept as tabs on a phone (spec 136 slice 11b, User Story 5 criterion 11; FR-046,
 * FR-047; design D-5), over jsdom. Below the breakpoint they are the wide page's tab
 * list, its roles and its keys, on a line inside a box that scrolls; tabs without the setting are the
 * accordion, with no such box. jsdom lays nothing out, so the tests that need boxes give the elements
 * theirs. The sizes, the fade and the touch are read in a browser by `tests/e2e/tabs.spec.js`.
 */
const LABELS = [ 'One', 'Two', 'Three' ];
const WIDTH = 60;
const GAP = 24;
const VIEW = 100;

/**
 * The markup `TabsRenderer` and `TabRenderer` print.
 *
 * @param {Object} [options]
 * @param {string} [options.attributes] The root's own attributes.
 * @param {string} [options.prefix]     What this block's panel ids start with.
 * @param {string} [options.first]      What the first panel holds.
 * @param {Array}  [options.labels]     The tabs' labels.
 * @param {number} [options.open]       The tab set to open when the page loads, by its place.
 * @return {string} The tabs.
 */
function tabsHtml( {
	attributes = 'data-corex-tabs-phone="tabs"',
	prefix = '',
	first = '<p>Text</p>',
	labels = LABELS,
	open = -1,
} = {} ) {
	return `<div class="corex-tabs" ${ attributes }>${ labels
		.map(
			( label, index ) =>
				`<div class="corex-tabs__section"${
					index === open ? ' data-corex-tabs-open' : ''
				}><div class="corex-tabs__title">${ label }</div>` +
				`<div class="corex-tabs__panel" id="${ prefix }${ label.toLowerCase() }">${
					index === 0 ? first : '<p>Text</p>'
				}</div></div>`
		)
		.join( '' ) }</div>`;
}

let wide;
let listeners;
let observers;
let rtl;
// How much wider each tab has become.
let wider;

/**
 * Loads the page and runs the script once.
 *
 * @param {string}  html              The body.
 * @param {Object}  [options]
 * @param {boolean} [options.desktop] Whether the window is at or above the breakpoint.
 * @param {string}  [options.hash]    The address's fragment on load.
 */
function load( html, { desktop = false, hash = '' } = {} ) {
	document.body.innerHTML = html;
	window.history.replaceState( null, '', `/page/${ hash }` );
	wide = desktop;
	jest.resetModules();
	require( './view.js' );
}

function resize( desktop ) {
	wide = desktop;
	listeners.forEach( ( listener ) => listener( { matches: wide } ) );
}

const $ = ( selector ) => document.querySelector( selector );
const rootOf = () => $( '.corex-tabs' );
const box = () => $( '.corex-tabs__scroll' );
const line = () => $( '.corex-tabs__list' );
const tabs = () => [ ...line().children ];
const chosen = () =>
	tabs().findIndex(
		( tab ) => tab.getAttribute( 'aria-selected' ) === 'true'
	);
const press = ( key ) =>
	document.activeElement.dispatchEvent(
		new window.KeyboardEvent( 'keydown', { key, bubbles: true } )
	);
const more = () =>
	[ 'left', 'right' ].filter( ( side ) =>
		box().classList.contains( `has-more-${ side }` )
	);

/** Every element's box, as a browser would lay the line out: 60px a tab, 24px between, 100px shown. */
function rectOf() {
	const scrolled = box()?.scrollLeft ?? 0;
	const index = tabs().indexOf( this );
	if ( index === -1 ) {
		return { left: 0, right: VIEW, width: VIEW };
	}
	const width = WIDTH + wider;
	const start = index * ( width + GAP );
	const left = ( rtl ? VIEW - start - width : start ) - scrolled;

	return { left, right: left + width, width };
}

beforeEach( () => {
	document.documentElement.getAnimations = () => [];
	listeners = [];
	observers = [];
	rtl = false;
	wider = 0;
	window.matchMedia = jest.fn( ( media ) => ( {
		get matches() {
			return media.includes( 'min-width' ) && wide;
		},
		addEventListener: ( _type, listener ) =>
			media.includes( 'min-width' ) && listeners.push( listener ),
	} ) );
	window.ResizeObserver = class {
		constructor( callback ) {
			this.seen = [];
			this.callback = callback;
			observers.push( this );
		}
		observe( element ) {
			this.seen.push( element );
		}
	};
	window.HTMLElement.prototype.scrollIntoView = jest.fn();
	jest.spyOn(
		window.HTMLElement.prototype,
		'getBoundingClientRect'
	).mockImplementation( rectOf );
} );

afterEach( () => {
	jest.restoreAllMocks();
	delete window.ResizeObserver;
	document.body.innerHTML = '';
	document.documentElement.removeAttribute( 'dir' );
} );

describe( 'FR-046: below the breakpoint, the tabs of the wide page', () => {
	test( 'one tab list on a line inside a box, its panel named by its tab, and nothing of the accordion', () => {
		load( tabsHtml() );

		expect( rootOf().firstElementChild ).toBe( box() );
		expect( [ ...box().children ] ).toEqual( [ line() ] );
		expect( line().getAttribute( 'role' ) ).toBe( 'tablist' );
		expect( line().closest( '[hidden]' ) ).toBeNull();
		expect( tabs().map( ( tab ) => tab.textContent ) ).toEqual( LABELS );
		expect( rootOf().classList.contains( 'is-tabs' ) ).toBe( true );
		expect( rootOf().classList.contains( 'is-phone-tabs' ) ).toBe( true );
		expect( rootOf().classList.contains( 'is-accordion' ) ).toBe( false );
		const panel = $( '#one' );
		expect( panel.getAttribute( 'role' ) ).toBe( 'tabpanel' );
		expect( panel.getAttribute( 'aria-labelledby' ) ).toBe(
			tabs()[ 0 ].id
		);
		expect( document.querySelectorAll( '[aria-expanded]' ) ).toHaveLength(
			document.querySelectorAll( '[hidden] [aria-expanded]' ).length
		);
		expect(
			document.querySelectorAll(
				'.corex-accordion__item, .corex-accordion__content'
			)
		).toHaveLength( 0 );
	} );

	test( 'Right, End, Right and Left move the focus and the choice', () => {
		load( tabsHtml() );
		tabs()[ 0 ].focus();

		expect(
			[ 'ArrowRight', 'End', 'ArrowRight', 'ArrowLeft', 'Home' ].map(
				( key ) => {
					press( key );
					expect( tabs()[ chosen() ] ).toBe( document.activeElement );

					return chosen();
				}
			)
		).toEqual( [ 1, 2, 0, 2, 0 ] );
	} );

	test( 'right to left, Left moves forward', () => {
		document.documentElement.setAttribute( 'dir', 'rtl' );
		load( tabsHtml() );
		tabs()[ 0 ].focus();
		press( 'ArrowLeft' );

		expect( chosen() ).toBe( 1 );
	} );

	test( 'FR-045: the tab set to open when the page loads is the chosen one, in view, and an address wins over it', () => {
		load( tabsHtml( { open: 2 } ) );
		expect( chosen() ).toBe( 2 );
		expect( box().scrollLeft ).toBe( 2 * ( WIDTH + GAP ) + WIDTH - VIEW );

		load( tabsHtml( { open: 2 } ), { hash: '#two' } );
		expect( chosen() ).toBe( 1 );
	} );

	test( 'an address that names a tab opens it', () => {
		load( tabsHtml(), { hash: '#three' } );

		expect( chosen() ).toBe( 2 );
	} );
} );

describe( 'FR-047: without the setting', () => {
	test.each( [ '', 'data-corex-tabs-phone="accordion"' ] )(
		'the accordion below the breakpoint and the same tab list above it, with no box: "%s"',
		( attributes ) => {
			load( tabsHtml( { attributes } ) );
			expect( box() ).toBeNull();
			expect( rootOf().classList.contains( 'is-accordion' ) ).toBe(
				true
			);
			expect( line().hidden ).toBe( true );

			resize( true );
			expect( rootOf().firstElementChild ).toBe( line() );
			expect( rootOf().className ).toBe( 'corex-tabs is-tabs' );
		}
	);
} );

describe( 'FR-046: crossing the breakpoint', () => {
	test( 'keeps the chosen tab, the focus and the elements, both ways', () => {
		load( tabsHtml() );
		const before = tabs();
		tabs()[ 0 ].focus();
		press( 'End' );

		resize( true );
		expect( rootOf().className ).toBe( 'corex-tabs is-tabs' );
		expect( more() ).toEqual( [] );
		resize( false );
		expect( rootOf().classList.contains( 'is-phone-tabs' ) ).toBe( true );
		expect( chosen() ).toBe( 2 );
		expect( tabs() ).toEqual( before );
		expect( document.activeElement ).toBe( before[ 2 ] );
	} );
} );

describe( 'FR-046: tabs set to advance', () => {
	beforeEach( () => jest.useFakeTimers() );
	afterEach( () => jest.useRealTimers() );

	test( 'stand still on a phone, with no button and no timer; widened, they go on', () => {
		load(
			tabsHtml( {
				attributes:
					'data-corex-tabs-advance="5" data-corex-tabs-phone="tabs"',
			} )
		);
		expect( $( '.corex-play-pause' ) ).toBeNull();
		expect( jest.getTimerCount() ).toBe( 0 );
		jest.advanceTimersByTime( 60_000 );
		expect( chosen() ).toBe( 0 );
		expect( box().parentElement.className ).toBe( 'corex-tabs__bar' );
		expect( box().parentElement.hidden ).toBe( false );

		resize( true );
		expect( $( '.corex-play-pause' ) ).not.toBeNull();
		resize( false );
		expect( $( '.corex-play-pause' ) ).toBeNull();
		expect( jest.getTimerCount() ).toBe( 0 );
	} );
} );

describe( 'FR-046: the line says where there are more tabs', () => {
	test( 'at an end only while tabs are that way', () => {
		load( tabsHtml() );
		expect( more() ).toEqual( [ 'right' ] );

		box().scrollLeft = 60;
		box().dispatchEvent( new window.Event( 'scroll' ) );
		expect( more() ).toEqual( [ 'left', 'right' ] );

		box().scrollLeft = 3 * WIDTH + 2 * GAP - VIEW;
		box().dispatchEvent( new window.Event( 'scroll' ) );
		expect( more() ).toEqual( [ 'left' ] );
	} );

	test( 'right to left, the tabs still to come are at the left', () => {
		rtl = true;
		document.documentElement.setAttribute( 'dir', 'rtl' );
		load( tabsHtml() );

		expect( more() ).toEqual( [ 'left' ] );
	} );

	test( 'and not at all with one tab', () => {
		load( tabsHtml( { labels: [ 'One' ] } ) );

		expect( more() ).toEqual( [] );
	} );

	test( 'and where the chosen tab is, which the fade leaves whole', () => {
		load( tabsHtml() );
		box().scrollLeft = 20;
		box().dispatchEvent( new window.Event( 'scroll' ) );
		const style = box().style;

		expect( [
			style.getPropertyValue( '--corex-tabs-chosen-left' ),
			style.getPropertyValue( '--corex-tabs-chosen-width' ),
		] ).toEqual( [ '-20px', '60px' ] );
	} );
} );

describe( 'FR-046: the chosen tab is in view', () => {
	const inView = () => {
		const { left, right } = tabs()[ chosen() ].getBoundingClientRect();

		return left >= 0 && right <= VIEW;
	};

	test( 'by a press and by a key; only the box scrolls', () => {
		load( tabsHtml() );
		tabs()[ 1 ].click();
		expect( inView() ).toBe( true );
		tabs()[ 1 ].focus();
		press( 'End' );
		expect( inView() ).toBe( true );
		expect( [ line().scrollLeft, window.scrollX ] ).toEqual( [ 0, 0 ] );
		expect(
			window.HTMLElement.prototype.scrollIntoView
		).not.toHaveBeenCalled();
	} );

	describe( 'when the box or its line changes size: shown late, turned, a font arriving', () => {
		const end = () => 3 * ( WIDTH + wider ) + 2 * GAP - VIEW;
		const observer = () =>
			observers.find( ( one ) => one.seen.includes( box() ) );
		const setWider = ( pixels ) => {
			wider = pixels;
			// As a browser does: a scroller never stands past its end.
			box().scrollLeft = Math.min( box().scrollLeft, end() );
			observer().callback();
		};

		beforeEach( () => {
			load( tabsHtml() );
			Object.defineProperties( box(), {
				scrollWidth: { get: () => end() + VIEW },
				clientWidth: { value: VIEW },
			} );
			tabs()[ 2 ].click();
		} );

		test( 'narrower labels and then wider ones, too', () => {
			expect( observer().seen ).toContain( line() );
			for ( const pixels of [ 10, 0, 10 ] ) {
				setWider( pixels );
				expect( inView() ).toBe( true );
				expect( box().scrollLeft ).toBe( end() );
			}
		} );

		test( 'but a box that a person has scrolled stays where they left it, until they choose again', () => {
			box().scrollLeft = 20;
			setWider( 10 );
			expect( box().scrollLeft ).toBe( 20 );
			tabs()[ 2 ].click();
			expect( inView() ).toBe( true );
		} );
	} );
} );

describe( 'FR-046: a press between two labels', () => {
	const pressAt = ( clientX ) =>
		line().dispatchEvent(
			new window.MouseEvent( 'click', { bubbles: true, clientX } )
		);

	test.each( [
		[ 'nearer the first', WIDTH + 8, 0 ],
		[ 'nearer the second', WIDTH + 16, 1 ],
	] )(
		'%s chooses it, and draws no focus ring',
		( _name, clientX, wanted ) => {
			load( tabsHtml() );
			tabs()[ 1 - wanted ].click();
			box().scrollLeft = 0;
			pressAt( clientX );

			expect( chosen() ).toBe( wanted );
			expect( document.activeElement ).toBe( document.body );
		}
	);

	test( 'and past the last label, or on the wide page, chooses nothing', () => {
		load( tabsHtml() );
		pressAt( 3 * WIDTH + 2 * GAP + 5 );
		expect( chosen() ).toBe( 0 );
		resize( true );
		pressAt( WIDTH + 16 );
		expect( chosen() ).toBe( 0 );
	} );
} );

test( 'FR-046: two blocks, and an accordion inside kept tabs, each go their own way', () => {
	load(
		tabsHtml( {
			first: tabsHtml( { attributes: '', prefix: 'inner-' } ),
		} ) + tabsHtml( { prefix: 'second-' } )
	);
	const [ outer, inner, second ] = document.querySelectorAll( '.corex-tabs' );
	expect( outer.classList.contains( 'is-phone-tabs' ) ).toBe( true );
	expect( inner.classList.contains( 'is-accordion' ) ).toBe( true );
	second.querySelectorAll( '[role="tab"]' )[ 2 ].click();

	expect( chosen() ).toBe( 0 );
	expect(
		second
			.querySelectorAll( '[role="tab"]' )[ 2 ]
			.getAttribute( 'aria-selected' )
	).toBe( 'true' );
} );
