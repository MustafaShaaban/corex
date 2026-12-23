/**
 * Jest: the carousel's visitor behavior (spec 068, US9 / FR-154, FR-162; spec 136 slice 7, FR-036).
 *
 * jsdom lays nothing out, so each carousel is given a row of slides 100px wide: where a slide sits
 * follows the row's `scrollLeft`, as in a browser (negative right to left), and `scrollTo` stops at the
 * row's end. The tests read where the row went and which dot is marked. The page itself is never asked to
 * scroll: `scrollIntoView` scrolls every ancestor, the page and an outer carousel among them.
 */

const SLIDE = 100;

let observers;
let resized;

/**
 * @param {Object}  options
 * @param {number}  [options.slides]   How many slides.
 * @param {boolean} [options.autoplay] Whether it advances by itself.
 * @param {boolean} [options.kit]      Whether it has any option of spec 149, as one saved before has not.
 * @param {boolean} [options.center]   Whether the current slide stands in the middle.
 * @param {boolean} [options.loop]     Whether the arrows go round.
 * @param {number}  [options.opening]  The index of the slide it opens on.
 * @return {string} A carousel's markup, as the page prints it.
 */
function buildMarkup( {
	slides = 3,
	autoplay = false,
	kit = false,
	center = false,
	loop = false,
	opening = 0,
} = {} ) {
	let dots = '';
	let items = '';
	for ( let i = 0; i < slides; i++ ) {
		const isOpening = kit && i === opening;
		items += `<li class="${
			isOpening ? 'is-opening ' : ''
		}corex-carousel__slide" data-corex-carousel-slide="${ i }">s${ i }</li>`;
		dots += `<button class="corex-carousel__dot" data-corex-carousel-goto="${ i }"${
			i === opening ? ' aria-current="true"' : ''
		}></button>`;
	}
	return (
		`<section class="corex-carousel${
			kit ? ' corex-carousel--kit' : ''
		}${ center ? ' corex-carousel--center' : '' }" data-corex-carousel${
			autoplay ? ' data-corex-carousel-autoplay' : ''
		}${ loop ? ' data-corex-carousel-loop' : '' }>` +
		`<div class="corex-carousel__viewport"><ul class="corex-carousel__track">${ items }</ul></div>` +
		`<div class="corex-carousel__controls">` +
		`<button class="corex-carousel__arrow" data-corex-carousel-prev></button>` +
		`<div class="corex-carousel__dots">${ dots }</div>` +
		`<button class="corex-carousel__arrow" data-corex-carousel-next></button>` +
		`</div></section>`
	);
}

const rowOf = ( root ) => root.querySelector( '.corex-carousel__viewport' );
const slidesOf = ( root ) => Array.from( rowOf( root ).firstChild.children );
const control = ( root, name ) =>
	root.querySelector(
		`:scope > .corex-carousel__controls [data-corex-carousel-${ name }]`
	);
/**
 * @param {Element} root A carousel.
 * @return {Array<number>} The indexes of its marked dots.
 */
const marked = ( root ) =>
	Array.from(
		root.querySelectorAll(
			':scope > .corex-carousel__controls .corex-carousel__dot'
		)
	).flatMap( ( dot, index ) =>
		dot.getAttribute( 'aria-current' ) === 'true' ? [ index ] : []
	);

/**
 * Lays a carousel out: its row starts 50px into the window and shows `perView` slides.
 *
 * @param {Element} root              The carousel.
 * @param {Object}  options
 * @param {number}  [options.perView] Slides in view.
 * @param {boolean} [options.rtl]     Right to left.
 * @param {number}  [options.ring]    The room the row keeps at its two ends for a focus ring.
 * @param {boolean} [options.center]  Whether it keeps room for its first and last slide to stand in the middle.
 */
