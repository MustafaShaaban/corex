/**
 * Jest: tabs that advance by themselves (spec 136 slice 6b, User Story 5 criterion 9; FR-035; design
 * D-1), over jsdom with a clock the test controls. One test per rule. The view script is loaded as the
 * page loads it; `matchMedia` answers for the breakpoint and for reduced motion, and an element has a
 * box while nothing around it is hidden. The same rules run in a browser in `tests/e2e/tabs.spec.js`.
 */

const SECONDS = 5;

const THREE = [
	[ 'Plan', 'plan' ],
	[ 'Design', 'design', '<p>Text</p><a href="/more">More</a>' ],
	[ 'Build', 'build' ],
];

/**
 * @param {Array<Array<string|boolean>>} tabs      Each tab's label, fragment and panel markup, and whether it asks to open.
 * @param {number|null}                  [seconds] The seconds, or null for tabs that do not advance.
 * @return {string} The markup `TabsRenderer` prints.
 */
function tabsHtml( tabs, seconds = SECONDS ) {
	const advance =
		seconds === null ? '' : ` data-corex-tabs-advance="${ seconds }"`;

	return `<div class="corex-tabs"${ advance }>${ tabs
		.map(
			( [ label, id, panel = '<p>Text</p>', open = false ] ) =>
				`<div class="corex-tabs__section"${
					open ? ' data-corex-tabs-open' : ''
				}><div class="corex-tabs__title">${ label }</div>` +
				`<div class="corex-tabs__panel" id="${ id }">${ panel }</div></div>`
		)
		.join( '' ) }</div>`;
}

let wide;
let reduced;
let hidden;
let changes;
let resizes;

/**
 * Loads the page and runs the script once.
 *
 * @param {string} html      The body.
 * @param {string} [address] The address's fragment on load.
 */
function load( html, address = '' ) {
	document.body.innerHTML = html;
	window.history.replaceState( null, '', `/page/${ address }` );
	window.history.replaceState.mockClear();
	jest.resetModules();
	require( './view.js' );
}

const change = () => changes.forEach( ( listener ) => listener( {} ) );

function resize( desktop ) {
	wide = desktop;
	changes.forEach( ( listener ) => listener( { matches: wide } ) );
}

const pass = ( seconds ) => jest.advanceTimersByTime( seconds * 1000 );
const root = ( index = 0 ) =>
	document.querySelectorAll( '.corex-tabs' )[ index ];
const tabsOf = ( block ) =>
	[ ...block.querySelectorAll( '[role="tab"]' ) ].filter(
		( tab ) => tab.closest( '.corex-tabs' ) === block
	);
const chosen = ( block = root() ) =>
	tabsOf( block ).findIndex(
		( tab ) => tab.getAttribute( 'aria-selected' ) === 'true'
	);
const button = ( block = root() ) =>
	block.querySelector( ':scope > .corex-tabs__bar > .corex-play-pause' );
const point = ( type, element = root() ) =>
	element.dispatchEvent( new window.Event( type ) );

beforeEach( () => {
	document.documentElement.getAnimations = () => [];
	wide = true;
	reduced = false;
	hidden = false;
	changes = [];
	resizes = [];
	jest.useFakeTimers();
	window.matchMedia = ( query ) => ( {
		get matches() {
			return query.includes( 'reduced-motion' ) ? reduced : wide;
		},
		addEventListener: ( _type, listener ) => changes.push( listener ),
	} );
	window.ResizeObserver = class {
		constructor( callback ) {
			resizes.push( callback );
		}
		observe() {}
	};
	jest.spyOn( document, 'hidden', 'get' ).mockImplementation( () => hidden );
	jest.spyOn( window.Element.prototype, 'getClientRects' ).mockImplementation(
		function () {
			return this.isConnected && ! this.closest( '[hidden]' )
				? [ {} ]
				: [];
		}
	);
	jest.spyOn( window.history, 'replaceState' );
	window.HTMLElement.prototype.scrollIntoView = jest.fn();
	window.scrollTo = jest.fn();
} );

afterEach( () => {
	jest.clearAllTimers();
	jest.useRealTimers();
	jest.restoreAllMocks();
	delete window.ResizeObserver;
	document.body.innerHTML = '';
} );

