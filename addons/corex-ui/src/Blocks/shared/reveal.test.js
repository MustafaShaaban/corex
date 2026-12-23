/**
 * Jest: the script of the blocks that reveal (spec 149 slice 6, User Story 5; FR-052 to FR-053c, FR-080 to FR-082, FR-087),
 * over jsdom. The script is loaded as a page loads it. jsdom draws nothing and has no Web Animations, so the test says where
 * each block is and what the browser tells of it, and reads what the script asked of the browser. The same rules run in a
 * real browser in `tests/e2e/reveal.spec.js`.
 */
const WINDOW = 800;
const PAGE = 5000;

/**
 * A block that reveals, 100px tall.
 *
 * @param {number|string} top          How far down the window it starts; 'none' for one with no box.
 * @param {Object}        [more]
 * @param {string}        [more.words] Its setting.
 * @param {string}        [more.style] What a class or a theme sets on it.
 * @param {string}        [more.html]  What it holds.
 */
const block = ( top, { words = 'rise', style = '', html = '' } = {} ) =>
	`<div data-corex-reveal="${ words }" data-top="${ top }" style="${ style }">${ html }</div>`;
const turns = ( ...tops ) =>
	tops
		.map(
			( top, before ) =>
				`<p data-corex-reveal-turn="${ before }" data-top="${ top }"></p>`
		)
		.join( '' );

let media;
let observers;
let movements;
let sheet;

const hosts = () => [ ...document.querySelectorAll( '[data-corex-reveal]' ) ];
const movementsOf = ( element ) =>
	movements.filter( ( movement ) => movement.element === element );
/** What each block's movement is doing: 'held', 'moving', or 'shown' with none. */
const states = () =>
	hosts().map(
		( host ) =>
			movementsOf( host ).findLast( ( { state } ) => state !== 'shown' )
				?.state ?? 'shown'
	);
const opacityOf = ( { from } ) => from[ 0 ].opacity;
/**
 * A length in pixels, as a browser takes it.
 *
 * @param {string} length The length.
 */
const pixels = ( length ) =>
	Number.parseFloat( length ) * ( length.endsWith( 'rem' ) ? 16 : 1 );
/** How far down each is held, in pixels. */
const falls = () =>
	movements.map( ( { from: [ , fall ] } ) => {
		const [ , distance, room ] =
			/^0 max\(0px, min\((.+), (\d+px)\)\)$/.exec( fall?.translate ) ??
			[];

		return distance
			? Math.max( Math.min( pixels( distance ), pixels( room ) ), 0 )
			: 0;
	} );
const delays = () => movements.map( ( { timing } ) => timing.delay );
/** What waits for a promise has run. */
const settle = () => new Promise( ( resolve ) => setTimeout( resolve ) );
/**
 * Lets a movement come to its end.
 *
 * @param {Element} element What moves.
 */
async function finish( element ) {
	movementsOf( element ).at( -1 ).finish();
	await settle();
}

/**
 * Scrolls the page, or a box in it.
 *
 * @param {Document|Element} scroller What scrolls.
 */
const scroll = ( scroller = document ) =>
	scroller.dispatchEvent( new window.Event( 'scroll' ) );

function run( html ) {
	document.body.innerHTML = html;
	jest.isolateModules( () => {
		require( './reveal.js' );
	} );
}

/**
 * What the browser tells of what is watched, at once: that its top has passed the line, or that a share of it is in view.
 *
 * @param {Element|Element[]} targets      What.
 * @param {Object}            told
 * @param {string}            told.by      `line` or `share`.
 * @param {number}            [told.ratio] The share of it in view.
 * @param {number}            [told.at]    How far down the window its end is.
 */
function tell( targets, { by, ratio = 1, at = 700 } ) {
	observers
		.filter(
			( { options } ) =>
				( by === 'line' ) === ( options.rootMargin !== undefined )
		)
		.forEach( ( { callback, watched } ) =>
			callback(
				[ targets ]
					.flat()
					.filter( ( target ) => watched.has( target ) )
					.map( ( target ) => ( {
						target,
						isIntersecting: ratio > 0,
						intersectionRatio: ratio,
						boundingClientRect: { bottom: at },
					} ) )
			)
		);
}

