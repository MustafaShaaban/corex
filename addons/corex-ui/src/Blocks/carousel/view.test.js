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
 * @param {Object}         options
 * @param {number}         [options.slides]   How many slides.
 * @param {boolean|number} [options.autoplay] Whether it advances by itself, or after how many seconds.
 * @param {boolean}        [options.kit]      Whether it has any option of spec 149, as one saved before has not.
 * @param {boolean}        [options.center]   Whether the current slide stands in the middle.
 * @param {boolean}        [options.loop]     Whether the arrows go round.
 * @param {number}         [options.opening]  The index of the slide it opens on.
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
			autoplay
				? ` data-corex-carousel-autoplay="${
						Number( autoplay ) > 1 ? autoplay : ''
					}"`
				: ''
		}${ loop ? ' data-corex-carousel-loop' : '' }>` +
		`<div class="corex-carousel__viewport"><ul class="corex-carousel__track">${ items }</ul></div>` +
		`<div class="corex-carousel__controls">` +
		`<button class="corex-carousel__arrow" data-corex-carousel-prev></button>` +
		`<div class="corex-carousel__dots">${ dots }</div>` +
		`<button class="corex-carousel__arrow" data-corex-carousel-next></button>` +
		( kit && autoplay
			? '<div class="corex-carousel__buttons"><button class="corex-carousel__pause"></button></div>'
			: '' ) +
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
 * @param {number}  [options.size]    How wide each slide is.
 * @param {number}  [options.at]      How far the browser has the row scrolled.
 */
function layOut(
	root,
	{
		perView = 1,
		rtl = false,
		ring = 0,
		center = false,
		size = SLIDE,
		at = 0,
	} = {}
) {
	const row = rowOf( root );
	const slides = slidesOf( root );
	const width = perView * size;
	const room = center ? ( width - size ) / 2 : 0;
	const end = Math.max( 0, slides.length * size + 2 * room - width );
	let scrolled = at;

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
			const start = room + index * size - scrolled;
			const left = rtl ? 50 + width - start - size : 50 + start;

			return { left, right: left + size };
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
	jest.restoreAllMocks();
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

	test( 'shows a dot the page left out, where the row can stop there after all', () => {
		const root = setup( { rtl, kit: true, slides: 5, perView: 3 } );
		const dots = Array.from(
			root.querySelectorAll( '.corex-carousel__dot' )
		);
		dots[ 2 ].setAttribute( 'data-corex-carousel-past', 'phone' );
		resize();
		expect(
			dots.filter( ( dot ) =>
				dot.hasAttribute( 'data-corex-carousel-past' )
			)
		).toEqual( [] );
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
	const opened = ( options ) =>
		setup( { kit: true, slides: 6, perView: 2, opening: 2, ...options } );

	test.each( [
		[ 'left to right', false, 200 ],
		[ 'right to left', true, -200 ],
	] )(
		'where the browser cannot, the script puts the row there once, with no movement, %s',
		( _name, rtl, left ) => {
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
		[ 'at the start', {} ],
		[ 'at the start, right to left', { rtl: true } ],
		[ 'in the middle, right to left', { rtl: true, center: true } ],
		[ 'at the end of the row, before its own place', { opening: 5 }, 400 ],
	] )(
		'where the style sheet does it, the script leaves the row alone: %s',
		( _name, options, at = 200 ) => {
			const root = opened( { at, ...options } );
			resize();

			expect( rowOf( root ).scrollTo ).not.toHaveBeenCalled();
			expect( slideClasses( root, 'is-current' ) ).toEqual( [
				at / SLIDE + ( options.opening ? 1 : 0 ),
			] );
			expect( marked( root ) ).toEqual( [ at / SLIDE ] );
		}
	);

	test.each( [
		// Chromium looks for the slide in the first piece of the page only.
		[ 'in the first piece of a page that comes in two', {} ],
		// Chromium 15x stands the slide at the left, which is the end of this row.
		[ 'right to left', { rtl: true, at: 100 } ],
	] )(
		'where the style sheet put the row elsewhere, the script puts it right: %s',
		( _name, options ) => {
			const root = opened( options );

			expect( Math.abs( rowOf( root ).scrollLeft ) ).toBe( 200 );
			expect( marked( root ) ).toEqual( [ 2 ] );
		}
	);

	test.each( [
		[
			'three slides, all in view and then one',
			{ slides: 3, perView: 3, opening: 2 },
			{ perView: 1 },
			200,
		],
		[
			'a stack on a phone, and then a row',
			{ slides: 6, perView: 6, opening: 4 },
			{ perView: 2 },
			400,
		],
	] )(
		'the row stands on it as the width changes too, until a person moves the row: %s',
		( _name, before, now, place ) => {
			const root = opened( before );
			resize();
			layOut( root, now );
			resize();

			expect( rowOf( root ).scrollLeft ).toBe( place );
			expect( marked( root ) ).toEqual( [ before.opening ] );

			scrollByHand( root, 100 );
			resize();
			expect( rowOf( root ).scrollLeft ).toBe( 100 );
		}
	);

	test( 'a link to another slide is kept as the row changes its size afterwards', () => {
		// Here only as what a browser that reads a curve has: no movement of the script's is on.
		window.KeyframeEffect = function () {};
		const root = opened( { at: 200 } );
		resize();
		// A browser scrolls the row to a link's target itself: no hand is on it.
		rowOf( root ).scrollTo( { left: 300 } );
		expect( marked( root ) ).toEqual( [ 3 ] );

		resize();
		delete window.KeyframeEffect;
		expect( rowOf( root ).scrollLeft ).toBe( 300 );
		expect( marked( root ) ).toEqual( [ 3 ] );
	} );

	test( 'it is the current one, though the row stops before it can stand at the start', () => {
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

/**
 * What the style sheet says of a carousel, which jsdom does not load.
 *
 * @param {Element} element The element it says it of.
 * @param {Object}  values  A property's value by its name.
 */
function styled( element, values ) {
	const real = window.getComputedStyle.bind( window );
	jest.spyOn( window, 'getComputedStyle' ).mockImplementation( ( of ) => {
		const style = real( of );

		return of !== element
			? style
			: new Proxy( style, {
					get: ( _style, name ) =>
						name === 'getPropertyValue'
							? ( property ) => values[ property ] ?? ''
							: style[ name ],
				} );
	} );
}

const focusSlide = ( root, index ) =>
	slidesOf( root )[ index ].dispatchEvent(
		new window.Event( 'focusin', { bubbles: true } )
	);

describe.each( [
	[ 'left to right', false, 1 ],
	[ 'right to left', true, -1 ],
] )(
	'spec 149, FR-023a, FR-026: what takes the focus stands clear, %s',
	( _name, rtl, sign ) => {
		const FADE = {
			'scroll-padding-top': '40px',
			'scroll-padding-bottom': '40px',
		};
		const faded = ( options ) => {
			const root = setup( {
				rtl,
				kit: true,
				slides: 8,
				perView: 3,
				...options,
			} );
			styled( rowOf( root ), FADE );
			// The row is measured again under its style.
			resize();

			return root;
		};
		const place = ( root ) => sign * rowOf( root ).scrollLeft;

		test( 'a slide wider than the row goes to its own stop, the last one too', () => {
			const root = setup( { rtl, kit: true, slides: 3, perView: 0.8 } );
			focusSlide( root, 2 );
			expect( place( root ) ).toBe( 200 );
			focusSlide( root, 1 );
			expect( place( root ) ).toBe( 100 );
		} );

		test( 'a slide under the fade at the end is brought out of it, and one in the clear stays', () => {
			const root = faded();
			focusSlide( root, 1 );
			expect( rowOf( root ).scrollTo ).not.toHaveBeenCalled();
			focusSlide( root, 2 );
			// To the stop of the second slide, which stands clear of the fade at the start.
			expect( place( root ) ).toBe( 60 );
		} );

		test( 'a slide under the fade at the start is brought out of it', () => {
			const root = faded();
			scrollByHand( root, sign * 260 );
			rowOf( root ).scrollTo.mockClear();
			focusSlide( root, 2 );
			expect( place( root ) ).toBe( 160 );
		} );

		test( 'a press on a link under a fade moves nothing, or the press would miss it', () => {
			const root = faded();
			const press = ( type ) =>
				slidesOf( root )[ 2 ].dispatchEvent(
					new window.Event( type, { bubbles: true } )
				);
			press( 'pointerdown' );
			focusSlide( root, 2 );
			expect( rowOf( root ).scrollTo ).not.toHaveBeenCalled();

			press( 'pointerup' );
			focusSlide( root, 2 );
			expect( place( root ) ).toBe( 60 );
		} );

		test( 'at an end of the row there is no fade to clear', () => {
			const root = faded();
			focusSlide( root, 0 );
			expect( rowOf( root ).scrollTo ).not.toHaveBeenCalled();
			scrollByHand( root, sign * 500 );
			rowOf( root ).scrollTo.mockClear();
			expect( root.classList.contains( 'is-unfaded' ) ).toBe( false );
			focusSlide( root, 7 );
			expect( rowOf( root ).scrollTo ).not.toHaveBeenCalled();
			expect( root.classList.contains( 'is-unfaded' ) ).toBe( false );
		} );

		test( 'a slide too wide to stand clear has no fade over it while it holds the focus', () => {
			const root = faded( { perView: 1 } );
			focusSlide( root, 3 );
			// Its own place: any other would cut its end off.
			expect( place( root ) ).toBe( 300 );
			expect( root.classList.contains( 'is-unfaded' ) ).toBe( true );
			slidesOf( root )[ 3 ].dispatchEvent(
				new window.Event( 'focusout', { bubbles: true } )
			);
			expect( root.classList.contains( 'is-unfaded' ) ).toBe( false );
		} );

		test( 'a slide under an arrow a theme lays over the row is brought out from under it', () => {
			const root = setup( { rtl, kit: true, slides: 8, perView: 3 } );
			root.classList.add( 'corex-carousel--sides' );
			wire();
			// 44px wide, 16px inside the row's edge, on the side the row goes on to.
			control( root, 'next' ).getBoundingClientRect = () =>
				rtl
					? { left: 66, right: 110, width: 44 }
					: { left: 290, right: 334, width: 44 };
			focusSlide( root, 2 );
			expect( place( root ) ).toBe( 100 );
		} );
	}
);

describe( 'spec 149, FR-026: a fade shows only on a side where slides are hidden', () => {
	const more = ( root ) =>
		[ 'has-more-before', 'has-more-after' ].map( ( name ) =>
			root.classList.contains( name )
		);

	test.each( [
		[ 'left to right', false, 1 ],
		[ 'right to left', true, -1 ],
	] )( '%s', ( _name, rtl, sign ) => {
		const root = setup( { rtl, kit: true, slides: 5, perView: 3 } );
		expect( more( root ) ).toEqual( [ false, true ] );
		scrollByHand( root, sign * 100 );
		expect( more( root ) ).toEqual( [ true, true ] );
		scrollByHand( root, sign * 200 );
		expect( more( root ) ).toEqual( [ true, false ] );
	} );

	test( 'where every slide fits there is none', () => {
		const root = setup( { kit: true, slides: 3, perView: 3 } );
		resize();
		expect( more( root ) ).toEqual( [ false, false ] );
	} );
} );

describe( 'spec 149, FR-082: how long and by what curve the row moves', () => {
	let asked;

	/** A clock on a straight line, in place of the browser's own reading of a curve. */
	beforeEach( () => {
		asked = [];
		jest.useFakeTimers();
		window.KeyframeEffect = class {
			constructor( _target, _frames, timing ) {
				if ( timing.easing === 'nonsense' ) {
					throw new TypeError();
				}
				asked.push( [ timing.duration, timing.easing ] );
				this.timing = timing;
			}
			getComputedTiming() {
				return {
					progress: Math.min(
						1,
						this.animation.currentTime / this.timing.duration
					),
				};
			}
		};
		window.Animation = class {
			constructor( effect ) {
				effect.animation = this;
			}
		};
	} );
	afterEach( () => {
		delete window.KeyframeEffect;
		delete window.Animation;
	} );

	const moving = ( options ) =>
		setup( { kit: true, slides: 6, perView: 2, ...options } );
	const at = ( root ) => Math.round( rowOf( root ).scrollLeft );

	test( 'as the theme sets them, or CoreX', () => {
		const root = moving();
		control( root, 'next' ).click();
		root.style.setProperty( '--corex-carousel-slide-duration', '0.5s' );
		root.style.setProperty( '--corex-carousel-slide-easing', 'linear' );
		control( root, 'next' ).click();
		root.style.setProperty( '--corex-carousel-slide-easing', 'nonsense' );
		control( root, 'next' ).click();

		expect( asked ).toEqual( [
			[ 320, 'cubic-bezier(0.2, 0, 0, 1)' ],
			[ 500, 'linear' ],
			[ 500, 'cubic-bezier(0.2, 0, 0, 1)' ],
		] );
	} );

	test( 'the row goes there over that time, does not snap on the way, and snaps again', () => {
		const root = moving();
		control( root, 'goto="4"' ).click();
		expect( marked( root ) ).toEqual( [ 4 ] );
		expect( rowOf( root ).style.scrollSnapType ).toBe( 'none' );
		jest.advanceTimersByTime( 160 );
		expect( at( root ) ).toBeGreaterThan( 150 );
		expect( at( root ) ).toBeLessThan( 250 );
		expect( marked( root ) ).toEqual( [ 4 ] );
		jest.advanceTimersByTime( 200 );
		expect( at( root ) ).toBe( 400 );
		expect( rowOf( root ).style.scrollSnapType ).toBe( '' );
	} );

	test( 'a press half way starts from where the row stands', () => {
		const root = moving();
		control( root, 'goto="4"' ).click();
		jest.advanceTimersByTime( 160 );
		const half = at( root );
		control( root, 'goto="0"' ).click();
		jest.advanceTimersByTime( 16 );
		expect( at( root ) ).toBeLessThanOrEqual( half );
		expect( at( root ) ).toBeGreaterThan( half - 60 );
		jest.advanceTimersByTime( 400 );
		expect( at( root ) ).toBe( 0 );
	} );

	test( 'what takes the focus is brought into view the same way, which no browser ends as it gives the focus', () => {
		const root = moving();
		focusSlide( root, 3 );
		expect( asked ).toHaveLength( 1 );
		jest.advanceTimersByTime( 400 );
		expect( at( root ) ).toBe( 200 );
		expect( marked( root ) ).toEqual( [ 2 ] );
	} );

	test( 'FR-022a: where the width changes on the way, the row stands on the slide gone to', () => {
		const root = moving();
		resize();
		control( root, 'goto="3"' ).click();
		jest.advanceTimersByTime( 160 );
		layOut( root, { perView: 2, size: 60, at: 60 } );
		resize();
		jest.advanceTimersByTime( 400 );

		expect( at( root ) ).toBe( 180 );
		expect( marked( root ) ).toEqual( [ 3 ] );
	} );

	test( 'where only its height changes on the way, as a picture comes, it goes on', () => {
		const root = moving();
		resize();
		control( root, 'goto="4"' ).click();
		jest.advanceTimersByTime( 160 );
		const half = at( root );
		resize();
		expect( at( root ) ).toBe( half );
		jest.advanceTimersByTime( 400 );
		expect( at( root ) ).toBe( 400 );
	} );

	test( 'FR-024: a tap on the row while it moves ends the movement, and does not stop the carousel; a swipe after it does', () => {
		const root = moving( { autoplay: 7 } );
		const says = () =>
			root
				.querySelector( '.corex-carousel__pause' )
				.getAttribute( 'aria-label' );
		jest.advanceTimersByTime( 7100 );
		rowOf( root ).dispatchEvent(
			new window.Event( 'touchstart', { bubbles: true } )
		);
		// A browser tells of the scroll in its next frame.
		rowOf( root ).dispatchEvent( new window.Event( 'scroll' ) );
		expect( at( root ) ).toBe( 100 );
		expect( says() ).toBe( 'Pause the slides' );

		rowOf( root ).scrollTo( { left: 130 } );
		expect( says() ).toBe( 'Play the slides' );
	} );

	test( 'a finger on the row ends it', () => {
		const root = moving();
		control( root, 'goto="4"' ).click();
		jest.advanceTimersByTime( 32 );
		rowOf( root ).dispatchEvent(
			new window.Event( 'touchstart', { bubbles: true } )
		);
		expect( rowOf( root ).style.scrollSnapType ).toBe( '' );
		// Where it was going, which is a place it can stop at.
		expect( at( root ) ).toBe( 400 );
		rowOf( root ).scrollTo.mockClear();
		jest.advanceTimersByTime( 400 );
		expect( rowOf( root ).scrollTo ).not.toHaveBeenCalled();
	} );

	test( 'under reduced motion it jumps, and one saved before its options moves as it did (FR-029)', () => {
		control( moving( { kit: false } ), 'next' ).click();
		window.matchMedia = jest.fn().mockReturnValue( { matches: true } );
		const root = moving();
		control( root, 'next' ).click();

		expect( asked ).toEqual( [] );
		expect( at( root ) ).toBe( 100 );
	} );
} );

test.each( [
	[ 'left to right', false, 1 ],
	[ 'right to left', true, -1 ],
] )(
	'spec 149, FR-024: a tap on a row that rests a pixel off its stop does not stop the carousel, %s',
	( _name, rtl, sign ) => {
		const root = setup( {
			rtl,
			kit: true,
			slides: 6,
			perView: 2,
			autoplay: 7,
		} );
		const says = () =>
			root
				.querySelector( '.corex-carousel__pause' )
				.getAttribute( 'aria-label' );
		// Chromium rests so at the last slide of a row with parts of a pixel.
		scrollByHand( root, sign, 'touchstart' );
		expect( says() ).toBe( 'Pause the slides' );
		scrollByHand( root, sign * 2, 'touchstart' );
		expect( says() ).toBe( 'Play the slides' );
	}
);

describe( 'spec 149, FR-024: a carousel that advances by itself', () => {
	const pauseOf = ( root ) => root.querySelector( '.corex-carousel__pause' );
	const says = ( root ) => pauseOf( root ).getAttribute( 'aria-label' );
	const PAUSE = 'Pause the slides';
	const PLAY = 'Play the slides';
	const advancing = ( options ) => {
		jest.useFakeTimers();

		return setup( {
			kit: true,
			slides: 6,
			perView: 2,
			autoplay: 7,
			...options,
		} );
	};
	const after = ( root, seconds ) => {
		jest.advanceTimersByTime( seconds * 1000 );

		return marked( root )[ 0 ];
	};
	const point = ( element, type ) =>
		element.dispatchEvent(
			new window.Event( type, { bubbles: type === 'pointerover' } )
		);

	afterEach( () => {
		Object.defineProperty( document, 'hidden', {
			configurable: true,
			value: false,
		} );
	} );

	test( 'goes on after its own seconds', () => {
		const root = advancing();
		expect( after( root, 6 ) ).toBe( 0 );
		expect( after( root, 1 ) ).toBe( 1 );
		expect( after( root, 7 ) ).toBe( 2 );
	} );

	test( 'has one Pause button, where the page printed it', () => {
		const root = advancing();
		expect(
			root.querySelectorAll( '.corex-carousel__pause' )
		).toHaveLength( 1 );
		expect( pauseOf( root ).parentElement.className ).toBe(
			'corex-carousel__buttons'
		);
		expect( says( root ) ).toBe( PAUSE );
	} );

	test( 'keeps room for its other word, so a press moves nothing', () => {
		const button = pauseOf( advancing() );
		const words = () => [
			button.textContent,
			button.dataset.corexCarouselWord,
		];
		expect( words() ).toEqual( [ 'Pause', 'Play' ] );
		button.click();
		expect( words() ).toEqual( [ 'Play', 'Pause' ] );
	} );

	test( 'Pause stays until Play, wherever the pointer and the focus go, and keeps the focus', () => {
		const root = advancing();
		const button = pauseOf( root );
		button.focus();
		button.click();
		expect( says( root ) ).toBe( PLAY );
		expect( document.activeElement ).toBe( button );
		point( slidesOf( root )[ 0 ], 'pointerover' );
		point( rowOf( root ), 'pointerleave' );
		point( root, 'pointerleave' );
		button.blur();
		expect( after( root, 60 ) ).toBe( 0 );

		button.focus();
		button.click();
		expect( says( root ) ).toBe( PAUSE );
		// The focus is still on it.
		expect( after( root, 7 ) ).toBe( 1 );
	} );

	test.each( [
		[ 'an arrow', ( root ) => control( root, 'next' ).click(), 1 ],
		[ 'a dot', ( root ) => control( root, 'goto="3"' ).click(), 3 ],
		[ 'a swipe', ( root ) => scrollByHand( root, 200, 'touchstart' ), 2 ],
	] )( '%s stops it for good, until Play', ( _name, act, at ) => {
		const root = advancing();
		act( root );
		expect( says( root ) ).toBe( PLAY );
		point( root, 'pointerleave' );
		expect( after( root, 60 ) ).toBe( at );
		pauseOf( root ).click();
		expect( after( root, 7 ) ).toBe( at + 1 );
	} );

	test( 'a finger on a slide that moves nothing does not stop it', () => {
		const root = advancing();
		rowOf( root ).dispatchEvent(
			new window.Event( 'touchstart', { bubbles: true } )
		);
		expect( says( root ) ).toBe( PAUSE );
		expect( after( root, 7 ) ).toBe( 1 );
	} );

	test( 'the focus that moves the row holds it, and stops nothing', () => {
		const root = advancing();
		slidesOf( root )[ 3 ].tabIndex = 0;
		rowOf( root ).dispatchEvent(
			new window.Event( 'keydown', { bubbles: true } )
		);
		slidesOf( root )[ 3 ].focus();
		expect( rowOf( root ).scrollTo ).toHaveBeenCalled();
		expect( says( root ) ).toBe( PAUSE );
		expect( after( root, 60 ) ).toBe( 2 );
		slidesOf( root )[ 3 ].blur();
		expect( after( root, 7 ) ).toBe( 3 );
	} );

	test( 'the focus a tap or a click gives, which shows no ring, does not hold it', () => {
		const root = advancing();
		const row = rowOf( root );
		row.tabIndex = 0;
		row.focus();
		expect( after( root, 60 ) ).toBe( 0 );

		const { matches } = row;
		row.matches = ( selector ) =>
			selector !== ':focus-visible' && matches.call( row, selector );
		expect( after( root, 14 ) ).toBeGreaterThan( 0 );
	} );

	test.each( [ 'iframe', 'video' ] )(
		'a player (%s) in use holds it, though a click shows no ring there',
		( tag ) => {
			const root = advancing();
			const media = document.createElement( tag );
			media.tabIndex = 0;
			const { matches } = media;
			media.matches = ( selector ) =>
				selector !== ':focus-visible' &&
				matches.call( media, selector );
			slidesOf( root )[ 0 ].append( media );
			media.focus();
			expect( after( root, 60 ) ).toBe( 0 );
		}
	);

	const playerIn = ( root, tag, state ) => {
		const player = document.createElement( tag );
		const set = ( values ) =>
			Object.entries( values ).forEach( ( [ name, value ] ) =>
				Object.defineProperty( player, name, {
					configurable: true,
					value,
				} )
			);
		set( { paused: true, ended: false, muted: false, ...state } );
		slidesOf( root )[ 0 ].append( player );

		// A player's events do not bubble.
		return ( type, values ) => {
			set( values );
			player.dispatchEvent( new window.Event( type ) );
		};
	};

	test.each( [
		[ 'video', 'pause', { paused: true } ],
		[ 'audio', 'ended', { ended: true } ],
		[ 'video', 'volumechange', { muted: true } ],
	] )(
		'a %s that plays with sound holds it without the focus, until %s, and then a whole interval passes',
		( tag, type, values ) => {
			const root = advancing();
			const tell = playerIn( root, tag );
			jest.advanceTimersByTime( 6000 );
			tell( 'play', { paused: false } );
			expect( after( root, 30 ) ).toBe( 0 );

			jest.advanceTimersByTime( 3000 );
			tell( type, values );
			expect( after( root, 6 ) ).toBe( 0 );
			expect( after( root, 1 ) ).toBe( 1 );
		}
	);

	test( 'a video that plays without sound, as a background does, holds nothing', () => {
		const root = advancing();
		playerIn( root, 'video', { paused: false, muted: true } );
		expect( after( root, 7 ) ).toBe( 1 );
	} );

	test( 'the pointer on the slides holds it, on the controls it does not, and then a whole interval passes', () => {
		const root = advancing();
		jest.advanceTimersByTime( 6000 );
		point( slidesOf( root )[ 1 ], 'pointerover' );
		expect( after( root, 30 ) ).toBe( 0 );
		point( pauseOf( root ), 'pointerover' );
		expect( says( root ) ).toBe( PAUSE );
		expect( after( root, 6 ) ).toBe( 0 );
		expect( after( root, 1 ) ).toBe( 1 );

		point( slidesOf( root )[ 1 ], 'pointerover' );
		jest.advanceTimersByTime( 3000 );
		point( root, 'pointerleave' );
		expect( after( root, 6 ) ).toBe( 1 );
		expect( after( root, 1 ) ).toBe( 2 );
	} );

	test( 'a hidden page holds it', () => {
		const root = advancing();
		Object.defineProperty( document, 'hidden', {
			configurable: true,
			value: true,
		} );
		document.dispatchEvent( new window.Event( 'visibilitychange' ) );
		expect( after( root, 60 ) ).toBe( 0 );
		Object.defineProperty( document, 'hidden', {
			configurable: true,
			value: false,
		} );
		document.dispatchEvent( new window.Event( 'visibilitychange' ) );
		expect( after( root, 7 ) ).toBe( 1 );
	} );

	test.each( [
		[
			'the larger view of WordPress',
			'<div role="dialog" aria-modal="true"></div>',
		],
		[ 'a dialog', '<dialog open></dialog>' ],
	] )( 'open over the page, %s holds it', ( _name, markup ) => {
		const root = advancing();
		document.body.insertAdjacentHTML( 'beforeend', markup );
		const dialog = document.body.lastElementChild;
		dialog.getClientRects = () => [ {} ];
		expect( after( root, 60 ) ).toBe( 0 );
		dialog.remove();
		expect( after( root, 14 ) ).toBeGreaterThan( 0 );
	} );

	test( 'a dialog closed by `visibility` or `opacity` alone does not hold it', () => {
		const root = advancing();
		document.body.insertAdjacentHTML(
			'beforeend',
			'<div role="dialog" aria-modal="true"></div>'
		);
		const dialog = document.body.lastElementChild;
		dialog.getClientRects = () => [ {} ];
		let isOpen = true;
		dialog.checkVisibility = ( { visibilityProperty, opacityProperty } ) =>
			isOpen || ! visibilityProperty || ! opacityProperty;
		expect( after( root, 60 ) ).toBe( 0 );
		isOpen = false;
		expect( after( root, 14 ) ).toBeGreaterThan( 0 );
	} );

	test( 'a dialog it stands in does not hold it, nor one that is not shown', () => {
		const root = advancing();
		const around = document.createElement( 'dialog' );
		around.setAttribute( 'open', '' );
		around.getClientRects = () => [ {} ];
		root.before( around );
		around.append( root );
		document.body.insertAdjacentHTML(
			'beforeend',
			'<div role="dialog" aria-modal="true" hidden></div>'
		);
		expect( after( root, 7 ) ).toBe( 1 );
	} );

	test( 'under reduced motion it never moves, asked for later too', () => {
		const root = advancing();
		window.matchMedia.mock.results.forEach( ( { value } ) => {
			value.matches = true;
		} );
		expect( after( root, 60 ) ).toBe( 0 );
	} );

	test( 'a carousel that does not advance has no Pause', () => {
		expect( pauseOf( setup( { kit: true } ) ) ).toBeNull();
	} );

	describe( 'FR-029: one saved before its options', () => {
		const saved = () => advancing( { kit: false, autoplay: true } );

		test( 'gets the button after its other controls, and Pause stays until Play', () => {
			const root = saved();
			const button = pauseOf( root );
			expect( button.parentElement.lastElementChild ).toBe( button );
			expect( button.parentElement.className ).toBe(
				'corex-carousel__controls'
			);
			button.focus();
			button.click();
			point( root, 'pointerleave' );
			button.blur();
			expect( after( root, 60 ) ).toBe( 0 );
			button.focus();
			button.click();
			expect( after( root, 5 ) ).toBe( 1 );
		} );

		test( 'its arrows hold it only while the pointer or the focus is in the carousel, as they did', () => {
			const root = saved();
			const next = control( root, 'next' );
			point( next, 'pointerover' );
			next.click();
			// Eleven steps of five seconds, which bring no carousel of six back to where it was.
			expect( after( root, 58 ) ).toBe( 1 );
			expect( says( root ) ).toBe( PAUSE );
			point( root, 'pointerleave' );
			expect( after( root, 5 ) ).toBe( 2 );
		} );
	} );
} );