describe( 'it moves', () => {
	test( 'to the next tab after the set seconds, and from the last to the first', () => {
		load( tabsHtml( THREE ) );
		const seen = [ chosen() ];
		pass( SECONDS - 0.1 );
		seen.push( chosen() );
		pass( 0.1 );
		seen.push( chosen() );
		pass( SECONDS );
		seen.push( chosen() );
		pass( SECONDS );
		seen.push( chosen() );

		expect( seen ).toEqual( [ 0, 0, 1, 2, 0 ] );
		expect(
			[ ...root().querySelectorAll( '.corex-tabs__section' ) ].map(
				( section ) => section.hidden
			)
		).toEqual( [ false, true, true ] );
	} );

	test( 'FR-045: from the tab set to open when the page loads, and round from there', () => {
		load(
			tabsHtml( [
				[ 'Plan', 'plan' ],
				[ 'Design', 'design', '<p>Text</p>', true ],
				[ 'Build', 'build' ],
			] )
		);
		const seen = [ chosen() ];
		for ( let step = 0; step < 3; step++ ) {
			pass( SECONDS );
			seen.push( chosen() );
		}

		expect( seen ).toEqual( [ 1, 2, 0, 1 ] );
	} );

	test( 'only when the page says so: without the attribute nothing moves, and the markup has no bar and no button', () => {
		load( tabsHtml( THREE, null ) );
		pass( 60 );

		expect( chosen() ).toBe( 0 );
		expect( root().querySelector( 'button.corex-play-pause' ) ).toBeNull();
		expect( root().firstElementChild.getAttribute( 'role' ) ).toBe(
			'tablist'
		);
		expect( jest.getTimerCount() ).toBe( 0 );
	} );

	test( 'and never changes the address, moves the focus, or scrolls the page', () => {
		load( tabsHtml( THREE ) + '<a id="outside" href="/x">Outside</a>' );
		document.getElementById( 'outside' ).focus();
		pass( SECONDS * 4 );

		expect( chosen() ).toBe( 1 );
		expect( window.history.replaceState ).not.toHaveBeenCalled();
		expect( window.location.hash ).toBe( '' );
		expect( document.activeElement.id ).toBe( 'outside' );
		expect(
			window.HTMLElement.prototype.scrollIntoView
		).not.toHaveBeenCalled();
		expect( window.scrollTo ).not.toHaveBeenCalled();
	} );
} );

describe( 'the button', () => {
	test( 'comes before the tab list, says Pause, and is named for the tabs', () => {
		load( tabsHtml( THREE ) );
		const bar = root().firstElementChild;

		expect( bar.className ).toBe( 'corex-tabs__bar' );
		expect( bar.firstElementChild ).toBe( button() );
		expect( bar.lastElementChild.getAttribute( 'role' ) ).toBe( 'tablist' );
		expect( button().textContent ).toBe( 'Pause' );
		expect( button().getAttribute( 'aria-label' ) ).toBe(
			'Pause the tabs'
		);
	} );

	test( 'Pause stops it for good on the tab it reached, and becomes Play with the focus kept', () => {
		load( tabsHtml( THREE ) );
		pass( SECONDS );
		button().focus();
		button().click();
		pass( 60 );

		expect( chosen() ).toBe( 1 );
		expect( button().textContent ).toBe( 'Play' );
		expect( button().getAttribute( 'aria-label' ) ).toBe( 'Play the tabs' );
		expect( document.activeElement ).toBe( button() );
		expect( jest.getTimerCount() ).toBe( 0 );
	} );

	test( 'Play starts it again: the next tab comes after the set seconds, with the focus still on the button', () => {
		load( tabsHtml( THREE ) );
		button().focus();
		button().click();
		pass( 60 );
		button().click();

		expect( chosen() ).toBe( 0 );
		expect( button().textContent ).toBe( 'Pause' );
		pass( SECONDS - 0.1 );
		expect( chosen() ).toBe( 0 );
		pass( 0.1 );
		expect( chosen() ).toBe( 1 );
		expect( document.activeElement ).toBe( button() );
	} );
} );