beforeEach( () => {
	delete window.corexReveal;
	window.location.hash = '';
	// A real browser says "1" for an element nothing is set on.
	document.head.innerHTML = '<style>* { opacity: 1 }</style>';
	media = {};
	observers = [];
	movements = [];
	sheet = [];
	document.timeline = { currentTime: 1000 };
	window.innerHeight = WINDOW;
	window.matchMedia = ( query ) =>
		( media[ query ] ??= {
			matches: false,
			listeners: [],
			addEventListener( _type, listener ) {
				this.listeners.push( listener );
			},
		} );
	window.CSS = {
		supports: ( property, value ) =>
			property === 'outline-offset'
				? /^min\((-?[\d.]+(px|r?em)|calc\(.+\)), 0px\)$/.test( value )
				: /^(linear|ease|cubic-bezier\(.+\))$/.test( value ),
	};
	window.IntersectionObserver = class {
		constructor( callback, options ) {
			this.watched = new Set();
			observers.push( { callback, options, watched: this.watched } );
		}
		observe( element ) {
			this.watched.add( element );
		}
		unobserve( element ) {
			this.watched.delete( element );
		}
	};
	const { prototype } = window.Element;
	prototype.getBoundingClientRect = function () {
		// The sheet holds a block it is moving 24px low.
		const isMoving = sheet.some(
			( { target, currentTime } ) =>
				target?.contains( this ) && currentTime < 500
		);
		const top = Number( this.dataset.top ?? 0 ) + ( isMoving ? 24 : 0 );
		const height = Number( this.dataset.height ?? 100 );

		const left = Number( this.dataset.left ?? 0 );

		return {
			top,
			height,
			bottom: top + height,
			left,
			right: left + Number( this.dataset.width ?? 1000 ),
		};
	};
	prototype.getClientRects = function () {
		return this.closest( '[data-top="none"]' ) ? [] : [ {} ];
	};
	prototype.animate = function ( from, timing ) {
		const movement = { element: this, from, timing, state: 'moving' };
		movement.effect = {
			updateTiming: ( more ) => Object.assign( movement.timing, more ),
		};
		movements.push( movement );
		movement.finished = new Promise( ( resolve, reject ) => {
			movement.finish = () => {
				movement.state = 'shown';
				resolve();
			};
			movement.cancel = () => {
				movement.state = 'shown';
				reject( new Error( 'cancelled' ) );
			};
		} );

		return Object.assign( movement, {
			pause: () => ( movement.state = 'held' ),
			play: () => ( movement.state = 'moving' ),
		} );
	};
	prototype.getAnimations = function () {
		return sheet.filter(
			( { target } ) => ! target || this.contains( target )
		);
	};
	for ( const [ name, size ] of [
		[ 'clientHeight', 'height' ],
		[ 'scrollHeight', 'content' ],
	] ) {
		Object.defineProperty( prototype, name, {
			configurable: true,
			get() {
				return Number( this.dataset[ size ] ?? 0 );
			},
		} );
	}
	Object.defineProperty( document, 'scrollingElement', {
		configurable: true,
		value: document.documentElement,
	} );
	document.documentElement.scrollTop = 0;
	Object.defineProperty( document.documentElement, 'clientHeight', {
		configurable: true,
		value: WINDOW,
	} );
	Object.defineProperty( document.documentElement, 'scrollHeight', {
		configurable: true,
		value: PAGE,
	} );
} );

describe( 'FR-052: which blocks are held', () => {
	test( 'one below the window is, and one in view, in part or passed is left as it is', () => {
		run(
			[ -900, 0, 799, 800, 3000 ]
				.map( ( top ) => block( top ) )
				.join( '' )
		);

		expect( states() ).toEqual( [
			'shown',
			'shown',
			'shown',
			'held',
			'held',
		] );
		expect( movements ).toHaveLength( 2 );
	} );

	test( 'one in a closed answer is held till it is seen, though the browser says where it would be', () => {
		window.Element.prototype.checkVisibility = function () {
			return ! this.closest( 'details:not([open])' );
		};
		run( `<details>${ block( 100 ) }</details>` );
		delete window.Element.prototype.checkVisibility;

		expect( states() ).toEqual( [ 'held' ] );
		expect( falls() ).toEqual( [ 0 ] );
	} );

	test( 'one with no box, in a closed tab, is held till it is seen', () => {
		run( block( 'none' ) );

		expect( states() ).toEqual( [ 'held' ] );
		tell( hosts()[ 0 ], { by: 'share' } );
		expect( states() ).toEqual( [ 'moving' ] );
	} );

	test.each( [ '(prefers-reduced-motion: reduce)', 'print' ] )(
		'under "%s" none is, and what the page opens with is over',
		( query ) => {
			window.matchMedia( query ).matches = true;
			run( block( 0, { words: 'rise open' } ) + block( 3000 ) );

			expect( movements ).toEqual( [] );
			expect( observers ).toEqual( [] );
			expect( hosts()[ 0 ].dataset.corexReveal ).toBe( 'rise' );
		}
	);

	test( 'the element that is no box of its own is not, since it is never in view', () => {
		run( block( 3000, { style: 'display: contents' } ) );

		expect( movements ).toEqual( [] );
	} );

	test( 'a script loaded twice holds each block once', () => {
		run( block( 3000 ) );
		jest.isolateModules( () => {
			require( './reveal.js' );
		} );

		expect( movements ).toHaveLength( 1 );
	} );
} );