function layOut(
	root,
	{ perView = 1, rtl = false, ring = 0, center = false } = {}
) {
	const row = rowOf( root );
	const slides = slidesOf( root );
	const width = perView * SLIDE;
	const room = center ? ( width - SLIDE ) / 2 : 0;
	const end = Math.max( 0, slides.length * SLIDE + 2 * room - width );
	let scrolled = 0;

	row.style.direction = rtl ? 'rtl' : 'ltr';
	Object.defineProperty( row, 'scrollLeft', {
		configurable: true,
		get: () => ( rtl ? -scrolled : scrolled ),
	} );
	row.scrollTo = jest.fn( ( { left } ) => {
		scrolled = Math.max( 0, Math.min( end, rtl ? -left : left ) );
		row.dispatchEvent( new window.Event( 'scroll' ) );
	} );
	// An element with a box has one client rect; `display: none` leaves it none.
	row.getClientRects = () => [ {} ];
	row.getBoundingClientRect = () => ( {
		left: 50 - ring,
		right: 50 + width + ring,
	} );
	row.style.paddingLeft = row.style.paddingRight = `${ ring }px`;
	Object.defineProperties( row, {
		clientWidth: { configurable: true, value: width + 2 * ring },
		scrollWidth: { configurable: true, value: width + end + 2 * ring },
	} );
	slides.forEach( ( slide, index ) => {
		slide.getBoundingClientRect = () => {
			const start = room + index * SLIDE - scrolled;
			const left = rtl ? 50 + width - start - SLIDE : 50 + start;

			return { left, right: left + SLIDE };
		};
	} );
}

/** Tells every observer what is in view now, the way a browser does after a scroll: all at once. */
function report() {
	observers.forEach( ( { callback, row, slides } ) => {
		const frame = row.getBoundingClientRect();
		callback(
			slides.map( ( target ) => {
				const box = target.getBoundingClientRect();
				const seen =
					Math.min( box.right, frame.right ) -
					Math.max( box.left, frame.left );
				const intersectionRatio = Math.max( 0, seen ) / SLIDE;

				return {
					target,
					intersectionRatio,
					isIntersecting: intersectionRatio > 0,
				};
			} )
		);
	} );
}

/**
 * A person scrolls the row themselves: they act on it, it moves, the browser reports.
 *
 * @param {Element} root  The carousel.
 * @param {number}  left  Where its `scrollLeft` goes.
 * @param {string}  event What they do.
 */
function scrollByHand( root, left, event = 'wheel' ) {
	rowOf( root ).dispatchEvent( new window.Event( event, { bubbles: true } ) );
	rowOf( root ).scrollTo( { left } );
	report();
}

/**
 * One carousel on the page, laid out and wired.
 *
 * @param {Object} options `buildMarkup()`'s and `layOut()`'s.
 * @return {Element} The carousel.
 */
function setup( options = {} ) {
	document.body.innerHTML = buildMarkup( options );
	const root = document.querySelector( '[data-corex-carousel]' );
	layOut( root, options );
	wire();

	return root;
}

function wire() {
	jest.resetModules();
	require( './view.js' );
	report();
}

beforeEach( () => {
	observers = [];
	window.HTMLElement.prototype.scrollIntoView = jest.fn();
	window.IntersectionObserver = class {
		constructor( callback, { root } ) {
			this.entry = { callback, row: root, slides: [] };
			observers.push( this.entry );
		}
		observe( slide ) {
			this.entry.slides.push( slide );
		}
	};
	resized = [];
	window.ResizeObserver = class {
		constructor( callback ) {
			this.callback = callback;
		}
		observe( element ) {
			resized.push( { element, callback: this.callback } );
		}
	};
	window.matchMedia = jest.fn().mockReturnValue( { matches: false } );
} );

afterEach( () => {
	jest.useRealTimers();
	document.body.innerHTML = '';
} );