describe( 'it is held, and the button keeps saying Pause', () => {
	/**
	 * Holds the tabs a second before they would move on, for a minute, then releases them.
	 *
	 * @param {() => void} hold    What holds them.
	 * @param {() => void} release What releases them.
	 * @return {Object} What was seen while held, just before a full interval after it, and at its end.
	 */
	const holdFor = ( hold, release ) => {
		load( tabsHtml( THREE ) );
		pass( SECONDS - 1 );
		hold();
		pass( 60 );
		const held = [ chosen(), button().textContent, jest.getTimerCount() ];
		release();
		pass( SECONDS - 0.1 );
		const before = chosen();
		pass( 0.1 );

		return { held, before, after: chosen() };
	};
	const HELD_THEN_ON = { held: [ 0, 'Pause', 0 ], before: 0, after: 1 };

	test( 'while the pointer is inside the block', () => {
		expect(
			holdFor(
				() => point( 'pointerenter' ),
				() => point( 'pointerleave' )
			)
		).toEqual( HELD_THEN_ON );
	} );

	test( 'while the focus is inside the block', () => {
		expect(
			holdFor(
				() => tabsOf( root() )[ 0 ].focus(),
				() => tabsOf( root() )[ 0 ].blur()
			)
		).toEqual( HELD_THEN_ON );
	} );

	test( 'while the page is hidden', () => {
		const show = ( value ) => {
			hidden = value;
			document.dispatchEvent( new window.Event( 'visibilitychange' ) );
		};
		expect(
			holdFor(
				() => show( true ),
				() => show( false )
			)
		).toEqual( HELD_THEN_ON );
	} );

	test( 'while the block has no box, as in a tab not chosen', () => {
		const show = ( value ) => {
			document.getElementById( 'around' ).hidden = ! value;
			resizes.forEach( ( callback ) => callback() );
		};
		load( `<div id="around">${ tabsHtml( THREE ) }</div>` );
		show( false );
		pass( 60 );
		expect( chosen() ).toBe( 0 );
		expect( jest.getTimerCount() ).toBe( 0 );

		show( true );
		pass( SECONDS - 0.1 );
		expect( chosen() ).toBe( 0 );
		pass( 0.1 );
		expect( chosen() ).toBe( 1 );
	} );

	test( 'while the block is in a closed <details>, which keeps its box', () => {
		let open = false;
		window.Element.prototype.checkVisibility = () => open;
		load( tabsHtml( THREE ) );
		pass( 60 );
		const closed = [ chosen(), jest.getTimerCount() ];
		open = true;
		document.body.dispatchEvent( new window.Event( 'toggle' ) );
		pass( SECONDS );
		delete window.Element.prototype.checkVisibility;

		expect( closed ).toEqual( [ 0, 0 ] );
		expect( chosen() ).toBe( 1 );
	} );

	test.each( [
		[ 'the page takes the focus back', () => window ],
		[ 'something outside takes it', () => document.body ],
	] )(
		'while the focus is in a frame, of which the block hears nothing; released when %s',
		( _name, where ) => {
			load( tabsHtml( THREE ) );
			let focused = document.getElementById( 'plan' );
			jest.spyOn( document, 'activeElement', 'get' ).mockImplementation(
				() => focused
			);
			pass( 60 );
			const held = [
				chosen(),
				button().textContent,
				jest.getTimerCount(),
			];
			focused = document.body;
			where().dispatchEvent(
				new window.Event( where() === window ? 'focus' : 'focusin', {
					bubbles: where() !== window,
				} )
			);
			pass( SECONDS - 0.1 );
			const before = chosen();
			pass( 0.1 );

			expect( held ).toEqual( [ 0, 'Pause', 0 ] );
			expect( [ before, chosen() ] ).toEqual( [ 0, 1 ] );
		}
	);

	test( 'by the pointer even when the focus has left', () => {
		load( tabsHtml( THREE ) );
		tabsOf( root() )[ 0 ].focus();
		point( 'pointerenter' );
		tabsOf( root() )[ 0 ].blur();
		pass( 60 );
		expect( chosen() ).toBe( 0 );
	} );

	test( 'but the focus on the button itself does not hold it, nor start the seconds again', () => {
		load( tabsHtml( THREE ) );
		pass( SECONDS - 1 );
		button().focus();
		pass( 1 );

		expect( chosen() ).toBe( 1 );
	} );
} );

