/**
 * Jest: the script of the blocks that reveal (spec 149 slice 6, User Story 5; FR-052 to FR-053a, FR-080 to FR-082, FR-087),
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

function run( html ) {
	document.body.innerHTML = html;
	jest.isolateModules( () => {
		require( './reveal.js' );
	} );
}

/**
 * What the browser tells of a block: that its top has passed the line, or that a share of it is in view.
 *
 * @param {Element} host         The block.
 * @param {Object}  told
 * @param {string}  told.by      `line` or `share`.
 * @param {number}  [told.ratio] The share of the block in view.
 * @param {number}  [told.at]    How far down the window its end is.
 */
function tell( host, { by, ratio = 1, at = 700 } ) {
	observers
		.filter(
			( { options, watched } ) =>
				watched.has( host ) &&
				( by === 'line' ) === ( options.rootMargin !== undefined )
		)
		.forEach( ( { callback } ) =>
			callback( [
				{
					target: host,
					isIntersecting: ratio > 0,
					intersectionRatio: ratio,
					boundingClientRect: { bottom: at },
				},
			] )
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
			property === 'translate'
				? /^0 min\((-?[\d.]+(px|r?em)|calc\(.+\)), 0px\)$/.test( value )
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
		const top = Number( this.dataset.top ?? 0 );
		const height = Number( this.dataset.height ?? 100 );

		return { top, height, bottom: top + height };
	};
	prototype.getClientRects = function () {
		return this.closest( '[data-top="none"]' ) ? [] : [ {} ];
	};
	prototype.animate = function ( from, timing ) {
		const movement = { element: this, from, timing, state: 'moving' };
		movements.push( movement );

		return Object.assign( movement, {
			pause: () => ( movement.state = 'held' ),
			play: () => ( movement.state = 'moving' ),
			cancel: () => ( movement.state = 'shown' ),
		} );
	};
	prototype.getAnimations = () => sheet;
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
					translate: '0 min(1.5rem, max(0px, 1900px - (0px)))',
					composite: 'add',
				},
			],
			timing: {
				duration: 500,
				easing: 'cubic-bezier(0.2, 0, 0, 1)',
				delay: 0,
				fill: 'backwards',
			},
		} );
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
		expect( movements[ 0 ].from[ 1 ].translate ).toContain( 'min(4px,' );
		expect( movements[ 0 ].timing ).toMatchObject( {
			duration: 1000,
			easing: 'linear',
		} );
		expect( observers[ 1 ].options.threshold ).toBe( 0.6 );
	} );

	test( "takes CoreX's own for a value it cannot read", () => {
		run(
			block( 3000, {
				style: '--corex-reveal-distance: far; --corex-reveal-duration: soon; --corex-reveal-easing: gently; --corex-reveal-threshold: 7',
			} )
		);

		expect( movements[ 0 ].from[ 1 ].translate ).toContain( 'min(1.5rem,' );
		expect( movements[ 0 ].timing ).toMatchObject( {
			duration: 500,
			easing: 'cubic-bezier(0.2, 0, 0, 1)',
		} );
		expect( observers[ 1 ].options.threshold ).toBe( 0.15 );
	} );

	test( 'a duration of nothing turns it off, and none is over 4.5 seconds, its wait counted', () => {
		run(
			block( 3000, { style: '--corex-reveal-duration: 0s' } ) +
				block( 3000, {
					words: 'fade inner',
					style: '--corex-reveal-duration: 4s; --corex-reveal-stagger: 3s; --corex-reveal-stagger-max: 9s',
					html: turns( 3000, 3000 ),
				} )
		);

		expect( movements.map( ( { timing } ) => timing.delay ) ).toEqual( [
			0, 500,
		] );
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

describe( 'the page gets no longer (the brief of slice 6)', () => {
	const falls = () =>
		movements.map( ( { from } ) => from[ 1 ].translate.slice( 2 ) );

	test( 'a block goes down no further than the room under it', () => {
		run( block( PAGE - 110 ) );

		expect( falls() ).toEqual( [ 'min(1.5rem, max(0px, 10px - (0px)))' ] );
	} );

	test( 'nor than the room in a box that scrolls', () => {
		run(
			`<div class="box" style="overflow-y: auto" data-top="900">${ block(
				1000
			) }</div>`
		);
		// jsdom gives the box 0px of content.
		expect( falls() ).toEqual( [ 'min(1.5rem, max(0px, 0px - (0px)))' ] );
	} );

	test( 'one inside another shares the room with it', () => {
		run( block( 4800, { html: block( 4800 ) } ) );

		expect( falls()[ 1 ] ).toBe(
			`min(1.5rem, max(0px, 100px - (${ falls()[ 0 ] } + 0px)))`
		);
	} );

	test( 'one with no box yet only fades', () => {
		run( block( 'none' ) );

		expect( falls() ).toEqual( [ 'min(1.5rem, max(0px, 0px - (0px)))' ] );
	} );
} );

describe( 'inner blocks one after another (US5 criterion 4)', () => {
	test( '80ms apart, and from the sixth on together; the block that holds them stands still', () => {
		run(
			block( 3000, {
				words: 'rise inner',
				html: turns( ...Array( 8 ).fill( 3000 ) ),
			} )
		);

		expect( movementsOf( hosts()[ 0 ] ) ).toEqual( [] );
		expect( movements.map( ( { timing } ) => timing.delay ) ).toEqual( [
			0, 80, 160, 240, 320, 400, 400, 400,
		] );
		tell( hosts()[ 0 ], { by: 'line' } );
		expect( new Set( movements.map( ( { state } ) => state ) ) ).toEqual(
			new Set( [ 'moving' ] )
		);
	} );

	test( 'a block inside with a movement of its own keeps its own inner blocks', () => {
		run(
			block( 1000, {
				words: 'fade inner',
				html:
					turns( 1000 ) +
					block( 3000, {
						words: 'rise inner',
						html: turns( 3000, 3000 ),
					} ),
			} )
		);
		tell( hosts()[ 0 ], { by: 'line' } );

		expect( movements.map( ( { state } ) => state ) ).toEqual( [
			'moving',
			'held',
			'held',
		] );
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

	test( 'when the address comes to name something in it', () => {
		page();
		window.location.hash = '#there%20%C3%A9';
		window.dispatchEvent( new window.Event( 'hashchange' ) );

		expect( states() ).toEqual( [ 'held', 'held', 'shown' ] );
	} );

	test( 'when the address named it from the start', () => {
		window.location.hash = '#there%20%C3%A9';
		page();

		expect( states() ).toEqual( [ 'held', 'held', 'shown' ] );
	} );

	test( 'an address that cannot be read names nothing', () => {
		window.location.hash = '#%E0%A4%A';
		page();

		expect( states() ).toEqual( [ 'held', 'held', 'held' ] );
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
		expect( states() ).toEqual( [ 'held', 'held', 'moving' ] );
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
	const settle = () => new Promise( ( resolve ) => setTimeout( resolve ) );

	test( 'the sheet moves a block in view: the script holds nothing, and ends the setting when the movement does', async () => {
		let finish;
		sheet = [
			{ animationName: 'other', finished: new Promise( () => {} ) },
			{
				animationName: 'corex-reveal',
				finished: new Promise( ( resolve ) => ( finish = resolve ) ),
			},
		];
		run( block( 100, { words: 'rise inner open' } ) );
		await settle();
		expect( movements ).toEqual( [] );
		expect( hosts()[ 0 ].dataset.corexReveal ).toBe( 'rise inner open' );

		finish();
		await settle();
		expect( hosts()[ 0 ].dataset.corexReveal ).toBe( 'rise inner' );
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