describe( 'FR-053: when a block moves', () => {
	test( 'when its top is up by 15% of the window, or 15% of it is in view', () => {
		run( block( 3000 ) );
		const [ line, share ] = observers.map( ( { options } ) => options );

		expect( line.rootMargin ).toMatch( /^\d{7}px 0px -15% 0px$/ );
		expect( share ).toEqual( { threshold: 0.15 } );
	} );

	test.each( [ 'line', 'share' ] )(
		'once, whichever is first: %s',
		( by ) => {
			run( block( 3000 ) );
			const [ host ] = hosts();
			const both = observers.map( ( { callback } ) => callback );
			tell( host, { by } );
			expect( states() ).toEqual( [ 'moving' ] );

			// The other had told already, in the same frame.
			movements[ 0 ].state = 'shown';
			both.forEach( ( callback ) =>
				callback( [
					{
						target: host,
						isIntersecting: true,
						intersectionRatio: 1,
						boundingClientRect: { bottom: 700 },
					},
				] )
			);
			expect( states() ).toEqual( [ 'shown' ] );
		}
	);

	test( 'a share under the threshold is not enough: some browsers tell of any', () => {
		run( block( 3000 ) );
		tell( hosts()[ 0 ], { by: 'share', ratio: 0.1 } );

		expect( states() ).toEqual( [ 'held' ] );
	} );

	test( 'one the visitor jumped over is shown at once', () => {
		run( block( 3000 ) );
		tell( hosts()[ 0 ], { by: 'line', at: -200 } );

		expect( states() ).toEqual( [ 'shown' ] );
	} );
} );

describe( 'the movement (FR-080 to FR-082, FR-087)', () => {
	test( "is the design's own with no token set: 90%, 24px low, half a second", () => {
		run( block( 3000 ) );

		expect( movements[ 0 ] ).toMatchObject( {
			from: [
				{ offset: 0, opacity: 0.9 },
				{
					offset: 0,
					translate: '0 max(0px, min(1.5rem, 1900px))',
					composite: 'add',
				},
			],
			timing: {
				duration: 500,
				easing: 'cubic-bezier(0.2, 0, 0, 1)',
				fill: 'backwards',
			},
		} );
		tell( hosts()[ 0 ], { by: 'line' } );
		expect( delays() ).toEqual( [ 0 ] );
	} );

	test( '"Fade" only fades', () => {
		run( block( 3000, { words: 'fade' } ) );

		expect( movements[ 0 ].from ).toEqual( [
			{ offset: 0, opacity: 0.9 },
		] );
	} );

	test( 'takes what the block sets, before what the theme does', () => {
		document.documentElement.style.cssText =
			'--wp--custom--reveal--duration: 3s';
		run(
			block( 3000, {
				style: '--corex-reveal-distance: 4px; --corex-reveal-duration: 1s; --corex-reveal-easing: linear; --corex-reveal-threshold: 0.6; --wp--custom--reveal--duration: 3s; --wp--custom--reveal--opacity-start: 0.5',
			} )
		);
		document.documentElement.style.cssText = '';

		expect( movements[ 0 ].from[ 0 ].opacity ).toBe( 0.5 );
		expect( falls() ).toEqual( [ 4 ] );
		expect( movements[ 0 ].timing ).toMatchObject( {
			duration: 1000,
			easing: 'linear',
		} );
		expect( observers[ 1 ].options.threshold ).toBe( 0.6 );
	} );

	test.each( [ 'far', '50%', 'inherit' ] )(
		"takes CoreX's own for a value it cannot read, as a distance of %s",
		( distance ) => {
			run(
				block( 3000, {
					style: `--corex-reveal-distance: ${ distance }; --corex-reveal-duration: soon; --corex-reveal-easing: gently; --corex-reveal-threshold: 7`,
				} )
			);

			expect( falls() ).toEqual( [ 24 ] );
			expect( movements[ 0 ].timing ).toMatchObject( {
				duration: 500,
				easing: 'cubic-bezier(0.2, 0, 0, 1)',
			} );
			expect( observers[ 1 ].options.threshold ).toBe( 0.15 );
		}
	);

	test( 'a duration of nothing turns it off, and none is over 4.5 seconds, its wait counted', () => {
		run(
			block( 3000, { style: '--corex-reveal-duration: 0s' } ) +
				block( 3000, {
					words: 'fade inner',
					style: '--corex-reveal-duration: 4s; --corex-reveal-stagger: 3s; --corex-reveal-stagger-max: 9s',
					html: turns( 3000, 3000 ),
				} )
		);

		tell( [ ...document.querySelectorAll( 'p' ) ], { by: 'line' } );
		expect( delays() ).toEqual( [ 0, 500 ] );
	} );

	test( 'a turn written by hand that is no number takes its place on the page', () => {
		run(
			block( 3000, {
				words: 'fade inner',
				html: '<p data-corex-reveal-turn="abc" data-top="3000"></p><p data-corex-reveal-turn="-4" data-top="3000"></p>',
			} )
		);
		tell( [ ...document.querySelectorAll( 'p' ) ], { by: 'line' } );

		expect( delays() ).toEqual( [ 0, 80 ] );
	} );

	test( 'a theme that asks for all of a block gets nearly all, which every browser tells of', () => {
		run( block( 3000, { style: '--corex-reveal-threshold: 1' } ) );

		expect( observers[ 1 ].options.threshold ).toBe( 0.99 );
	} );

	test( "ends at the block's own strength", () => {
		run( block( 3000, { style: 'opacity: 0.5' } ) );

		expect( opacityOf( movements[ 0 ] ) ).toBeCloseTo( 0.45 );
	} );
} );

