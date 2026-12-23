/**
 * Jest: the count-up script (spec 149 slice 5, User Story 4; FR-041 to FR-046, FR-082, FR-087), over jsdom. The script
 * is loaded as a page loads it. The test says what the browser would: what is in view, the time of each frame, the
 * lines a value takes, and what the visitor asked of motion. jsdom has no Web Animations, so the easing here is a
 * straight line and what is checked is the easing the script asked for. The same rules run in a real browser in
 * `tests/e2e/count-up.spec.js`.
 */

// A value a script may count to, in an element that may have a style, and a word in the attribute.
const figure = ( value, style = '', word = '' ) =>
	`<p><span data-corex-count-up="${ word }"${ style && ` style="${ style }"` }>${ value }</span></p>`;

const computedStyle = window.getComputedStyle.bind( window );
let reduced;
let motionChanges;
let observers;
let watched;
let frames;
let now;
let lines;
let easings;
let steps;
// Whether a rule of the page's own beats the script's.
let isBeaten;
// Whether it beats only what takes the gradient away.
let isGroundBeaten;

const host = ( index = 0 ) =>
	document.querySelectorAll( '[data-corex-count-up]' )[ index ];
const layer = ( index = 0 ) =>
	host( index ).querySelector( '[aria-hidden="true"]' );
// The running number a person sees over the value, or `null` when the value itself is shown.
const shown = ( index = 0 ) => layer( index )?.shadowRoot.textContent ?? null;

// What the script's rules say of an element while its gradient is away, or `undefined` with none.
function ruleOf( element ) {
	const mark = element.getAttribute( 'data-corex-count-up-plain' );

	return ( document.adoptedStyleSheets ?? [] )
		.map( ( { text } ) => text )
		.join( '' )
		.split( `="${ mark }"]{` )[ 1 ]
		?.split( '}' )[ 0 ];
}

/**
 * The computed style as a browser has it: with the rules of adopted sheets, and a text fill that is inherited. jsdom has
 * neither.
 *
 * @param {Element} element An element.
 * @return {Object} Its style.
 */
function styleOf( element ) {
	const own = computedStyle( element );
	const read = ( name, one = element ) =>
		( ! isBeaten &&
			! ( isGroundBeaten && name.startsWith( 'background' ) ) &&
			ruleOf( one )?.match(
				new RegExp( `(?:^|;)${ name }:(.*?)!important` )
			)?.[ 1 ] ) ||
		// What jsdom cannot read in a style.
		computedStyle( one ).getPropertyValue( `--real-${ name }` ) ||
		computedStyle( one ).getPropertyValue( name );
	let fill = '';
	for ( let one = element; one && ! fill; one = one.parentElement ) {
		fill = read( '-webkit-text-fill-color', one );
	}
	const known = {
		webkitTextFillColor:
			fill === '' || fill === 'currentcolor' ? own.color : fill,
		backgroundImage: read( 'background-image' ) || 'none',
		backgroundColor: read( 'background-color' ),
	};

	return new Proxy( own, {
		get( target, name ) {
			const value = known[ name ] ?? target[ name ];

			return typeof value === 'function' ? value.bind( target ) : value;
		},
	} );
}

function run( html ) {
	document.body.innerHTML = html;
	jest.isolateModules( () => {
		require( './count-up.js' );
	} );
}

/**
 * What the observer says, as a browser's does: of each figure at first, and then of one whose share has passed one of
 * the thresholds the script asked for.
 *
 * @param {...number} shares The share of each figure that is in the window, from 0 to 1.
 */
function see( ...shares ) {
	const { callback, options } = observers.at( -1 );
	const entries = shares
		.map( ( intersectionRatio, index ) => ( {
			target: host( index ),
			intersectionRatio,
		} ) )
		.filter( ( { target, intersectionRatio } ) => {
			const step = options.threshold.filter(
				( threshold ) => threshold <= intersectionRatio
			).length;
			const isNew =
				watched.includes( target ) && steps.get( target ) !== step;
			steps.set( target, step );

			return isNew;
		} );
	if ( entries.length > 0 ) {
		callback( entries );
	}
}

/**
 * Draws the next frame.
 *
 * @param {number} ms How long after the one before.
 */
function frame( ms = 0 ) {
	now += ms;
	frames.splice( 0 ).forEach( ( callback ) => callback( now ) );
}

// A page whose figures are below the window, then in view, at their first frame.
function counting( html ) {
	run( html );
	see( ...watched.map( () => 0 ) );
	see( ...watched.map( () => 1 ) );
	frame();
}