describe.each( [
	[ 'left to right', false, 1 ],
	[ 'right to left', true, -1 ],
] )( 'carousel view: the controls, %s', ( _name, rtl, sign ) => {
	test( "Next moves the row by the distance between the next slide's start and its own", () => {
		const root = setup( { rtl } );
		control( root, 'next' ).click();
		expect( rowOf( root ).scrollTo ).toHaveBeenCalledWith( {
			left: sign * SLIDE,
			behavior: 'smooth',
		} );
		control( root, 'next' ).click();
		expect( rowOf( root ).scrollLeft ).toBe( sign * 2 * SLIDE );
	} );

	test( 'Prev stops at the first slide', () => {
		const root = setup( { rtl } );
		control( root, 'next' ).click();
		control( root, 'prev' ).click();
		control( root, 'prev' ).click();
		expect( rowOf( root ).scrollLeft ).toBeCloseTo( 0 );
		expect( marked( root ) ).toEqual( [ 0 ] );
	} );

	test( 'a dot goes straight to its slide', () => {
		const root = setup( { rtl } );
		control( root, 'goto="2"' ).click();
		expect( rowOf( root ).scrollLeft ).toBe( sign * 2 * SLIDE );
		expect( marked( root ) ).toEqual( [ 2 ] );
	} );
} );

test( 'carousel view: moving a carousel never scrolls the page or what is around it', () => {
	jest.useFakeTimers();
	const root = setup( { autoplay: true } );
	jest.advanceTimersByTime( 5000 );
	control( root, 'next' ).click();
	control( root, 'goto="0"' ).click();
	expect( rowOf( root ).scrollTo ).toHaveBeenCalledTimes( 3 );
	expect(
		window.HTMLElement.prototype.scrollIntoView
	).not.toHaveBeenCalled();
} );

test( 'carousel view: under reduced motion the row jumps', () => {
	window.matchMedia = jest.fn().mockReturnValue( { matches: true } );
	const root = setup();
	control( root, 'next' ).click();
	expect( rowOf( root ).scrollTo ).toHaveBeenCalledWith( {
		left: SLIDE,
		behavior: 'auto',
	} );
} );

describe( 'carousel view: the marked dot, with several slides in view', () => {
	const several = { slides: 5, perView: 3 };

	test( 'on load it is the first slide, and Next goes to the second', () => {
		const root = setup( several );
		expect( marked( root ) ).toEqual( [ 0 ] );
		control( root, 'next' ).click();
		report();
		expect( rowOf( root ).scrollLeft ).toBe( SLIDE );
		expect( marked( root ) ).toEqual( [ 1 ] );
	} );

	test.each( [ 'wheel', 'touchstart', 'pointerdown', 'keydown', 'focusin' ] )(
		'after a scroll by hand (%s) it is the first slide at least 60%% in view, and Next goes on from it',
		( event ) => {
			const root = setup( several );
			control( root, 'goto="1"' ).click();
			// The second slide is half out of view: the third is the first one seen.
			scrollByHand( root, 1.5 * SLIDE, event );
			expect( marked( root ) ).toEqual( [ 2 ] );
			// 70% of the second is in view.
			scrollByHand( root, 1.3 * SLIDE, event );
			expect( marked( root ) ).toEqual( [ 1 ] );
			control( root, 'next' ).click();
			expect( rowOf( root ).scrollLeft ).toBeCloseTo( 2 * SLIDE );
		}
	);

	test( 'at the end of the row the arrows go on to the last slide and back, past slides that cannot be first', () => {
		const root = setup( several );
		const steps = [];
		for ( const name of [
			'next',
			'next',
			'next',
			'next',
			'next',
			'prev',
			'prev',
			'prev',
		] ) {
			control( root, name ).click();
			report();
			steps.push( [ marked( root )[ 0 ], rowOf( root ).scrollLeft ] );
		}
		expect( steps ).toEqual( [
			[ 1, 100 ],
			[ 2, 200 ],
			[ 3, 200 ],
			[ 4, 200 ],
			[ 4, 200 ],
			[ 3, 200 ],
			[ 2, 200 ],
			[ 1, 100 ],
		] );
	} );
} );