describe( 'FR-053a: the strength it starts at', () => {
	test.each( [
		[ '0', 0 ],
		[ '1', 1 ],
		[ '-1', 0 ],
		[ '2', 1 ],
		[ 'weak', 0.9 ],
		[ '', 0.9 ],
	] )( '"%s" is %d', ( set, opacity ) => {
		run(
			block( 3000, { style: `--corex-reveal-opacity-start: ${ set }` } )
		);

		expect( opacityOf( movements[ 0 ] ) ).toBe( opacity );
	} );
} );

describe( 'no block is held where nothing can tell of it (review of slice 6)', () => {
	const box = ( style, inner, more = '' ) =>
		`<div style="${ style }" data-top="900" data-height="210" ${ more }>${ inner }</div>`;

	test( 'a block goes down no further than the room under it, so the page gets no longer', () => {
		run( block( PAGE - 110 ) );

		expect( falls() ).toEqual( [ 10 ] );
	} );

	test( 'nor up: a distance under 0 is none', () => {
		run( block( 3000, { style: '--corex-reveal-distance: -3px' } ) );

		expect( falls() ).toEqual( [ 0 ] );
	} );

	test.each( [
		'overflow-y: hidden',
		'overflow-y: clip',
		'contain: paint',
		'contain: content',
		'clip-path: inset(0)',
		'content-visibility: auto',
	] )( 'nor out of what cuts it off: %s', ( style ) => {
		run( box( style, `<div>${ block( 1000 ) }</div>` ) );

		expect( falls() ).toEqual( [ 10 ] );
	} );

	test( 'nor than the room in a box that scrolls, whatever is around that', () => {
		run(
			box(
				'overflow-y: hidden',
				box( 'overflow-y: auto', block( 1000 ), 'data-content="215"' )
			)
		);

		expect( falls() ).toEqual( [ 15 ] );
	} );

	test.each( [
		[ '', 'hidden' ],
		[ 'visible', 'auto' ],
		[ 'auto', 'visible' ],
	] )(
		'the page is as long however it scrolls: root "%s", body "%s"',
		( root, body ) => {
			document.documentElement.style.overflowY = root || 'visible';
			document.body.style.overflowY = body;
			window.scrollY = 1000;
			run( block( PAGE - 1110 ) );
			window.scrollY = 0;
			document.documentElement.style.overflowY = '';
			document.body.style.overflowY = '';

			expect( falls() ).toEqual( [ 10 ] );
		}
	);

	test( 'one with no box yet only fades', () => {
		run( block( 'none' ) );

		expect( falls() ).toEqual( [ 0 ] );
	} );

	test( 'one that is cut off after all, when the page has changed, is shown at the next scroll', () => {
		run(
			box( 'overflow-y: hidden', block( 970 ), 'id="box"' ) +
				block( 3000 )
		);
		scroll();
		expect( states() ).toEqual( [ 'held', 'held' ] );

		document.querySelector( '#box' ).dataset.height = '70';
		scroll();
		expect( states() ).toEqual( [ 'shown', 'held' ] );
	} );

	test( 'what cuts it off is read again when the window has another size', () => {
		run( box( '', block( 970 ), 'id="box"' ) );
		scroll();
		const around = document.querySelector( '#box' );
		around.style.overflowY = 'hidden';
		around.dataset.height = '70';
		window.dispatchEvent( new window.Event( 'resize' ) );
		scroll();

		expect( states() ).toEqual( [ 'shown' ] );
	} );

	test( 'at the end of the page one with its top in view moves, however little of it is there', () => {
		run( block( 1500, { html: '' } ) + block( 2000 ) );
		const [ host ] = hosts();
		host.dataset.top = 790;
		scroll();
		expect( states() ).toEqual( [ 'held', 'held' ] );

		document.documentElement.scrollTop = PAGE - WINDOW;
		scroll();
		expect( states() ).toEqual( [ 'moving', 'held' ] );
	} );

	test( 'but not one a row still has out of sight at its side', () => {
		run(
			`<div style="overflow-y: auto" data-content="210" data-height="210" data-width="1000">${ block(
				1500
			) }${ block( 1500 ) }</div>`
		);
		hosts().forEach( ( host ) => ( host.dataset.top = 790 ) );
		hosts()[ 1 ].dataset.left = 1000;
		document.documentElement.scrollTop = PAGE - WINDOW;
		scroll();

		expect( states() ).toEqual( [ 'moving', 'held' ] );
	} );

	test( 'but not one in a box that has more to scroll', () => {
		run(
			`<div style="overflow-y: auto" data-content="900" data-height="210">${ block(
				1000
			) }</div>`
		);
		hosts()[ 0 ].dataset.top = 700;
		document.documentElement.scrollTop = PAGE - WINDOW;
		scroll();

		expect( states() ).toEqual( [ 'held' ] );
	} );

	test( 'one that only fades is held on in what cuts it off, as in a row that slides', () => {
		run( box( 'overflow-y: hidden', block( 3000, { words: 'fade' } ) ) );
		scroll();

		expect( states() ).toEqual( [ 'held' ] );
	} );

	test( 'and at the end of a box that scrolls, only what is in it', () => {
		run(
			box(
				'overflow-y: auto',
				block( 1000 ),
				'id="box" data-content="300"'
			) + block( 1000 )
		);
		hosts().forEach( ( host ) => ( host.dataset.top = 790 ) );
		const around = document.querySelector( '#box' );
		around.scrollTop = 90;
		scroll( around );

		expect( states() ).toEqual( [ 'moving', 'held' ] );
	} );

	test( 'a row scrolled sideways has no end to come to: what is in it waits for its share', () => {
		run(
			box(
				'overflow-y: auto',
				block( 1000 ) + block( 1000 ),
				'id="row" data-content="210"'
			)
		);
		hosts().forEach( ( host ) => ( host.dataset.top = 760 ) );
		scroll( document.querySelector( '#row' ) );

		expect( states() ).toEqual( [ 'held', 'held' ] );
	} );

	test( "a phone whose address bar is away shows more of the page than the page's own height says", () => {
		run( block( 1500 ) );
		hosts()[ 0 ].dataset.top = 790;
		window.innerHeight = WINDOW + 56;
		document.documentElement.scrollTop = PAGE - WINDOW - 56;
		scroll();

		expect( states() ).toEqual( [ 'moving' ] );
	} );
} );

