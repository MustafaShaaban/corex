/**
 * Jest: the count-up script (spec 149 slice 5, User Story 4; FR-041 to FR-046, FR-082, FR-087), over jsdom. The script
 * is loaded as a page loads it. The test says what the browser would: what is in view, the time of each frame, the
 * lines a value takes, and what the visitor asked of motion. jsdom has no Web Animations, so the easing here is a
 * straight line and what is checked is the easing the script asked for. The same rules run in a real browser in
 * `tests/e2e/count-up.spec.js`.
 */

// A value a script may count to, in an element that may have a style.
const figure = ( value, style = '' ) =>
	`<p><span data-corex-count-up=""${ style && ` style="${ style }"` }>${ value }</span></p>`;

let reduced;
let motionChanges;
let observers;
let watched;
let frames;
let now;
let lines;
let easings;

const host = ( index = 0 ) =>
	document.querySelectorAll( '[data-corex-count-up]' )[ index ];
const layer = ( index = 0 ) =>
	host( index ).querySelector( '[aria-hidden="true"]' );
// The running number a person sees over the value, or `null` when the value itself is shown.
const shown = ( index = 0 ) => layer( index )?.shadowRoot.textContent ?? null;

function run( html ) {
	document.body.innerHTML = html;
	jest.isolateModules( () => {
		require( './count-up.js' );
	} );
}

/**
 * What the observer says: the share of each figure that is in the window.
 *
 * @param {...number} shares From 0 to 1, by figure.
 */
const see = ( ...shares ) =>
	observers.forEach( ( { callback } ) =>
		callback(
			shares.map( ( intersectionRatio, index ) => ( {
				target: host( index ),
				intersectionRatio,
			} ) )
		)
	);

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
	window.HTMLElement.prototype.getClientRects = () =>
		Array.from( { length: lines * 2 }, ( _, box ) => ( {
			top: Math.floor( box / 2 ) * 60,
		} ) );
} );

afterEach( () => {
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
		expect( layer().parentElement.previousSibling ).toBe(
			host().querySelector( 'small' )
		);
	} );

	test( 'a point before three digits parts thousands on a German page, and is unclear on an English one', () => {
		run(
			`<div lang="de">${ figure( '1.300' ) }</div><div lang="en-US">${ figure( '1.300' ) }</div><div lang="not a language">${ figure( '1,300' ) }</div>`
		);
		expect( watched ).toEqual( [ host( 0 ), host( 2 ) ] );
	} );

	test( 'text drawn by its background has no colour of its own to count in', () => {
		run(
			figure( '120+', '-webkit-text-fill-color: transparent' ) +
				figure( '120+', '-webkit-text-fill-color: rgba(9, 9, 9, 0)' ) +
				figure( '120+', '-webkit-text-fill-color: rgb(0, 0, 0)' )
		);
		expect( watched ).toEqual( [ host( 2 ) ] );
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
		expect( style.fontVariantNumeric ).toBe( 'tabular-nums' );
		// The value holds its room, and is still read: it is see-through, not hidden.
		expect( layer().previousElementSibling.textContent ).toBe( '120+' );
		expect( layer().previousElementSibling.style.opacity ).toBe( '0' );
	} );

	test( 'a value that takes two lines, from the start or on the way, is shown and does not count', () => {
		lines = 2;
		run( figure( '1 300 000' ) );
		see( 0 );
		see( 0.2 );
		expect( shown() ).toBeNull();

		lines = 1;
		delete window.corexCountUp;
		observers = [];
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
		[ '--corex-count-up-duration: 1200', 1200 ],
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