describe( 'spec 149, FR-012: a slide that takes the focus comes into view, as when a larger view closes', () => {
	/**
	 * @param {Element} root  The carousel.
	 * @param {number}  index The slide whose content takes the focus.
	 */
	function focusIn( root, index ) {
		const button = document.createElement( 'button' );
		slidesOf( root )[ index ].append( button );
		button.focus( { preventScroll: true } );
	}

	test.each( [
		[ 'left to right', false, 1 ],
		[ 'right to left', true, -1 ],
	] )( 'by the shortest way, %s', ( _name, rtl, sign ) => {
		const root = setup( { slides: 5, perView: 3, rtl } );
		focusIn( root, 4 );
		expect( rowOf( root ).scrollLeft ).toBe( sign * 2 * SLIDE );
		focusIn( root, 1 );
		expect( rowOf( root ).scrollLeft ).toBe( sign * SLIDE );
	} );

	test( 'and one in view leaves the row where it is', () => {
		const root = setup( { slides: 5, perView: 3 } );
		focusIn( root, 2 );
		expect( rowOf( root ).scrollTo ).not.toHaveBeenCalled();
	} );
} );

test( 'spec 149, FR-011: the row and the slides are found wherever the source puts them', () => {
	document.body.innerHTML = buildMarkup();
	const root = document.querySelector( '[data-corex-carousel]' );
	const row = rowOf( root );
	layOut( root );
	// A loop's own element around the row, and in it, before the records, a carousel of its own.
	const loop = document.createElement( 'div' );
	row.replaceWith( loop );
	loop.innerHTML = buildMarkup( { slides: 2 } );
	loop.append( row );
	const inner = loop.querySelector( '[data-corex-carousel]' );
	layOut( inner );
	wire();

	control( root, 'next' ).click();
	expect( row.scrollLeft ).toBe( SLIDE );
	expect( rowOf( inner ).scrollTo ).not.toHaveBeenCalled();
} );

describe( 'spec 149, FR-020: a carousel whose slides all fit stands still', () => {
	const isStill = ( root ) => root.classList.contains( 'is-still' );

	test( 'it says so, and no longer when the window leaves room for fewer', () => {
		const root = setup( { kit: true, slides: 3, perView: 3 } );
		resize();
		expect( isStill( root ) ).toBe( true );

		layOut( root, { perView: 2 } );
		resize();
		expect( isStill( root ) ).toBe( false );
	} );

	test( 'a part of a pixel past the row is nothing to scroll', () => {
		const root = setup( { kit: true, slides: 3, perView: 3 } );
		Object.defineProperty( rowOf( root ), 'scrollWidth', {
			value: rowOf( root ).clientWidth + 1,
		} );
		resize();

		expect( isStill( root ) ).toBe( true );
	} );

	test( 'not drawn, in a tab not chosen, it waits until it is', () => {
		const root = setup( { kit: true, slides: 3, perView: 1 } );
		rowOf( root ).getClientRects = () => [];
		Object.defineProperties( rowOf( root ), {
			clientWidth: { value: 0 },
			scrollWidth: { value: 0 },
		} );
		resize();

		expect( isStill( root ) ).toBe( false );
	} );

	test( 'it does not advance by itself', () => {
		jest.useFakeTimers();
		const root = setup( {
			kit: true,
			slides: 3,
			perView: 3,
			autoplay: true,
		} );
		resize();
		jest.advanceTimersByTime( 15000 );

		expect( rowOf( root ).scrollTo ).not.toHaveBeenCalled();
		expect( marked( root ) ).toEqual( [ 0 ] );
	} );

	test( 'FR-029: one saved before its sizes keeps its controls, as it did', () => {
		const root = setup( { slides: 3, perView: 3 } );
		resize();

		expect( isStill( root ) ).toBe( false );
	} );

	test( 'a browser that reports no sizes leaves the controls', () => {
		delete window.ResizeObserver;

		expect( isStill( setup( { kit: true, slides: 3, perView: 3 } ) ) ).toBe(
			false
		);
	} );
} );