describe( 'FR-053b: one level moves at a time', () => {
	const nested = ( ...tops ) =>
		tops.reduceRight( ( html, top ) => block( top, { html } ), '' );

	test( 'what is in a held block stands in its place, at any depth', () => {
		run( nested( 3000, 3000, 3000 ) );

		expect( states() ).toEqual( [ 'held', 'shown', 'shown' ] );
		expect( movements ).toHaveLength( 1 );
	} );

	test( 'and still while that one moves; at its end the next, still ahead, is held, and so on', async () => {
		run( nested( 3000, 3100, 3200 ) );
		const [ outer, middle, inner ] = hosts();
		tell( outer, { by: 'line' } );
		await settle();
		expect( states() ).toEqual( [ 'moving', 'shown', 'shown' ] );

		await finish( outer );
		expect( states() ).toEqual( [ 'shown', 'held', 'shown' ] );
		tell( middle, { by: 'share' } );
		await finish( middle );
		expect( states() ).toEqual( [ 'shown', 'shown', 'held' ] );
		tell( inner, { by: 'line' } );
		await finish( inner );
		expect( movements ).toHaveLength( 3 );
		expect( states() ).toEqual( [ 'shown', 'shown', 'shown' ] );
	} );

	test( 'one already in view or passed at that time is left as it is, and what is in it is looked at', async () => {
		run( nested( 3000, 3100, 3200 ) );
		const [ outer, middle ] = hosts();
		middle.dataset.top = 799;
		tell( outer, { by: 'line' } );
		await finish( outer );

		expect( states() ).toEqual( [ 'shown', 'shown', 'held' ] );
	} );

	test( 'the outer one shown at once, or cancelled by something else on the page, frees them too', async () => {
		run( nested( 3000, 3100 ) + nested( 3000, 3100 ) );
		tell( hosts()[ 0 ], { by: 'line', at: -200 } );
		expect( states() ).toEqual( [ 'shown', 'held', 'held', 'shown' ] );

		movementsOf( hosts()[ 2 ] )[ 0 ].cancel();
		await settle();
		expect( states() ).toEqual( [ 'shown', 'held', 'shown', 'held' ] );
		expect(
			observers.every( ( { watched } ) => ! watched.has( hosts()[ 2 ] ) )
		).toBe( true );
	} );

	test( 'inner blocks in turn: a block in one of them waits for that one, and for no other', async () => {
		run(
			block( 3000, {
				words: 'rise inner',
				html:
					`<div data-corex-reveal-turn="0" data-top="3000">${ block(
						3000
					) }</div>` + turns( 3000 ),
			} )
		);
		const [ , inner ] = hosts();
		const [ holder, other ] = document.querySelectorAll(
			'[data-corex-reveal-turn]'
		);
		tell( other, { by: 'line' } );
		await finish( other );
		expect( movementsOf( inner ) ).toEqual( [] );

		tell( holder, { by: 'line' } );
		await finish( holder );
		expect( movementsOf( inner ) ).toHaveLength( 1 );
	} );

	test( 'a block that is off holds nothing back', () => {
		run(
			block( 3000, {
				style: '--corex-reveal-duration: 0s',
				html: block( 3000, { style: '--corex-reveal-duration: 1s' } ),
			} )
		);

		expect( states() ).toEqual( [ 'shown', 'held' ] );
	} );

	test( 'the focus in the innermost shows all around it, for good', async () => {
		run(
			block( 3000, {
				html: block( 3100, {
					html: block( 3200, { html: '<a href="#a">A</a>' } ),
				} ),
			} )
		);
		document.querySelector( 'a' ).focus();
		await settle();

		expect( movements ).toHaveLength( 1 );
		expect( states() ).toEqual( [ 'shown', 'shown', 'shown' ] );
	} );

	test( 'print shows them for good: the end of the outer one holds nothing again', async () => {
		run( nested( 3000, 3100 ) );
		window.dispatchEvent( new window.Event( 'beforeprint' ) );
		await settle();

		expect( movements ).toHaveLength( 1 );
		expect( states() ).toEqual( [ 'shown', 'shown' ] );
	} );
} );