describe( 'a person who chooses a tab stops it for good, and the button becomes Play', () => {
	/**
	 * @return {Array} The button's word, and a minute after everything lets go, the tab shown and the
	 *                 timers left.
	 */
	const aMinuteLater = () => {
		const word = button().textContent;
		point( 'pointerleave' );
		document.activeElement.blur();
		pass( 60 );

		return [ word, chosen(), jest.getTimerCount() ];
	};

	test( 'by the pointer', () => {
		load( tabsHtml( THREE ) );
		tabsOf( root() )[ 2 ].click();
		expect( window.location.hash ).toBe( '#build' );
		expect( aMinuteLater() ).toEqual( [ 'Play', 2, 0 ] );
	} );

	test( 'by the keyboard', () => {
		load( tabsHtml( THREE ) );
		tabsOf( root() )[ 0 ].focus();
		tabsOf( root() )[ 0 ].dispatchEvent(
			new window.KeyboardEvent( 'keydown', {
				key: 'ArrowRight',
				bubbles: true,
			} )
		);
		expect( aMinuteLater() ).toEqual( [ 'Play', 1, 0 ] );
	} );

	test( 'by the address the page was opened with', () => {
		load( tabsHtml( THREE ), '#design' );
		expect( aMinuteLater() ).toEqual( [ 'Play', 1, 0 ] );
	} );

	test( 'by a link followed later', () => {
		load( tabsHtml( THREE ) );
		window.location.hash = '#build';
		window.dispatchEvent( new window.HashChangeEvent( 'hashchange' ) );
		expect( aMinuteLater() ).toEqual( [ 'Play', 2, 0 ] );
	} );

	test( 'by a link to the fragment the address already has, which changes no address', () => {
		load(
			tabsHtml( THREE ) + '<a id="link" href="#design">Design</a>',
			'#design'
		);
		button().click();
		pass( SECONDS );
		expect( chosen() ).toBe( 2 );
		document.getElementById( 'link' ).click();

		expect( aMinuteLater() ).toEqual( [ 'Play', 1, 0 ] );
	} );

	test.each( [
		[ 'with Ctrl, to a new tab', '', { ctrlKey: true } ],
		[ 'with Command, to a new tab', '', { metaKey: true } ],
		[ 'with Shift, to a new window', '', { shiftKey: true } ],
		[ 'with Alt, to a download', '', { altKey: true } ],
		[ 'that opens elsewhere', 'target="_blank"', {} ],
		[ 'that is a download', 'download', {} ],
		[ 'whose press the page has taken', 'data-taken', {} ],
	] )( 'but not by a press on that link %s', ( _name, attributes, keys ) => {
		load(
			tabsHtml( THREE ) +
				`<a id="link" href="#design" ${ attributes }>Design</a>`,
			'#design'
		);
		button().click();
		pass( SECONDS );
		const link = document.getElementById( 'link' );
		link.addEventListener( 'click', ( event ) => {
			if ( link.hasAttribute( 'data-taken' ) ) {
				event.preventDefault();
			}
		} );
		link.dispatchEvent(
			new window.MouseEvent( 'click', {
				bubbles: true,
				cancelable: true,
				...keys,
			} )
		);

		expect( chosen() ).toBe( 2 );
		expect( button().textContent ).toBe( 'Pause' );
	} );

	test( 'and by the same link that names its own window', () => {
		load(
			tabsHtml( THREE ) +
				'<a id="link" href="#design" target="_self">Design</a>',
			'#design'
		);
		button().click();
		pass( SECONDS );
		document.getElementById( 'link' ).click();

		expect( aMinuteLater() ).toEqual( [ 'Play', 1, 0 ] );
	} );

	test( 'a fragment of something outside the block does not stop it', () => {
		load(
			tabsHtml( THREE ) + '<p id="elsewhere">Elsewhere</p>',
			'#elsewhere'
		);
		pass( SECONDS );

		expect( chosen() ).toBe( 1 );
	} );
} );

describe( 'it never runs, and no button is drawn', () => {
	/**
	 * @return {Array} The button, and a minute later, the tab shown and the timers left.
	 */
	const aMinuteLater = () => {
		pass( 60 );

		return [ button(), chosen(), jest.getTimerCount() ];
	};
	const STILL = [ null, 0, 0 ];

	test( 'under reduced motion', () => {
		reduced = true;
		load( tabsHtml( THREE ) );
		expect( aMinuteLater() ).toEqual( STILL );
		expect( root().querySelector( '[role="tablist"]' ).hidden ).toBe(
			false
		);
	} );

	test( 'when reduced motion is asked for while the page is open; turned off again, it goes on', () => {
		load( tabsHtml( THREE ) );
		pass( SECONDS - 1 );
		reduced = true;
		change();
		expect( aMinuteLater() ).toEqual( STILL );

		reduced = false;
		change();
		expect( button().textContent ).toBe( 'Pause' );
		pass( SECONDS );
		expect( chosen() ).toBe( 1 );
	} );

	test( 'below the breakpoint, where the row is not drawn either', () => {
		wide = false;
		load( tabsHtml( THREE ) );
		expect( aMinuteLater() ).toEqual( STILL );
		expect( root().querySelector( '.corex-tabs__bar' ).hidden ).toBe(
			true
		);
	} );

	test( 'with fewer than two tabs', () => {
		load( tabsHtml( [ [ 'Plan', 'plan' ] ] ) );
		expect( aMinuteLater() ).toEqual( STILL );
	} );
} );