/** The browser reports each row's size once it is drawn, and whenever it changes. */
const resize = () => resized.forEach( ( { callback } ) => callback() );
const slideClasses = ( root, name ) =>
	slidesOf( root ).flatMap( ( slide, index ) =>
		slide.classList.contains( name ) ? [ index ] : []
	);
const offeredDots = ( root ) =>
	Array.from( root.querySelectorAll( '.corex-carousel__dot' ) ).filter(
		( dot ) => ! dot.hidden
	).length;
const disabledArrows = ( root ) =>
	[ 'prev', 'next' ].filter(
		( way ) =>
			control( root, way ).getAttribute( 'aria-disabled' ) === 'true'
	);

describe( 'spec 149, FR-022: the slides in view and the current one say so', () => {
	const current = ( root ) =>
		slidesOf( root ).map( ( slide ) =>
			slide.getAttribute( 'aria-current' )
		);

	test.each( [
		[ 'a new carousel', true ],
		[ 'one saved before its options (FR-029)', false ],
	] )( '%s', ( _name, kit ) => {
		const root = setup( { kit, slides: 5, perView: 3 } );
		expect( slideClasses( root, 'is-in-view' ) ).toEqual( [ 0, 1, 2 ] );
		expect( slideClasses( root, 'is-current' ) ).toEqual( [ 0 ] );

		control( root, 'next' ).click();
		report();
		expect( slideClasses( root, 'is-in-view' ) ).toEqual( [ 1, 2, 3 ] );
		expect( slideClasses( root, 'is-current' ) ).toEqual( [ 1 ] );
		expect( current( root ) ).toEqual( [ null, 'true', null, null, null ] );
	} );
} );