describe( 'FR-053c: inner blocks one after another (US5 criterion 4)', () => {
	const inTurn = ( ...tops ) =>
		run(
			block( tops[ 0 ], { words: 'rise inner', html: turns( ...tops ) } )
		);
	const inner = () => [ ...document.querySelectorAll( 'p' ) ];
	const are = () => movements.map( ( { state } ) => state );

	test( 'those that come up together start 80ms apart, and from the sixth on together; the block that holds them stands still', () => {
		inTurn( ...Array( 8 ).fill( 3000 ) );
		expect( movementsOf( hosts()[ 0 ] ) ).toEqual( [] );
		tell( inner(), { by: 'line' } );

		expect( new Set( are() ) ).toEqual( new Set( [ 'moving' ] ) );
		expect( delays() ).toEqual( [ 0, 80, 160, 240, 320, 400, 400, 400 ] );
	} );

	test( 'each waits till it has come up itself, and starts at once then', () => {
		inTurn( 1000, 1500, 2000 );
		tell( inner()[ 0 ], { by: 'line' } );
		expect( are() ).toEqual( [ 'moving', 'held', 'held' ] );

		document.timeline.currentTime += 900;
		tell( inner()[ 1 ], { by: 'share' } );
		expect( are() ).toEqual( [ 'moving', 'moving', 'held' ] );
		expect( delays().slice( 0, 2 ) ).toEqual( [ 0, 0 ] );
	} );

	test( 'one that comes up right after another still starts 80ms after it', () => {
		inTurn( 1000, 1010 );
		tell( inner()[ 0 ], { by: 'share' } );
		document.timeline.currentTime += 30;
		tell( inner()[ 1 ], { by: 'share' } );

		expect( delays() ).toEqual( [ 0, 50 ] );
	} );

	test( 'the inner blocks of another block do not wait for them', () => {
		run(
			[ 1, 2 ]
				.map( () =>
					block( 3000, {
						words: 'fade inner',
						html: turns( 3000, 3000 ),
					} )
				)
				.join( '' )
		);
		tell( inner(), { by: 'line' } );

		expect( delays() ).toEqual( [ 0, 80, 0, 80 ] );
	} );

	test( 'of a block in view, those below the window are held', () => {
		inTurn( 100, 700, 1300 );

		expect( movements.map( ( { element } ) => element ) ).toEqual( [
			inner()[ 2 ],
		] );
	} );

	test( 'the focus in one shows them all, as the block they are in', () => {
		run(
			block( 3000, {
				words: 'rise inner',
				html:
					turns( 3000, 3000 ) +
					'<div data-corex-reveal-turn="2" data-top="3000"><a href="#a">A</a></div>',
			} )
		);
		document.querySelector( 'a' ).focus();

		expect( are() ).toEqual( [ 'shown', 'shown', 'shown' ] );
	} );
} );