beforeEach( () => {
	jest.useFakeTimers( { doNotFake: [ 'requestAnimationFrame' ] } );
	delete window.corexCountUp;
	reduced = false;
	motionChanges = [];
	observers = [];
	watched = [];
	frames = [];
	now = 5000;
	lines = 1;
	easings = [];
	steps = new Map();
	window.requestAnimationFrame = ( callback ) => frames.push( callback );
	// The running number's own line starts 3px under the value's, until it is moved.
	window.HTMLElement.prototype.getBoundingClientRect = () => ( {
		top: 3 + Number.parseFloat( layer()?.style.translate.slice( 2 ) || 0 ),
	} );
	window.matchMedia = () => ( {
		get matches() {
			return reduced;
		},
		addEventListener: ( _type, listener ) => motionChanges.push( listener ),
	} );
	window.IntersectionObserver = class {
		constructor( callback, options ) {
			observers.push( { callback, options } );
		}
		observe( element ) {
			watched.push( element );
		}
		unobserve( element ) {
			watched = watched.filter( ( one ) => one !== element );
		}
	};
	document.adoptedStyleSheets = [];
	window.CSSStyleSheet = class {
		replaceSync( text ) {
			this.text = text;
		}
	};
	document.getAnimations = () => [];
	window.getComputedStyle = styleOf;
	isBeaten = false;
	isGroundBeaten = false;
	window.KeyframeEffect = class {
		constructor( _target, _keyframes, timing ) {
			if ( ! /^(linear|ease|cubic-bezier\()/.test( timing.easing ) ) {
				throw new TypeError( 'not an easing' );
			}
			easings.push( timing.easing );
			this.timing = timing;
		}
		getComputedTiming() {
			return {
				progress: Math.min(
					this.currentTime / this.timing.duration,
					1
				),
			};
		}
	};
	window.Animation = class {
		constructor( effect ) {
			this.effect = effect;
		}
		set currentTime( time ) {
			this.effect.currentTime = time;
		}
	};
	// Each line has two boxes, as one of "1,300+" has where it is read right to left.
	const boxes = () =>
		Array.from( { length: lines * 2 }, ( _, box ) => ( {
			top: Math.floor( box / 2 ) * 60,
		} ) );
	window.HTMLElement.prototype.getClientRects = boxes;
	window.Range.prototype.getClientRects = boxes;
} );

afterEach( () => {
	jest.restoreAllMocks();
	jest.useRealTimers();
	document.documentElement.removeAttribute( 'lang' );
} );

describe( 'FR-041: a figure counts from zero to its value once, when it first comes into view', () => {
	test( 'over 1.2 seconds, from the frame after half of it is in view', () => {
		run( figure( '120+' ) );
		expect( shown() ).toBeNull();
		see( 0 );
		expect( shown() ).toBe( '0+' );
		see( 0.5 );
		frame();
		expect( shown() ).toBe( '0+' );
		frame( 600 );
		expect( shown() ).toBe( '60+' );
		frame( 599 );
		expect( shown() ).toBe( '120+' );
		frame( 1 );
		expect( shown() ).toBeNull();
		expect( frames ).toEqual( [] );
		expect( watched ).toEqual( [] );
	} );

	test( 'the page is, before and after, exactly as it was printed', () => {
		const html = figure( ' <b>1,300</b><a href="/work/">+</a>\n' );
		run( html );
		expect( document.body.innerHTML ).toBe( html );
		const text = host().querySelector( 'b' ).firstChild;
		see( 0 );
		see( 1 );
		frame();
		expect( shown() ).toBe( '0' );
		frame( 1200 );
		expect( document.body.innerHTML ).toBe( html );
		expect( host().querySelector( 'b' ).firstChild ).toBe( text );
	} );

	test( 'a figure in view when the script starts shows its value and does not count', () => {
		run( figure( '120+' ) );
		see( 0.2 );
		expect( shown() ).toBeNull();
		see( 1 );
		expect( shown() ).toBeNull();
		expect( frames ).toEqual( [] );
	} );

	test( 'figures that come into view together count together, on one observer and one frame', () => {
		run( figure( '120+' ) + figure( '50%' ) + figure( '9' ) );
		expect( observers ).toHaveLength( 1 );
		see( 0, 0, 0 );
		see( 1, 1, 0 );
		expect( frames ).toHaveLength( 1 );
		frame();
		frame( 600 );
		expect( [ 0, 1, 2 ].map( shown ) ).toEqual( [ '60+', '25%', '0' ] );
	} );

	test( 'a figure that shows less than half and stays there shows its value, never a zero that stands', () => {
		run( figure( '120+' ) );
		see( 0 );
		see( 0.3 );
		jest.advanceTimersByTime( 1100 );
		expect( shown() ).toBe( '0+' );
		see( 0 );
		jest.advanceTimersByTime( 5000 );
		expect( shown() ).toBe( '0+' );
		see( 0.3 );
		jest.advanceTimersByTime( 1200 );
		expect( shown() ).toBeNull();
	} );

	test( 'a figure that a scroll leaves with less than half in view, and that nothing moves again, has its value after the time of one count', () => {
		run( figure( '120+', '--corex-count-up-duration: 700ms' ) );
		see( 0 );
		see( 0.4 );
		jest.advanceTimersByTime( 699 );
		expect( shown() ).toBe( '0+' );
		jest.advanceTimersByTime( 1 );
		expect( shown() ).toBeNull();
		expect( watched ).toEqual( [] );
	} );

	test( 'a tab in the background gives no frame; the next one ends the count', () => {
		counting( figure( '120+' ) );
		frame( 60000 );
		expect( shown() ).toBeNull();
	} );

	test( 'loaded twice, the script runs once', () => {
		run( figure( '120+' ) );
		jest.isolateModules( () => {
			require( './count-up.js' );
		} );
		expect( observers ).toHaveLength( 1 );
	} );

	test( 'on a page that is still being read it waits for the rest', () => {
		const state = jest
			.spyOn( document, 'readyState', 'get' )
			.mockReturnValue( 'loading' );
		run( '' );
		document.body.innerHTML = figure( '120+' );
		document.dispatchEvent( new window.Event( 'DOMContentLoaded' ) );
		state.mockRestore();
		expect( watched ).toEqual( [ host() ] );
	} );
} );

describe( 'FR-041a: with "always" a figure on screen as the page opens counts too', () => {
	const always = ( value, style ) => figure( value, style, 'always' );

	test( 'once its value has been drawn, over 1.2 seconds, and the page is then as it was printed', () => {
		const html = always( '120+' );
		run( html );
		// The browser's first word comes when it has drawn the page.
		expect( document.body.innerHTML ).toBe( html );
		see( 1 );
		// Before it draws the next frame: on the line of the value, which never leaves the page.
		expect( shown() ).toBe( '0+' );
		expect( layer().style.translate ).toBe( '0 -3px' );
		expect( host().textContent ).toBe( '120+' );
		frame();
		expect( shown() ).toBe( '0+' );
		frame( 600 );
		expect( shown() ).toBe( '60+' );
		frame( 600 );
		expect( shown() ).toBeNull();
		expect( document.body.innerHTML ).toBe( html );
		expect( watched ).toEqual( [] );
		expect( frames ).toEqual( [] );
	} );

	test.each( [ 0.01, 0.2, 0.49 ] )(
		'one with a share of %d on screen counts at once: it neither waits at zero nor jumps back to it',
		( share ) => {
			run( always( '120+' ) );
			see( share );
			frame();
			frame( 600 );
			expect( shown() ).toBe( '60+' );
			frame( 600 );
			expect( shown() ).toBeNull();
		}
	);

	test( 'one out of view as the page opens is as any other: it waits for half of it, for the time of one count', () => {
		run( always( '120+' ) );
		see( 0 );
		see( 0.3 );
		expect( frames ).toEqual( [] );
		jest.advanceTimersByTime( 1199 );
		expect( shown() ).toBe( '0+' );
		jest.advanceTimersByTime( 1 );
		expect( shown() ).toBeNull();
	} );

	test( 'one out of view as the page opens counts when a visitor scrolls to it', () => {
		run( always( '120+' ) );
		see( 0 );
		see( 0.5 );
		frame();
		frame( 600 );
		expect( shown() ).toBe( '60+' );
	} );

	test.each( [ 'Always', 'true', 'open', 'always now' ] )(
		'"%s" is no word of the attribute: the figure on screen stands still, and one below it counts',
		( word ) => {
			run( figure( '120+', '', word ) + figure( '50%', '', word ) );
			see( 1, 0 );
			expect( [ shown( 0 ), shown( 1 ) ] ).toEqual( [ null, '0%' ] );
			expect( frames ).toEqual( [] );
		}
	);

	test( 'a page opened in a tab nobody looks at has its value, and counts once it is looked at', () => {
		run( always( '120+' ) );
		// No word from the observer and no frame, for as long as the tab is behind.
		jest.advanceTimersByTime( 60000 );
		expect( shown() ).toBeNull();
		see( 1 );
		now += 60000;
		frame();
		frame( 600 );
		expect( shown() ).toBe( '60+' );
	} );

	test( 'in a closed tab of the page it counts when it is shown', () => {
		lines = 0;
		run( always( '120+' ) );
		see( 0 );
		lines = 1;
		see( 1 );
		frame();
		frame( 600 );
		expect( shown() ).toBe( '60+' );
	} );

	test.each( [
		[ 'under reduced motion', '120+', () => ( reduced = true ) ],
		[ 'on two lines', '1 300 000', () => ( lines = 2 ) ],
		[ 'when it is not clearly a number', '24/7', () => {} ],
	] )( 'the value is never covered %s', ( _when, value, prepare ) => {
		prepare();
		run( always( value ) );
		expect( shown() ).toBeNull();
		expect( observers ).toEqual( [] );
	} );

	test.each( [
		[
			'the page printed',
			() => window.dispatchEvent( new window.Event( 'beforeprint' ) ),
		],
		[
			'reduced motion switched on',
			() => motionChanges.forEach( ( listener ) => listener() ),
		],
	] )( 'with %s before its first frame it has its value', ( _when, act ) => {
		run( always( '120+' ) );
		see( 1 );
		act();
		expect( shown() ).toBeNull();
		expect( watched ).toEqual( [] );
	} );
} );

describe( 'FR-042: what counts', () => {
	test.each( [
		'Over 120 projects',
		'24/7',
		'',
		'1<b>,300</b>',
		'10<sup>6</sup>',
	] )( '%j is shown as written, and nothing watches it', ( value ) => {
		run( figure( value ) );
		expect( observers ).toEqual( [] );
		expect( shown() ).toBeNull();
	} );

	test( 'a prefix and a suffix in elements of their own stay where they are', () => {
		counting( figure( '<small>$</small>2.5<b>M</b>' ) );
		expect( shown() ).toBe( '0.0' );
		expect( layer().parentElement.previousElementSibling ).toBe(
			host().querySelector( 'small' )
		);
	} );

	test( 'an element with no box of its own is never in view, and nothing watches it', () => {
		run( figure( '120+', 'display: contents' ) );
		expect( observers ).toEqual( [] );
	} );

	test( 'a value below zero shows no minus while the number is zero', () => {
		counting( figure( '-5%' ) );
		expect( shown() ).toBe( '0%' );
		frame( 600 );
		expect( shown() ).toBe( '-3%' );
	} );

	test( 'a point before three digits parts thousands on a German page, and is unclear on an English one', () => {
		run(
			`<div lang="de">${ figure( '1.300' ) }</div><div lang="en-US">${ figure( '1.300' ) }</div><div lang="not a language">${ figure( '1,300' ) }</div>`
		);
		expect( watched ).toEqual( [ host( 0 ), host( 2 ) ] );
	} );

	test( 'text with a see-through fill and no gradient has no colour to count in', () => {
		run(
			figure( '120+', '-webkit-text-fill-color: transparent' ) +
				figure( '120+', '-webkit-text-fill-color: rgba(9, 9, 9, 0)' ) +
				figure( '120+', '-webkit-text-fill-color: rgb(0, 0, 0)' )
		);
		see( 0, 0, 0 );
		expect( watched ).toEqual( [ host( 2 ) ] );
	} );

	test.each( [
		[ 'transparent', false ],
		[ 'rgba(0, 0, 0, 0)', false ],
		[ 'oklch(0.5 0.2 30 / 0)', false ],
		// Faint is a site's own choice where there is no gradient.
		[ 'rgba(0, 0, 0, 0.1)', true ],
		[ 'color(srgb 1 0 0 / 0.05)', true ],
		[ 'rgb(255, 255, 0)', true ],
		[ 'color(srgb 0 0 0)', true ],
	] )( 'in %s a number counts: %s', ( colour, isCounted ) => {
		run( figure( '120+', `-webkit-text-fill-color: ${ colour }` ) );
		see( 0 );
		expect( shown() ).toBe( isCounted ? '0+' : null );
	} );

	test.each( [
		'120<b style="-webkit-text-fill-color: transparent">M</b>',
		'<i style="-webkit-text-fill-color: transparent"></i>120',
	] )(
		'a see-through part beside the number stops nothing: %s',
		( value ) => {
			run( figure( value ) );
			see( 0 );
			expect( shown() ).toBe( '0' );
		}
	);
} );

describe( 'FR-042a: a value drawn by a gradient counts in its own colour', () => {
	const GRADIENT =
		'background-image: linear-gradient(red, blue); background-clip: text;';
	const SEE_THROUGH = '-webkit-text-fill-color: transparent; color: green';
	const DRAWN = `${ GRADIENT } ${ SEE_THROUGH }`;

	const isAsPrinted = ( html, { outerHTML } = {} ) => {
		expect( outerHTML ?? document.body.innerHTML ).toBe( html );
		expect(
			document.querySelector( '[data-corex-count-up-plain]' )
		).toBeNull();
	};

	test( 'the gradient is away while it waits at zero and while it counts, and comes back with the value', () => {
		const html = figure( '120+', DRAWN );
		run( html );
		isAsPrinted( html );
		see( 0 );
		expect( shown() ).toBe( '0+' );
		for ( const act of [ () => see( 1 ), frame, () => frame( 600 ) ] ) {
			act();
			expect( ruleOf( host() ) ).toContain(
				'background-image:none!important'
			);
			expect( ruleOf( host() ) ).toContain(
				'-webkit-text-fill-color:currentcolor!important'
			);
			expect( host().getAttribute( 'style' ) ).toBe( DRAWN );
		}
		expect( shown() ).toBe( '60+' );
		frame( 600 );
		isAsPrinted( html );
	} );

	test.each( [
		[
			'inside the element with the attribute',
			figure( `<b style="${ DRAWN }">120+</b>` ),
			'b',
		],
		[
			'around it',
			`<h2 style="${ GRADIENT }">${ figure( '120+', SEE_THROUGH ) } </h2>`,
			'h2',
		],
	] )( 'the gradient can be on an element %s', ( _where, html, ground ) => {
		counting( html );
		expect( shown() ).toBe( '0+' );
		expect( ruleOf( document.querySelector( ground ) ) ).toContain(
			'background-image:none!important'
		);
		frame( 1200 );
		isAsPrinted( html );
	} );

	test( 'a sign and a unit in elements of their own are not lost with the gradient', () => {
		counting(
			figure(
				`<small style="${ SEE_THROUGH }">$</small>2.5<b style="-webkit-text-fill-color: red">M</b>`,
				DRAWN
			)
		);
		expect( ruleOf( host().querySelector( 'small' ) ) ).toBe(
			'-webkit-text-fill-color:currentcolor!important;'
		);
		expect( ruleOf( host().querySelector( 'b' ) ) ).toBeUndefined();
	} );

	test( 'a gradient under a fill that hides it goes too: a see-through value would show it', () => {
		counting( figure( '120+', GRADIENT ) );
		expect( ruleOf( host() ) ).toBe( 'background-image:none!important;' );
	} );

	test( 'what else the element paints stays: only the layers its text cuts out go', () => {
		counting(
			figure(
				'120+',
				`background-image: linear-gradient(red, rgb(0, 0, 9)), url(box.png); background-clip: text, border-box; background-color: red; ${ SEE_THROUGH }`
			)
		);
		expect( ruleOf( host() ) ).toMatch(
			/^background-image:none,url\("?[^"]*box\.png"?\)!important;-webkit/
		);
	} );

	test( 'a list of clips begins again for the images after it, and a bracket in a name ends nothing', () => {
		counting(
			figure(
				'120+',
				`--real-background-image: url(&quot;a),(b.png&quot;), linear-gradient(red, blue), url(c.png); background-clip: border-box, text; background-color: red; ${ SEE_THROUGH }`
			)
		);
		expect( ruleOf( host() ) ).toMatch(
			/^background-image:url\("[^"]*a\),\(b\.png"\),none,url\("?[^"]*c\.png"?\)!important;-webkit/
		);
	} );

	test( 'what a sheet writes in the element (`::after`) is not lost, whatever fill the value has', () => {
		counting(
			figure( '<b style="-webkit-text-fill-color: red">120+</b>', DRAWN )
		);
		expect( ruleOf( host() ) ).toContain(
			'-webkit-text-fill-color:currentcolor!important'
		);
	} );

	test( 'a colour cut out by the text goes', () => {
		counting(
			figure(
				'120+',
				`background-color: red; background-clip: text; ${ SEE_THROUGH }`
			)
		);
		expect( ruleOf( host() ) ).toContain(
			'background-color:transparent!important'
		);
	} );

	test.each( [
		[
			'its colour is see-through too',
			figure(
				'120+',
				`${ GRADIENT } -webkit-text-fill-color: transparent; color: transparent`
			),
		],
		[
			'its colour is nearly see-through',
			figure(
				'120+',
				`${ GRADIENT } -webkit-text-fill-color: transparent; color: rgba(0, 0, 0, 0.1)`
			),
		],
		[
			'its unit has no colour',
			figure(
				'120<b style="-webkit-text-fill-color: transparent; color: transparent">M</b>',
				DRAWN
			),
		],
		[
			'the gradient draws more than the figure',
			`<h2 style="${ GRADIENT }">${ figure( '120+', SEE_THROUGH ) } projects</h2>`,
		],
		[
			'the background cut out by the text paints nothing',
			figure(
				'120+',
				`background-image: none; background-clip: text; ${ SEE_THROUGH }`
			),
		],
	] )( 'it stands at its value where %s', ( _why, html ) => {
		run( html );
		see( 0 );
		expect( watched ).toEqual( [] );
		isAsPrinted( html );
	} );

	test.each( [
		[ 'a rule of the page wins', () => ( isBeaten = true ) ],
		[
			'a rule of the page keeps the gradient, not the fill,',
			() => ( isGroundBeaten = true ),
		],
		[
			'the browser makes no sheets',
			() =>
				( window.CSSStyleSheet = class {
					constructor() {
						throw new TypeError( 'Illegal constructor' );
					}
				} ),
		],
		[
			'the browser adopts no sheets',
			() => ( document.adoptedStyleSheets = undefined ),
		],
	] )(
		'where %s only that figure stands at its value, and nothing of it is seen',
		( _why, prepare ) => {
			prepare();
			const html = figure( '120+', DRAWN );
			run( html + figure( '50%' ) );
			see( 0, 0 );
			expect( [ shown( 0 ), shown( 1 ) ] ).toEqual( [ null, '0%' ] );
			expect( host().parentElement.outerHTML ).toBe( html );
			expect( watched ).toEqual( [ host( 1 ) ] );
		}
	);

	test.each( [
		[
			'takes the sheets of the page away',
			() => ( document.adoptedStyleSheets = [] ),
		],
		[
			'takes the mark away',
			() => host().removeAttribute( 'data-corex-count-up-plain' ),
		],
	] )(
		'where a site %s while it counts, that figure has its value at the next frame',
		( _what, act ) => {
			run( figure( '120+', DRAWN ) + figure( '50%' ) );
			see( 0, 0 );
			see( 1, 1 );
			frame();
			frame( 300 );
			expect( shown() ).toBe( '30+' );
			act();
			frame( 300 );
			expect( [ shown( 0 ), shown( 1 ) ] ).toEqual( [ null, '25%' ] );
			isAsPrinted( figure( '120+', DRAWN ), host().parentElement );
		}
	);

	test( 'a gradient that comes while the figure waits, as with a dark theme, is taken away before it is seen', () => {
		run( figure( '120+', 'color: green' ) );
		see( 0 );
		expect( document.adoptedStyleSheets ).toEqual( [] );
		host().setAttribute( 'style', DRAWN );
		see( 1 );
		frame();
		frame( 600 );
		expect( shown() ).toBe( '60+' );
		expect( ruleOf( host() ) ).toContain(
			'background-image:none!important'
		);
		frame( 600 );
		isAsPrinted( figure( '120+', DRAWN ) );
	} );

	test( 'a theme’s transitions of what is taken away are ended at once, with those they start, and no other', () => {
		let transitions = [];
		const start = ( transitionProperty, target, then ) => {
			const cancel = jest.fn( () => {
				transitions = transitions.filter(
					( one ) => one.cancel !== cancel
				);
				then?.();
			} );
			transitions.push( {
				transitionProperty,
				effect: { target },
				cancel,
			} );

			return cancel;
		};
		const read = jest.fn( () => transitions );
		document.getAnimations = read;
		run(
			figure( '<b>120+</b>', DRAWN ) +
				figure( '9', DRAWN ) +
				figure( '9', 'color: red' )
		);
		const fill = '-webkit-text-fill-color';
		let inherited;
		const others = [
			start( 'opacity', host( 0 ) ),
			start( 'background-color', host( 2 ) ),
		];
		const taken = [
			start( 'background-image', host( 0 ) ),
			start( 'background-color', host( 1 ) ),
			start( fill, host( 0 ), () => {
				inherited = start( fill, host( 0 ).querySelector( 'b' ) );
			} ),
		];
		see( 0, 0, 0 );
		[ ...taken, inherited ].forEach( ( cancel ) =>
			expect( cancel ).toHaveBeenCalledTimes( 1 )
		);
		// Once for both figures, and again for what the first pass started and to see that none is left.
		expect( read ).toHaveBeenCalledTimes( 3 );

		see( 1, 1, 1 );
		frame();
		const back = start( fill, host( 1 ) );
		frame( 1200 );
		expect( back ).toHaveBeenCalledTimes( 1 );
		others.forEach( ( cancel ) => expect( cancel ).not.toHaveBeenCalled() );
		expect( read ).toHaveBeenCalledTimes( 5 );
	} );

	test.each( [
		[
			'the page printed',
			() => window.dispatchEvent( new window.Event( 'beforeprint' ) ),
		],
		[
			'reduced motion switched on',
			() => motionChanges.forEach( ( listener ) => listener() ),
		],
		[
			'the value come to take two lines',
			() => {
				lines = 2;
				frame( 100 );
			},
		],
		[
			'an error in the middle of the count',
			() => {
				window.KeyframeEffect.prototype.getComputedTiming = () => {
					throw new Error( 'broken' );
				};
				expect( () => frame( 100 ) ).toThrow( 'broken' );
			},
		],
	] )( 'with %s every gradient is back', ( _when, act ) => {
		const html = figure( '120+', DRAWN ) + figure( '9', DRAWN );
		run( html );
		see( 0, 0 );
		see( 1 );
		frame();
		// One sheet for both.
		expect( document.adoptedStyleSheets ).toHaveLength( 1 );
		act();
		// The second waits under the window still where only the first is on two lines.
		see( 1, 1 );
		isAsPrinted( html );
	} );

	test( 'a value a site replaces while it counts leaves no mark on what the gradient was on', () => {
		run(
			`<h2 style="${ GRADIENT }">${ figure( '120+', SEE_THROUGH ) }</h2>`
		);
		see( 0 );
		see( 1 );
		frame();
		expect( ruleOf( document.querySelector( 'h2' ) ) ).toBeDefined();
		lines = 0;
		document.querySelector( 'h2' ).innerHTML = '<b>130+</b>';
		frame( 300 );
		isAsPrinted( `<h2 style="${ GRADIENT }"><b>130+</b></h2>` );
	} );

	test( 'the gradient is back before the running number goes, so no frame has a value with no colour', () => {
		const html = figure( '120+', DRAWN );
		counting( html );
		const cover = layer().parentElement;
		const remove = jest
			.spyOn( cover, 'replaceWith' )
			.mockImplementation( function ( ...given ) {
				expect(
					host().hasAttribute( 'data-corex-count-up-plain' )
				).toBe( false );
				window.Element.prototype.replaceWith.apply( this, given );
			} );
		frame( 1200 );
		expect( remove ).toHaveBeenCalledTimes( 1 );
	} );

	test( 'a page’s own sheets stay where they are', () => {
		const own = { text: '' };
		document.adoptedStyleSheets = [ own ];
		counting( figure( '120+', DRAWN ) );
		expect( document.adoptedStyleSheets ).toEqual( [
			own,
			expect.any( window.CSSStyleSheet ),
		] );
	} );
} );

describe( 'FR-043, FR-044: the value stays in the page, and the running number is only seen', () => {
	test( 'the page’s text is the value from the first frame to the last', () => {
		run( figure( '<a href="/work/">1,300+</a>' ) );
		see( 0 );
		see( 1 );
		for ( const ms of [ 0, 300, 300, 600 ] ) {
			frame( ms );
			expect( host().textContent ).toBe( '1,300+' );
		}
	} );

	test( 'the running number is hidden from a screen reader, takes no room and no press, and cannot be selected', () => {
		counting( figure( '120+' ) );
		const { style } = layer();
		expect( host().querySelector( '[aria-live], [role]' ) ).toBeNull();
		expect( style.position ).toBe( 'absolute' );
		expect( style.userSelect ).toBe( 'none' );
		expect( style.pointerEvents ).toBe( 'none' );
		// FR-042b: the value's own digits, so the number is not set in others as the count ends.
		expect( style.fontVariantNumeric ).toBe( '' );
		// The value holds its room, and is still read: it is see-through, not hidden.
		expect( layer().previousElementSibling.textContent ).toBe( '120+' );
		expect( layer().previousElementSibling.style.opacity ).toBe( '0' );
	} );

	test( 'a value that takes two lines is never covered, not even out of view', () => {
		lines = 2;
		run( figure( '1 300 000' ) );
		expect( observers ).toEqual( [] );
		expect( shown() ).toBeNull();
	} );

	test( 'a figure with no box yet, as in a closed tab, counts when it is shown', () => {
		lines = 0;
		run( figure( '120+' ) );
		see( 0 );
		expect( shown() ).toBe( '0+' );
		lines = 1;
		see( 1 );
		frame();
		frame( 600 );
		expect( shown() ).toBe( '60+' );
	} );

	test( 'a value that comes to take two lines on the way is shown', () => {
		counting( figure( '1 300 000' ) );
		expect( shown() ).toBe( '0' );
		lines = 2;
		frame( 100 );
		expect( shown() ).toBeNull();
	} );

	test( 'the running number stands on the line of the value', () => {
		counting( figure( '120+' ) );
		expect( layer().style.translate ).toBe( '0 -3px' );
	} );

	describe( 'a number 30px wider than its value', () => {
		const PAGE_WIDTH = 375;

		/**
		 * @param {Object} style The style of the text.
		 * @param {number} left  Where the value, 60px wide, starts in a page of 375px.
		 * @param {number} room  The width of the page, where it is another.
		 * @return {Array<string>} How far the cover reaches over the value, at the left and at the right.
		 */
		function reachOf( style, left, room = PAGE_WIDTH ) {
			run( figure( '120+' ) );
			for ( const side of [ 'offsetWidth', 'clientWidth' ] ) {
				jest.spyOn(
					window.HTMLElement.prototype,
					side,
					'get'
				).mockReturnValue( room );
			}
			window.HTMLElement.prototype.getBoundingClientRect = function () {
				const isRunning = this.getRootNode() !== document;
				if ( ! isRunning && ! this.style.cssText.includes( 'unset' ) ) {
					return { left: 0, right: room, width: room };
				}
				const width = isRunning ? 90 : 60;

				return { top: 0, left, right: left + width, width };
			};
			see( 0 );
			jest.spyOn( window, 'getComputedStyle' ).mockReturnValue( {
				direction: 'ltr',
				width: '60px',
				getPropertyValue: () => '',
				...style,
			} );
			see( 1 );

			return [ layer().style.left, layer().style.right ];
		}

		test.each( [
			[ 'start', 'ltr', '0px', '-30px' ],
			[ 'end', 'ltr', '-30px', '0px' ],
			[ 'justify', 'ltr', '0px', '-30px' ],
			[ 'left', 'ltr', '0px', '-30px' ],
			[ 'right', 'ltr', '-30px', '0px' ],
			[ 'center', 'ltr', '-15px', '-15px' ],
			[ '-webkit-center', 'ltr', '-15px', '-15px' ],
			[ 'start', 'rtl', '-30px', '0px' ],
			[ 'end', 'rtl', '0px', '-30px' ],
			[ 'justify', 'rtl', '-30px', '0px' ],
			[ 'left', 'rtl', '0px', '-30px' ],
			[ 'right', 'rtl', '-30px', '0px' ],
			[ 'center', 'rtl', '-15px', '-15px' ],
		] )(
			'aligned to %s, read %s, grows as its text would by itself',
			( textAlign, direction, ...reach ) => {
				expect( reachOf( { textAlign, direction }, 100 ) ).toEqual(
					reach
				);
			}
		);

		test( 'is cut only where the page is narrower than it: a letter may stand a hair out of its own box', () => {
			reachOf( { textAlign: 'center' }, 100 );
			expect( layer().style.overflowX ).toBe( 'visible' );
		} );

		test( 'is cut at both sides of a page it does not fit in', () => {
			expect( reachOf( { textAlign: 'center' }, 10, 80 ) ).toEqual( [
				'-10px',
				'-10px',
			] );
			expect( layer().style.overflowX ).toBe( 'clip' );
		} );

		test.each( [
			[ 5, '-5px', '-25px' ],
			[ 305, '-20px', '-10px' ],
		] )(
			'moves aside where the page ends, and never reaches out of it, from %dpx',
			( left, ...reach ) => {
				expect( reachOf( { textAlign: 'center' }, left ) ).toEqual(
					reach
				);
			}
		);
	} );

	// A box from 100px to 300px in a page of 375px, with a border of 5px and a scrollbar of 10px at its end, so it shows
	// what stands from 105px to 285px. The number is 30px wider than its value of 60px, in the middle.
	test.each( [
		[ 'in the middle of it', 150, '-15px', '-15px' ],
		[ 'by its border', 110, '-5px', '-25px' ],
		[ 'by its scrollbar', 220, '-25px', '-5px' ],
	] )(
		'in a box that clips, the running number moves aside at the sides of the box, %s',
		( _where, left, ...reach ) => {
			run(
				'<div style="overflow-x: hidden"><span data-corex-count-up style="overflow-x: visible">120+</span></div>'
			);
			const clip = document.querySelector( 'div' );
			const sizes = { offsetWidth: 200, clientWidth: 180, clientLeft: 5 };
			for ( const [ side, size ] of Object.entries( sizes ) ) {
				Object.defineProperty( clip, side, { value: size } );
			}
			window.HTMLElement.prototype.getBoundingClientRect = function () {
				if ( this === clip ) {
					return { left: 100, right: 300, width: 200 };
				}
				const width = this.getRootNode() === document ? 60 : 90;

				return { top: 0, left, right: left + width, width };
			};
			see( 0 );
			jest.spyOn( window, 'getComputedStyle' ).mockReturnValue( {
				direction: 'ltr',
				textAlign: 'center',
				width: '60px',
				getPropertyValue: () => '',
			} );
			see( 1 );

			const { style } = layer();
			expect( [ style.left, style.right ] ).toEqual( reach );
		}
	);

	test( 'a space at the edge of the number’s text stays in the page, and out of the running number', () => {
		const html = figure( '<small>$</small> 2.5 <b>M</b>' );
		run( html );
		see( 0 );
		expect( shown() ).toBe( '0.0' );
		expect( layer().previousElementSibling.textContent ).toBe( '2.5' );
		expect( host().textContent ).toBe( '$ 2.5 M' );
		see( 1 );
		frame();
		frame( 1200 );
		expect( document.body.innerHTML ).toBe( html );
		expect( host().childNodes ).toHaveLength( 3 );
	} );

	test( 'a figure that is hidden while it counts has its value when it comes back', () => {
		counting( figure( '120+' ) );
		lines = 0;
		frame( 100 );
		expect( shown() ).toBeNull();
	} );
} );

describe( 'FR-046: the value at once', () => {
	test( 'under reduced motion nothing starts', () => {
		reduced = true;
		run( figure( '120+' ) );
		expect( observers ).toEqual( [] );
	} );

	test( 'reduced motion switched on ends the counts, and those to come', () => {
		run( figure( '120+' ) + figure( '9' ) );
		see( 0, 0 );
		see( 1 );
		frame();
		reduced = true;
		motionChanges.forEach( ( listener ) => listener() );
		expect( [ shown( 0 ), shown( 1 ) ] ).toEqual( [ null, null ] );
		expect( watched ).toEqual( [] );
	} );

	test( 'a page printed during a count prints the values', () => {
		run( figure( '120+' ) + figure( '9' ) );
		see( 0, 0 );
		see( 1 );
		frame();
		window.dispatchEvent( new window.Event( 'beforeprint' ) );
		expect( [ shown( 0 ), shown( 1 ) ] ).toEqual( [ null, null ] );
	} );
} );

describe( 'a script that fails leaves the values, and says so', () => {
	const fail = () => {
		throw new Error( 'broken' );
	};
	const twoFigures = figure( '120+' ) + figure( '9' );

	test( 'a browser that cannot read an easing covers nothing', () => {
		window.KeyframeEffect.prototype.getComputedTiming = undefined;
		expect( () => run( twoFigures ) ).toThrow( TypeError );
		expect( document.body.innerHTML ).toBe( twoFigures );
		expect( observers ).toEqual( [] );
	} );

	test( 'as the figures on screen are covered, and the page opens', () => {
		const html =
			figure( '120+', '', 'always' ) + figure( '9', '', 'always' );
		run( html );
		const { attachShadow } = window.Element.prototype;
		jest.spyOn( window.Element.prototype, 'attachShadow' )
			.mockImplementationOnce( attachShadow )
			.mockImplementation( fail );
		expect( () => see( 1, 1 ) ).toThrow( 'broken' );
		expect( document.body.innerHTML ).toBe( html );
		expect( watched ).toEqual( [] );
	} );

	test( 'as the figures are covered', () => {
		run( twoFigures );
		const { attachShadow } = window.Element.prototype;
		jest.spyOn( window.Element.prototype, 'attachShadow' )
			.mockImplementationOnce( attachShadow )
			.mockImplementation( fail );
		expect( () => see( 0, 0 ) ).toThrow( 'broken' );
		expect( document.body.innerHTML ).toBe( twoFigures );
		expect( watched ).toEqual( [] );
	} );

	test( 'as one comes into view', () => {
		run( twoFigures );
		see( 0, 0 );
		window.HTMLElement.prototype.getClientRects = fail;
		expect( () => see( 1 ) ).toThrow( 'broken' );
		expect( document.body.innerHTML ).toBe( twoFigures );
		expect( watched ).toEqual( [] );
	} );

	test( 'in the middle of a count', () => {
		counting( twoFigures );
		window.KeyframeEffect.prototype.getComputedTiming = fail;
		expect( () => frame( 100 ) ).toThrow( 'broken' );
		expect( document.body.innerHTML ).toBe( twoFigures );
		expect( frames ).toEqual( [] );
	} );
} );

describe( 'FR-080 to FR-082, FR-087: what a theme sets', () => {
	const countOf = ( style ) => {
		counting( figure( '100', style ) );
		let ms = 0;
		while ( shown() !== null ) {
			frame( 50 );
			ms += 50;
		}

		return ms;
	};

	test.each( [
		[ '', 1200 ],
		[ '--corex-count-up-duration: 600ms', 600 ],
		[ '--corex-count-up-duration: .8s', 800 ],
		[ '--wp--custom--count-up--duration: 300ms', 300 ],
		[
			'--wp--custom--count-up--duration: 300ms; --corex-count-up-duration: 2s',
			2000,
		],
		[ '--corex-count-up-duration: soon', 1200 ],
		[ '--corex-count-up-duration: 600', 1200 ],
		[ '--corex-count-up-duration: -2s', 1200 ],
		[ '--corex-count-up-duration: 1.2.3s', 1200 ],
		// WCAG 2.2.2: under five seconds, whatever a theme sets.
		[ '--corex-count-up-duration: 60s', 4500 ],
	] )( 'with "%s" a count takes %d ms', ( style, ms ) => {
		expect( countOf( style ) ).toBe( ms );
	} );

	test( 'a duration of zero switches the count off', () => {
		run( figure( '120+', '--corex-count-up-duration: 0s' ) );
		expect( observers ).toEqual( [] );
	} );

	test.each( [
		[ '', 'cubic-bezier(0.2, 0, 0, 1)' ],
		[ '--corex-count-up-easing: linear', 'linear' ],
		[ '--corex-count-up-easing: bouncy', 'cubic-bezier(0.2, 0, 0, 1)' ],
	] )( 'with "%s" the easing is %s', ( style, easing ) => {
		run( figure( '120+', style ) );
		expect( easings ).toEqual( [ easing ] );
	} );

	test( 'an easing that goes past its end shows no number above the value', () => {
		counting( figure( '120+' ) );
		jest.spyOn(
			window.KeyframeEffect.prototype,
			'getComputedTiming'
		).mockReturnValue( { progress: 1.3 } );
		frame( 600 );
		expect( shown() ).toBe( '120+' );
	} );

	test.each( [
		[ '', 0.5 ],
		[ '--corex-count-up-threshold: 0.9', 0.9 ],
		[ '--corex-count-up-threshold: 7', 0.5 ],
		[ '--corex-count-up-threshold: half', 0.5 ],
	] )(
		'with "%s" a figure counts from a share of %d in view',
		( style, share ) => {
			run( figure( '120+', style ) );
			expect( observers[ 0 ].options.threshold ).toContain( share );
			see( 0 );
			see( share - 0.01 );
			expect( frames ).toEqual( [] );
			see( share );
			expect( frames ).toHaveLength( 1 );
		}
	);

	test( 'with a threshold of 0 a figure counts as soon as any of it is in view', () => {
		run( figure( '120+', '--corex-count-up-threshold: 0' ) );
		see( 0 );
		expect( frames ).toEqual( [] );
		see( 0.01 );
		expect( frames ).toHaveLength( 1 );
	} );
} );