describe.each( [
	[ 'left to right', false, 1 ],
	[ 'right to left', true, -1 ],
] )( 'spec 149, FR-023, FR-025: a new carousel, %s', ( _name, rtl, sign ) => {
	/**
	 * Presses arrows, and says after each which dot is marked and where the row stands.
	 *
	 * @param {Element}       root The carousel.
	 * @param {Array<string>} ways `next` or `prev`.
	 * @return {Array<Array<number>>} The dot and the place, from the row's start.
	 */
	const pressed = ( root, ways ) =>
		ways.map( ( way ) => {
			control( root, way ).click();
			report();

			return [ marked( root )[ 0 ], sign * rowOf( root ).scrollLeft ];
		} );

	test( 'has one dot for each place the row can stop, and no press at its end does nothing', () => {
		const root = setup( { rtl, kit: true, slides: 5, perView: 3 } );
		expect( offeredDots( root ) ).toBe( 3 );
		expect(
			pressed( root, [ 'next', 'next', 'next', 'prev', 'prev' ] )
		).toEqual( [
			[ 1, 100 ],
			[ 2, 200 ],
			[ 2, 200 ],
			[ 1, 100 ],
			[ 0, 0 ],
		] );
	} );

	test( 'counts the stops again when the row changes', () => {
		const root = setup( { rtl, kit: true, slides: 8, perView: 4 } );
		expect( offeredDots( root ) ).toBe( 5 );
		layOut( root, { rtl, perView: 2 } );
		resize();
		expect( offeredDots( root ) ).toBe( 7 );
	} );

	test( 'with part of the next slide in view, each slide is a stop and the last stands at the end', () => {
		const root = setup( { rtl, kit: true, slides: 4, perView: 1.3 } );
		expect( offeredDots( root ) ).toBe( 4 );
		expect( pressed( root, [ 'next', 'next', 'next' ] ).at( -1 ) ).toEqual(
			[ 3, 270 ]
		);
	} );

	test( 'with Loop off an arrow at an end is aria-disabled and keeps the focus', () => {
		const root = setup( { rtl, kit: true, slides: 3, perView: 2 } );
		expect( disabledArrows( root ) ).toEqual( [ 'prev' ] );

		const next = control( root, 'next' );
		next.focus();
		next.click();
		expect( disabledArrows( root ) ).toEqual( [ 'next' ] );
		expect( next.disabled ).toBe( false );
		expect( document.activeElement ).toBe( next );

		rowOf( root ).scrollTo.mockClear();
		next.click();
		expect( rowOf( root ).scrollTo ).not.toHaveBeenCalled();
		control( root, 'prev' ).click();
		expect( disabledArrows( root ) ).toEqual( [ 'prev' ] );
	} );

	test( 'with Loop on the arrows go round, over its stops, and neither is disabled', () => {
		const root = setup( {
			rtl,
			kit: true,
			loop: true,
			slides: 4,
			perView: 2,
		} );
		expect( pressed( root, [ 'prev', 'next' ] ) ).toEqual( [
			[ 2, 200 ],
			[ 0, 0 ],
		] );
		expect( disabledArrows( root ) ).toEqual( [] );
	} );

	test( 'the dot follows the row as a person scrolls it, and is the last at its end', () => {
		const root = setup( { rtl, kit: true, slides: 5, perView: 2.5 } );
		scrollByHand( root, sign * 140 );
		expect( marked( root ) ).toEqual( [ 1 ] );
		scrollByHand( root, sign * 250 );
		expect( marked( root ) ).toEqual( [ 3 ] );
		expect( disabledArrows( root ) ).toEqual( [ 'next' ] );
	} );

	test( 'FR-022b: in the middle, every slide is a stop, the first and the last too', () => {
		const root = setup( {
			rtl,
			kit: true,
			center: true,
			slides: 4,
			perView: 3,
		} );
		expect( offeredDots( root ) ).toBe( 4 );
		expect( marked( root ) ).toEqual( [ 0 ] );
		expect( pressed( root, [ 'next', 'next', 'next' ] ) ).toEqual( [
			[ 1, 100 ],
			[ 2, 200 ],
			[ 3, 300 ],
		] );
		expect( slideClasses( root, 'is-in-view' ) ).toEqual( [ 2, 3 ] );
	} );

	test.each( [
		// A slide of which half shows: the row goes on to a place it can stop at.
		[ 'at the start', false, 2.5, 2, 100 ],
		[ 'in the middle', true, 2, 1, 100 ],
	] )(
		'a slide half in view that takes the focus is brought in whole, %s',
		( _where, center, perView, index, place ) => {
			const root = setup( {
				rtl,
				kit: true,
				center,
				slides: 6,
				perView,
			} );
			slidesOf( root )[ index ].dispatchEvent(
				new window.Event( 'focusin', { bubbles: true } )
			);
			expect( sign * rowOf( root ).scrollLeft ).toBe( place );
		}
	);
} );