describe( 'FR-053a: shown at once', () => {
	const page = () =>
		run(
			block( 3000, {
				html: '<a href="#there" id="link">A</a>' + block( 3000 ),
			} ) + block( 3000, { html: '<p id="there é"></p>' } )
		);

	test( 'when something in it takes the focus, with nothing else', () => {
		page();
		document.querySelector( '#link' ).focus();

		expect( states() ).toEqual( [ 'shown', 'held', 'held' ] );
	} );

	test( 'when the address comes to name something in it, and the page goes to where that is then', () => {
		const wentWith = [];
		window.Element.prototype.scrollIntoView = function () {
			wentWith.push( [ this.id, states() ] );
		};
		page();
		const change = () =>
			window.dispatchEvent( new window.Event( 'hashchange' ) );
		window.location.hash = '#there%20%C3%A9';
		change();
		// Nothing of it is held now: a person who comes back to it is left where the browser puts them.
		change();

		expect( states() ).toEqual( [ 'held', 'shown', 'shown' ] );
		expect( wentWith ).toEqual( [
			[ 'there \u00e9', [ 'held', 'shown', 'shown' ] ],
		] );
	} );

	test( 'when the address named it from the start', () => {
		window.location.hash = '#there%20%C3%A9';
		page();

		expect( states() ).toEqual( [ 'held', 'shown', 'shown' ] );
	} );

	test( 'an address that cannot be read names nothing', () => {
		window.location.hash = '#%E0%A4%A';
		page();

		expect( states() ).toEqual( [ 'held', 'shown', 'held' ] );
	} );

	test.each( [
		[
			'the page is printed',
			() => window.dispatchEvent( new window.Event( 'beforeprint' ) ),
		],
		[
			'a browser draws it for print and says no more',
			() => media.print.listeners.forEach( ( listener ) => listener() ),
		],
		[
			'reduced motion is turned on',
			() =>
				media[ '(prefers-reduced-motion: reduce)' ].listeners.forEach(
					( listener ) => listener()
				),
		],
	] )( 'every one, moving or held, when %s', ( _when, happen ) => {
		page();
		tell( hosts()[ 2 ], { by: 'line' } );
		expect( states() ).toEqual( [ 'held', 'shown', 'moving' ] );
		happen();

		expect( states() ).toEqual( [ 'shown', 'shown', 'shown' ] );
		expect(
			observers.flatMap( ( { watched } ) => [ ...watched ] )
		).toEqual( [] );
	} );
} );

describe( 'FR-053a: what fails leaves no block held', () => {
	const failing = ( html ) => {
		expect( () => run( html ) ).toThrow();
		expect( states() ).not.toContain( 'held' );
	};

	test( 'a browser with no IntersectionObserver', () => {
		delete window.IntersectionObserver;
		failing( block( 3000 ) + block( 3000 ) );
		expect( states() ).toEqual( [ 'shown', 'shown' ] );
	} );

	test( 'a block that cannot be watched', () => {
		let calls = 0;
		window.IntersectionObserver.prototype.observe = () => {
			calls += 1;
			if ( calls > 2 ) {
				throw new Error( 'no' );
			}
		};
		failing( block( 3000 ) + block( 3000 ) );
		expect( movements.length ).toBeGreaterThan( 1 );
	} );

	test( 'a movement that the browser does not take', () => {
		const { animate } = window.Element.prototype;
		window.Element.prototype.animate = function ( ...given ) {
			if ( movements.length ) {
				throw new Error( 'no' );
			}

			return animate.apply( this, given );
		};
		failing( block( 3000, { html: block( 3000 ) } ) + block( 3000 ) );
		expect( movements ).toHaveLength( 1 );
	} );

	test( 'a movement that cannot start', () => {
		run( block( 3000 ) + block( 3000 ) );
		movements[ 0 ].play = () => {
			throw new Error( 'no' );
		};

		expect( () => tell( hosts()[ 0 ], { by: 'line' } ) ).toThrow( 'no' );
		expect( states() ).toEqual( [ 'shown', 'shown' ] );
	} );
} );