describe( 'widened again', () => {
	test( 'the button says Pause when the tabs were advancing, and they go on', () => {
		load( tabsHtml( THREE ) );
		resize( false );
		expect( button() ).toBeNull();
		pass( 60 );
		expect( jest.getTimerCount() ).toBe( 0 );

		resize( true );
		expect( button().textContent ).toBe( 'Pause' );
		expect( root().querySelector( '.corex-tabs__bar' ).hidden ).toBe(
			false
		);
		pass( SECONDS );
		expect( chosen() ).toBe( 1 );
	} );

	test( 'it says Play when a person had stopped them', () => {
		load( tabsHtml( THREE ) );
		button().click();
		resize( false );
		resize( true );

		expect( button().textContent ).toBe( 'Play' );
		pass( 60 );
		expect( chosen() ).toBe( 0 );
	} );

	test( 'it says Play when a person opened a section on the narrow page', () => {
		wide = false;
		load( tabsHtml( THREE ) );
		root().querySelectorAll( '.corex-tabs__title > button' )[ 2 ].click();
		resize( true );

		expect( button().textContent ).toBe( 'Play' );
		expect( chosen() ).toBe( 2 );
	} );
} );

describe( 'each block on its own', () => {
	test( 'two blocks: stopping one leaves the other moving, at its own pace', () => {
		load(
			tabsHtml( THREE ) +
				tabsHtml(
					[
						[ 'One', 'one' ],
						[ 'Two', 'two' ],
					],
					8
				)
		);
		button( root( 0 ) ).click();
		pass( 8 );

		expect( chosen( root( 0 ) ) ).toBe( 0 );
		expect( chosen( root( 1 ) ) ).toBe( 1 );
		expect( button( root( 1 ) ).textContent ).toBe( 'Pause' );
	} );

	test( 'tabs in a tab: the inner ones have their own button, and wait while their tab is not shown', () => {
		const inner = tabsHtml( [
			[ 'Monthly', 'monthly' ],
			[ 'Yearly', 'yearly' ],
		] );
		load(
			tabsHtml(
				[
					[ 'Plan', 'plan' ],
					[ 'Prices', 'prices', inner ],
				],
				null
			)
		);
		pass( 60 );
		expect( button( root( 0 ) ) ).toBeNull();
		expect( chosen( root( 1 ) ) ).toBe( 0 );

		tabsOf( root( 0 ) )[ 1 ].click();
		document.activeElement.blur();
		resizes.forEach( ( callback ) => callback() );
		pass( SECONDS );
		expect( chosen( root( 0 ) ) ).toBe( 1 );
		expect( chosen( root( 1 ) ) ).toBe( 1 );
		expect( button( root( 1 ) ).textContent ).toBe( 'Pause' );
	} );

	test( 'an inner block a person stops leaves the one around it to go on', () => {
		const inner = tabsHtml( [
			[ 'Monthly', 'monthly' ],
			[ 'Yearly', 'yearly' ],
		] );
		load(
			tabsHtml( [
				[ 'Prices', 'prices', inner ],
				[ 'Plan', 'plan' ],
			] )
		);
		tabsOf( root( 1 ) )[ 1 ].click();
		pass( SECONDS );

		expect( button( root( 1 ) ).textContent ).toBe( 'Play' );
		expect( chosen( root( 0 ) ) ).toBe( 1 );
	} );
} );

describe( 'the row of tabs', () => {
	test( 'scrolls inside itself to the tab it moves to, when the tabs do not fit', () => {
		load( tabsHtml( THREE ) );
		const list = root().querySelector( '[role="tablist"]' );
		const boxes = new Map( [
			[ list, { left: 0, right: 100 } ],
			[ tabsOf( root() )[ 0 ], { left: 0, right: 60 } ],
			[ tabsOf( root() )[ 1 ], { left: 84, right: 144 } ],
		] );
		boxes.forEach( ( box, element ) => {
			element.getBoundingClientRect = () => box;
		} );
		pass( SECONDS );

		expect( list.scrollLeft ).toBe( 44 );
	} );

	test.each( [
		[ 'left to right', 'ltr', 84 ],
		[ 'right to left', 'rtl', -84 ],
	] )(
		'shows the start of a tab wider than itself, %s',
		( _name, direction, scrolled ) => {
			load( tabsHtml( THREE ) );
			root().setAttribute( 'dir', direction );
			const list = root().querySelector( '[role="tablist"]' );
			const next =
				direction === 'ltr'
					? { left: 84, right: 384 }
					: { left: -284, right: 16 };
			list.getBoundingClientRect = () => ( { left: 0, right: 100 } );
			tabsOf( root() )[ 1 ].getBoundingClientRect = () => next;
			pass( SECONDS );

			expect( list.scrollLeft ).toBe( scrolled );
		}
	);
} );