describe( 'spec 149, FR-022a: the slide a carousel opens on', () => {
	const supports = ( isSupported ) => {
		window.CSS = { supports: () => isSupported };
	};
	const opened = ( options ) =>
		setup( { kit: true, slides: 6, perView: 2, opening: 2, ...options } );

	afterEach( () => {
		delete window.CSS;
	} );

	test.each( [
		[ 'left to right', false, 200 ],
		[ 'right to left', true, -200 ],
	] )(
		'where the browser cannot, the script puts the row there once, with no movement, %s',
		( _name, rtl, left ) => {
			supports( false );
			const root = opened( { rtl } );
			resize();
			resize();

			expect( rowOf( root ).scrollTo.mock.calls ).toEqual( [
				[ { left, behavior: 'instant' } ],
			] );
			expect(
				window.HTMLElement.prototype.scrollIntoView
			).not.toHaveBeenCalled();
		}
	);

	test.each( [
		[ 'at the start', {}, 0 ],
		[ 'in the middle, right to left', { rtl: true, center: true }, 0 ],
		// Chromium 15x stands it at the left, which is the end of this row.
		[ 'but not at the start, right to left', { rtl: true }, 1 ],
	] )(
		'where the style sheet does it, the script leaves the row alone: %s',
		( _name, options, scrolls ) => {
			supports( true );
			const root = opened( options );
			resize();

			expect( rowOf( root ).scrollTo ).toHaveBeenCalledTimes( scrolls );
			expect( slideClasses( root, 'is-current' ) ).toEqual( [ 2 ] );
			expect( marked( root ) ).toEqual( [ 2 ] );
		}
	);

	test( 'it is the current one, though the row stops before it can stand at the start', () => {
		supports( false );
		const root = opened( { opening: 5 } );
		resize();
		report();

		expect( slideClasses( root, 'is-current' ) ).toEqual( [ 5 ] );
		expect( rowOf( root ).scrollLeft ).toBe( 400 );
		expect( marked( root ) ).toEqual( [ 4 ] );
		expect( disabledArrows( root ) ).toEqual( [ 'next' ] );
		control( root, 'prev' ).click();
		expect( rowOf( root ).scrollLeft ).toBe( 300 );
	} );

	test( 'in a tab not chosen it waits until it is drawn', () => {
		supports( false );
		document.body.innerHTML = buildMarkup( {
			kit: true,
			slides: 6,
			opening: 2,
		} );
		const root = document.querySelector( '[data-corex-carousel]' );
		layOut( root );
		const drawn = rowOf( root ).getClientRects;
		rowOf( root ).getClientRects = () => [];
		wire();
		resize();
		expect( rowOf( root ).scrollTo ).not.toHaveBeenCalled();

		rowOf( root ).getClientRects = drawn;
		resize();
		expect( rowOf( root ).scrollLeft ).toBe( 200 );
	} );

	test( 'advancing by itself starts from it, and goes back to the first slide after the last, Loop or not', () => {
		jest.useFakeTimers();
		supports( false );
		const root = opened( { autoplay: true, slides: 5, opening: 2 } );
		const seen = [ 1, 2, 3 ].map( () => {
			jest.advanceTimersByTime( 5000 );
			report();

			return marked( root )[ 0 ];
		} );

		expect( seen ).toEqual( [ 3, 0, 1 ] );
	} );
} );

test( 'spec 149, FR-020, FR-022b: slides that all fit stand still in the middle too, though the row keeps room at its ends', () => {
	const root = setup( { kit: true, center: true, slides: 2, perView: 3 } );
	resize();

	expect( root.classList.contains( 'is-still' ) ).toBe( true );
} );

describe.each( [
	[ 'left to right', false, 1 ],
	[ 'right to left', true, -1 ],
] )(
	'the room a row keeps at its ends for a focus ring is not part of the way to a slide, %s',
	( _name, rtl, sign ) => {
		test( 'the arrows go a slide on, not a slide and a ring', () => {
			const root = setup( { rtl, slides: 4, ring: 4 } );
			control( root, 'next' ).click();

			expect( rowOf( root ).scrollLeft ).toBe( sign * SLIDE );
		} );

		test( 'a slide in view that takes the focus leaves the row where it is', () => {
			const root = setup( { rtl, slides: 4, perView: 2, ring: 4 } );
			slidesOf( root )[ 1 ].dispatchEvent(
				new window.Event( 'focusin', { bubbles: true } )
			);
			expect( rowOf( root ).scrollTo ).not.toHaveBeenCalled();

			slidesOf( root )[ 2 ].dispatchEvent(
				new window.Event( 'focusin', { bubbles: true } )
			);
			expect( rowOf( root ).scrollLeft ).toBe( sign * SLIDE );
		} );
	}
);