describe( 'FR-052a: "Also when the page opens"', () => {
	test( 'the sheet moves a block in view: the script holds nothing, and ends the setting when the movement does', async () => {
		let finishSheet;
		sheet = [
			{ animationName: 'other', finished: new Promise( () => {} ) },
			{
				animationName: 'corex-reveal',
				finished: new Promise(
					( resolve ) => ( finishSheet = resolve )
				),
			},
		];
		run( block( 100, { words: 'rise inner open' } ) );
		await settle();
		expect( movements ).toEqual( [] );
		expect( hosts()[ 0 ].dataset.corexReveal ).toBe( 'rise inner open' );

		finishSheet();
		await settle();
		expect( hosts()[ 0 ].dataset.corexReveal ).toBe( 'rise inner' );
	} );

	test( 'one in the last 24px of the window is in view: the sheet holds it lower than it stands', () => {
		sheet = [
			{
				animationName: 'corex-reveal',
				currentTime: 30,
				finished: new Promise( () => {} ),
			},
		];
		Object.defineProperty( sheet[ 0 ], 'target', {
			get: () => hosts()[ 0 ],
		} );
		run( block( 790, { words: 'rise open' } ) + block( 3000 ) );

		expect( states() ).toEqual( [ 'shown', 'held' ] );
		expect( hosts()[ 0 ].dataset.corexReveal ).toBe( 'rise open' );
		// And it goes on from where it was.
		expect( sheet[ 0 ].currentTime ).toBe( 30 );
	} );

	test( 'FR-053b: one in another is not moved by the sheet, now or once the other is over', async () => {
		let finishSheet;
		sheet = [
			{
				animationName: 'corex-reveal',
				finished: new Promise(
					( resolve ) => ( finishSheet = resolve )
				),
			},
		];
		run(
			block( 100, {
				words: 'rise open',
				html:
					block( 200, { words: 'rise open' } ) +
					block( 3000, { words: 'fade open' } ),
			} )
		);
		const words = () => hosts().map( ( host ) => host.dataset.corexReveal );
		expect( words() ).toEqual( [ 'rise open', 'rise', 'fade' ] );
		expect( movements ).toEqual( [] );

		finishSheet();
		await settle();
		expect( words() ).toEqual( [ 'rise', 'rise', 'fade' ] );
		expect( states() ).toEqual( [ 'shown', 'shown', 'held' ] );
	} );

	test( 'FR-053c: of its inner blocks the sheet moves those in view, and the script holds the others', async () => {
		const cancel = jest.fn();
		sheet = [ 0, 1 ].map( ( index ) => ( {
			animationName: 'corex-reveal',
			finished: index ? new Promise( () => {} ) : Promise.resolve(),
			cancel() {
				cancel( index );
				sheet = [ sheet[ 0 ] ];
			},
		} ) );
		sheet.forEach( ( opening, index ) =>
			Object.defineProperty( opening, 'target', {
				get: () => document.querySelectorAll( 'p' )[ index ],
			} )
		);
		run(
			block( 100, { words: 'rise inner open', html: turns( 100, 3000 ) } )
		);
		expect( cancel.mock.calls ).toEqual( [ [ 1 ] ] );
		expect( hosts()[ 0 ].dataset.corexReveal ).toBe( 'rise inner open' );
		await settle();

		expect( hosts()[ 0 ].dataset.corexReveal ).toBe( 'rise inner' );
		expect( movements.map( ( { state } ) => state ) ).toEqual( [ 'held' ] );
	} );

	test( 'one of its inner blocks that the script moved leaves the sheet to end the others', async () => {
		sheet = [
			{
				animationName: 'corex-reveal',
				finished: new Promise( () => {} ),
				cancel() {},
			},
		];
		run(
			block( 100, { words: 'rise inner open', html: turns( 100, 3000 ) } )
		);
		const below = document.querySelectorAll( 'p' )[ 1 ];
		tell( below, { by: 'line' } );
		await finish( below );

		expect( hosts()[ 0 ].dataset.corexReveal ).toBe( 'rise inner open' );
	} );

	test( 'one below the window reveals on scroll, as any other', () => {
		run( block( 3000, { words: 'fade open' } ) );

		expect( hosts()[ 0 ].dataset.corexReveal ).toBe( 'fade' );
		expect( states() ).toEqual( [ 'held' ] );
	} );

	test( 'the focus ends it at once', async () => {
		sheet = [
			{
				animationName: 'corex-reveal',
				finished: new Promise( () => {} ),
			},
		];
		run( block( 0, { words: 'rise open', html: '<a href="#a">A</a>' } ) );
		await settle();
		document.querySelector( 'a' ).focus();

		expect( hosts()[ 0 ].dataset.corexReveal ).toBe( 'rise' );
	} );
} );