describe( 'carousel view: autoplay', () => {
	test( 'opt-in autoplay advances on a timer', () => {
		jest.useFakeTimers();
		const root = setup( { autoplay: true } );
		jest.advanceTimersByTime( 5000 );
		expect( rowOf( root ).scrollLeft ).toBe( SLIDE );
	} );

	test( 'it starts again once the last slide is in view, not once it is first', () => {
		jest.useFakeTimers();
		const root = setup( { autoplay: true, slides: 4, perView: 3 } );
		const seen = [];
		for ( let tick = 0; tick < 4; tick++ ) {
			jest.advanceTimersByTime( 5000 );
			report();
			seen.push( marked( root )[ 0 ] );
		}
		expect( seen ).toEqual( [ 1, 0, 1, 0 ] );
	} );

	test( 'it waits while the carousel is not drawn, in a tab not chosen', () => {
		jest.useFakeTimers();
		const root = setup( { autoplay: true } );
		const drawn = rowOf( root ).getClientRects;
		rowOf( root ).getClientRects = () => [];
		jest.advanceTimersByTime( 15000 );
		expect( rowOf( root ).scrollTo ).not.toHaveBeenCalled();
		expect( marked( root ) ).toEqual( [ 0 ] );

		rowOf( root ).getClientRects = drawn;
		jest.advanceTimersByTime( 5000 );
		expect( marked( root ) ).toEqual( [ 1 ] );
	} );

	test( 'no autoplay timer under reduced motion', () => {
		window.matchMedia = jest.fn().mockReturnValue( { matches: true } );
		jest.useFakeTimers();
		const root = setup( { autoplay: true } );
		jest.advanceTimersByTime( 15000 );
		expect( rowOf( root ).scrollTo ).not.toHaveBeenCalled();
	} );

	test( 'no autoplay timer when the carousel does not opt in', () => {
		jest.useFakeTimers();
		const root = setup( { autoplay: false } );
		jest.advanceTimersByTime( 15000 );
		expect( rowOf( root ).scrollTo ).not.toHaveBeenCalled();
	} );
} );

/**
 * Spec 136 slice 7, edge case "a container block inside itself: each works on its own": a slide
 * holds any blocks, a carousel among them, and each carousel moves its own slides only.
 */
describe( 'carousel view: a carousel inside a slide', () => {
	let outer;
	let inner;

	/**
	 * @param {boolean} autoplay Whether the inner carousel advances by itself.
	 */
	function nest( autoplay = false ) {
		document.body.innerHTML = buildMarkup( { slides: 3 } );
		outer = document.querySelector( '[data-corex-carousel]' );
		// In the first slide, so its elements come before the outer carousel's own.
		slidesOf( outer )[ 0 ].innerHTML = buildMarkup( {
			slides: 2,
			autoplay,
		} );
		inner = outer.querySelector( '[data-corex-carousel]' );
		layOut( outer );
		layOut( inner );
		wire();
	}

	test( 'the arrows and the dots of each move its own row, and mark its own dots', () => {
		nest();
		expect( observers.map( ( { slides } ) => slides ) ).toEqual( [
			slidesOf( outer ),
			slidesOf( inner ),
		] );

		control( inner, 'next' ).click();
		expect( rowOf( inner ).scrollLeft ).toBe( SLIDE );
		expect( rowOf( outer ).scrollTo ).not.toHaveBeenCalled();
		control( outer, 'goto="2"' ).click();
		expect( rowOf( outer ).scrollLeft ).toBe( 2 * SLIDE );
		expect( rowOf( inner ).scrollTo ).toHaveBeenCalledTimes( 1 );
		expect( [ marked( outer ), marked( inner ) ] ).toEqual( [
			[ 2 ],
			[ 1 ],
		] );
	} );

	test( 'an inner carousel that advances by itself leaves the outer one where it is', () => {
		jest.useFakeTimers();
		nest( true );
		jest.advanceTimersByTime( 5000 );
		expect( rowOf( inner ).scrollLeft ).toBe( SLIDE );
		expect( rowOf( outer ).scrollTo ).not.toHaveBeenCalled();
	} );
} );
