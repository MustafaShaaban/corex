/**
 * Blocks that reveal (spec 149 slice 6, User Story 5; FR-052 to FR-055; design 149-D3). The script WordPress knows as
 * `corex-reveal`. It acts on every `data-corex-reveal`, which `Reveal.php` prints on a block with the "Reveal" setting.
 *
 * The page is printed with every block in its place. A block ahead of a visitor, below the window or in a closed tab as the
 * script starts, is held where its movement begins, and moves to its place once, when its top has come up by the threshold
 * share of the window's height or that share of the block is in view. A block already in view, or passed, is left as it is.
 *
 * What a block held back says is still on the page, so nothing may keep it back: it is shown at once when something in it takes
 * the focus or the address names it, when it was jumped over, in print, under reduced motion, and when anything here
 * fails. It is held only in the step that begins to watch it.
 *
 * And a browser can always tell of a block that is held. It starts no lower than what cuts its content off or scrolls it has room
 * for, so it is where a visitor can see it or scroll to it. The page can change after that, so each scroll is looked at too: a
 * block that what is around it has come to cut off is shown, and at the end of a scroll every block with its top in view moves,
 * however little of it is there. One that is not drawn, in a closed tab or answer, only fades, and is told of when it is drawn.
 *
 * Each movement is one of the browser's own animations and writes nothing on the block. It starts from what the page's CSS says
 * and ends at it, so a block's own opacity, transform and transitions are untouched, and at the end nothing of it is left. While
 * a block is held or moves it has a `translate`, so something `position: fixed` in it stands by the block and not by the
 * window; `position: sticky` is as it was.
 *
 * The blocks that move as the page opens too are the sheet's (`reveal.scss`). Here that is only ended: once, for good.
 */
import './reveal.scss';

import {
	LONGEST,
	millisecondsOf,
	settingsOf,
	shareOf,
	startOnce,
} from './motion';

const BLOCK = 'data-corex-reveal';

/** On an inner block that comes after others: how many. */
const TURN = 'data-corex-reveal-turn';

/** The sheet's animation. */
const OPENING = 'corex-reveal';

/** CoreX's own values (design 149-D3), where a theme sets none, or one that cannot be read. */
const DISTANCE = '1.5rem';
const OPACITY_START = 0.9;
const DURATION = 500;
const EASING = 'cubic-bezier(0.2, 0, 0, 1)';
const STAGGER = 80;
const STAGGER_MAX = 400;
const THRESHOLD = 0.15;

/** Nearly all of a block, for a theme that asks for all: a browser can count a block in view as a hair less. */
const ALL = 0.99;

/** Longer than any page: a block above the window counts as reached. */
const PAGE = '9999999px';

/**
 * @param {string} text The strength a block starts at.
 * @return {number} The strength, from 0 to 1, or CoreX's own for what is no number.
 */
function opacityOf( text ) {
	const opacity = text === '' ? NaN : Number( text );

	return Number.isNaN( opacity )
		? OPACITY_START
		: Math.min( Math.max( opacity, 0 ), 1 );
}

/**
 * @param {string}                   property A CSS property.
 * @param {(text: string) => string} valueOf  Its value, with what a theme sets in it.
 * @param {string}                   text     What a theme sets.
 * @param {string}                   standard CoreX's own.
 * @return {string} What the theme sets, or CoreX's own where the browser cannot read it.
 */
const readable = ( property, valueOf, text, standard ) =>
	window.CSS.supports( property, valueOf( text ) ) ? text : standard;

/**
 * @param {Element} element An element.
 * @return {boolean} Whether it is drawn. In a closed tab or answer it is not, though some browsers still say where it would be.
 */
const isDrawn = ( element ) =>
	element.checkVisibility?.() ?? element.getClientRects().length > 0;

/**
 * @param {Element} host A block that reveals.
 * @return {boolean} Whether a visitor has yet to reach it.
 */
const isAhead = ( host ) =>
	! isDrawn( host ) || host.getBoundingClientRect().top >= window.innerHeight;

/**
 * @param {Element} element An element.
 * @return {{cuts: Element[], scroller: ?Element}} What it stands in: the box it scrolls in, null for the page, and what cuts it off
 *         before that.
 */
function placeOf( element ) {
	const { body, documentElement } = document;
	const isPageOfBody =
		window.getComputedStyle( documentElement ).overflowY === 'visible';
	const cuts = [];
	for (
		let around = element.parentElement;
		around && around !== documentElement;
		around = around.parentElement
	) {
		// The page scrolls by what is set on its body, when nothing is on its root.
		const isPage = around === body && isPageOfBody;
		const { overflowY, contain, contentVisibility, clipPath } =
			window.getComputedStyle( around );
		if ( ! isPage && /auto|scroll/.test( overflowY ) ) {
			return { cuts, scroller: around };
		}
		if (
			( ! isPage && /hidden|clip/.test( overflowY ) ) ||
			/paint|strict|content/.test( contain ) ||
			contentVisibility === 'auto' ||
			/\(/.test( clipPath )
		) {
			cuts.push( around );
		}
	}

	return { cuts, scroller: null };
}

/**
 * @param {Element} cut What cuts its content off.
 * @return {number} How far down the window it does.
 */
const footOf = ( cut ) =>
	cut.getBoundingClientRect().top + cut.clientTop + cut.clientHeight;

/**
 * @param {Element} scroller The page, or a box that scrolls.
 * @return {number} How much of it shows. Of the page that is the window: a phone's is taller once its address bar is away.
 */
const viewOf = ( scroller ) =>
	scroller === document.documentElement
		? window.innerHeight
		: scroller.clientHeight;

/**
 * @param {Element} scroller The page, or a box that scrolls.
 * @return {boolean} Whether there is nothing more to scroll down to.
 */
const isAtEnd = ( scroller ) =>
	scroller.scrollTop + viewOf( scroller ) >= scroller.scrollHeight - 1;

/**
 * How far an element can go down with all of it still in what cuts it off, and before what it scrolls in has more to scroll.
 *
 * @param {Element} element An element.
 * @return {number} The room under it, in pixels. None for one that is not drawn: where it will stand is not known.
 */
function roomUnder( element ) {
	if ( ! isDrawn( element ) ) {
		return 0;
	}
	const { cuts, scroller } = placeOf( element );
	const { top, height } = element.getBoundingClientRect();
	const bottom = top + Math.max( height, element.scrollHeight );
	const contentTop = scroller
		? scroller.getBoundingClientRect().top +
			scroller.clientTop -
			scroller.scrollTop
		: -window.scrollY;
	const { scrollHeight } = scroller ?? document.documentElement;
	const end = Math.min( contentTop + scrollHeight, ...cuts.map( footOf ) );

	return Math.max( Math.floor( end - bottom ), 0 );
}

/**
 * How far down an element is held. A block inside another that is held too goes down with it, so they share the room under
 * them.
 *
 * @param {Element}              element  An element.
 * @param {number}               distance How far down it would be with room for it, in pixels.
 * @param {number}               room     The room under it.
 * @param {Map<Element, number>} falls    How far down each element before it on the page is held, with what holds it.
 * @return {number} Pixels.
 */
function fallOf( element, distance, room, falls ) {
	let around = element.parentElement;
	while ( around && ! falls.has( around ) ) {
		around = around.parentElement;
	}
	const already = falls.get( around ) ?? 0;
	const fall = Math.max( Math.min( distance, room - already ), 0 );
	falls.set( element, already + fall );

	return fall;
}

/**
 * @param {Element} host A block that reveals.
 * @return {(name: string) => string} What is set of a name, on the block or by the theme.
 */
const settingOf = ( host ) =>
	settingsOf( window.getComputedStyle( host ), 'reveal' );

/**
 * @param {Element} host A block that reveals.
 * @return {number} How long it moves, in milliseconds.
 */
const durationOf = ( host ) =>
	millisecondsOf( settingOf( host )( 'duration' ), DURATION );

/**
 * What moves of a block, and how: the block, or its inner blocks one after another. Read with every block in its place.
 *
 * @param {Element}                  host    A block that reveals.
 * @param {(name: string) => string} setting What is set of a name.
 * @return {Array<{host: Element, element: Element, opacity: number, distance: ?string, room: number, timing: Object}>} Each element, the strength it
 *         starts at, how far down it would for a rise, the room it has for that, and its time as `animate()` takes it.
 */
function movementsOf( host, setting ) {
	const isRise = host.getAttribute( BLOCK ).startsWith( 'rise' );
	const opacityStart = opacityOf( setting( 'opacity-start' ) );
	const distance = isRise
		? readable(
				// It takes a length, and nothing else a `translate` does.
				'outline-offset',
				( text ) => `min(${ text }, 0px)`,
				setting( 'distance' ),
				DISTANCE
			)
		: null;
	const easing = readable(
		'animation-timing-function',
		( text ) => text,
		setting( 'easing' ),
		EASING
	);
	const duration = durationOf( host );
	const step = millisecondsOf( setting( 'stagger' ), STAGGER );
	const longestWait = Math.min(
		millisecondsOf( setting( 'stagger-max' ), STAGGER_MAX ),
		LONGEST - duration
	);
	const inner = [ ...host.querySelectorAll( `[${ TURN }]` ) ].filter(
		( element ) => element.closest( `[${ BLOCK }]` ) === host
	);

	return ( inner.length ? inner : [ host ] ).map( ( element ) => {
		// A page can be written by hand.
		const turn = Math.max( Number( element.getAttribute( TURN ) ) || 0, 0 );

		return {
			host,
			element,
			opacity: opacityStart * window.getComputedStyle( element ).opacity,
			distance,
			room: isRise ? roomUnder( element ) : 0,
			timing: {
				duration,
				easing,
				delay: Math.min( turn * step, longestWait ),
				fill: 'backwards',
			},
		};
	} );
}

/**
 * Holds elements where their movements begin.
 *
 * @param {Array<Object>}                                 movements As `movementsOf()` gives them, in the order of the page.
 * @param {(host: Element, animation: Animation) => void} keep      Called with each animation as soon as there is one.
 * @return {Map<Element, number>} How far down each that rises is held, with what holds it.
 */
function holdAll( movements, keep ) {
	const falls = new Map();
	const animations = movements.map(
		( { host, element, opacity, distance, timing } ) => {
			const translate = distance ? `0 max(0px, ${ distance })` : 'none';
			const animation = element.animate(
				[ { offset: 0, opacity, translate } ],
				timing
			);
			keep( host, animation );
			animation.pause();

			return animation;
		}
	);
	// The browser says what each distance is in pixels, for all of them at once.
	const distances = movements.map(
		( { element } ) =>
			Number.parseFloat(
				window.getComputedStyle( element ).translate.split( ' ' )[ 1 ]
			) || 0
	);
	movements.forEach( ( { element, opacity, distance, room }, index ) => {
		const from = [ { offset: 0, opacity } ];
		if ( distance ) {
			from.push( {
				offset: 0,
				translate: `0 ${ fallOf(
					element,
					distances[ index ],
					room,
					falls
				) }px`,
				composite: 'add',
			} );
		}
		animations[ index ].effect.setKeyframes( from );
	} );

	return falls;
}

/** @return {?Element} What the address names. */
function named() {
	try {
		return document.getElementById(
			decodeURIComponent( window.location.hash.slice( 1 ) )
		);
	} catch {
		// Not a name that can be read.
		return null;
	}
}

function start() {
	const hosts = [ ...document.querySelectorAll( `[${ BLOCK }]` ) ];
	// Each block that is held, moves or opens with the page, and its movements.
	const moving = new Map();
	// Those of them not reached yet.
	const waiting = new Set();
	const watchers = new Map();
	// How far down each block that rises is held, and what cuts it off: read again when the window's size is another.
	let falls = new Map();
	const cutsOf = new Map();

	const isOpening = ( host ) =>
		host.getAttribute( BLOCK ).endsWith( ' open' );

	// The sheet has nothing more to move: not when a tab is opened again, nor after a print.
	function endOpening( host ) {
		if ( isOpening( host ) ) {
			host.setAttribute(
				BLOCK,
				host.getAttribute( BLOCK ).slice( 0, -' open'.length )
			);
		}
	}

	const unwatch = ( host ) =>
		watchers.forEach( ( pair ) =>
			pair.forEach( ( watcher ) => watcher.unobserve( host ) )
		);

	// In its place, at once.
	function show( host ) {
		moving.get( host )?.forEach( ( movement ) => movement.cancel() );
		moving.delete( host );
		waiting.delete( host );
		endOpening( host );
		unwatch( host );
	}

	const showAll = () => hosts.forEach( show );

	const showAround = ( target ) =>
		[ ...moving.keys() ]
			.filter( ( host ) => host.contains( target ) )
			.forEach( show );

	// What fails leaves no block held. The console still has the error.
	const orShowAll =
		( step ) =>
		( ...given ) => {
			try {
				step( ...given );
			} catch ( error ) {
				showAll();
				throw error;
			}
		};

	// What tells that a block is reached: its top, or a share of it.
	function watch( host, threshold ) {
		if ( ! watchers.has( threshold ) ) {
			const watcher = ( least, options ) =>
				new window.IntersectionObserver(
					orShowAll( ( entries ) =>
						entries
							.filter(
								( { isIntersecting, intersectionRatio } ) =>
									isIntersecting && intersectionRatio >= least
							)
							.forEach( reach )
					),
					options
				);
			watchers.set( threshold, [
				watcher( 0, {
					rootMargin: `${ PAGE } 0px ${ -threshold * 100 }% 0px`,
				} ),
				watcher( threshold, { threshold } ),
			] );
		}
		watchers
			.get( threshold )
			.forEach( ( watcher ) => watcher.observe( host ) );
	}

	function reach( { target, boundingClientRect } ) {
		// Both can tell at once, and a movement that is over would start again.
		if ( ! waiting.delete( target ) ) {
			return;
		}
		if ( boundingClientRect.bottom <= 0 ) {
			show( target );
			return;
		}
		unwatch( target );
		moving.get( target ).forEach( ( movement ) => movement.play() );
	}

	/**
	 * @param {Element} host A block that is held.
	 * @return {boolean} Whether the page has changed, and what is around the block cuts all of it off where it is held.
	 */
	function isCutOff( host ) {
		if ( ! falls.get( host ) ) {
			return false;
		}
		if ( ! cutsOf.has( host ) ) {
			cutsOf.set( host, placeOf( host ).cuts );
		}

		return cutsOf
			.get( host )
			.some(
				( cut ) => host.getBoundingClientRect().top >= footOf( cut )
			);
	}

	// Looks for the blocks no watcher can tell of.
	function sweep( { target } ) {
		const scroller = target.scrollingElement ?? target;
		// A row that scrolls sideways only is at its end wherever it is.
		const isEnd =
			scroller.scrollHeight > viewOf( scroller ) && isAtEnd( scroller );
		waiting.forEach( ( host ) => {
			if ( isCutOff( host ) ) {
				show( host );
			} else if (
				isEnd &&
				scroller.contains( host ) &&
				! isAhead( host ) &&
				isAtEnd( placeOf( host ).scroller ?? document.documentElement )
			) {
				reach( {
					target: host,
					boundingClientRect: host.getBoundingClientRect(),
				} );
			}
		} );
	}

	/**
	 * Holds each block where its movement begins, and watches it.
	 *
	 * @param {Array<Object>} movements As `movementsOf()` gives them.
	 */
	function hold( movements ) {
		movements.forEach( ( { host } ) => {
			moving.set( host, [] );
			waiting.add( host );
		} );
		falls = holdAll( movements, ( host, animation ) =>
			moving.get( host ).push( animation )
		);
		waiting.forEach( ( host ) =>
			watch(
				host,
				Math.min(
					shareOf( settingOf( host )( 'threshold' ), THRESHOLD ),
					ALL
				)
			)
		);
	}

	/**
	 * Reads the page with every block in its place, also those the sheet is moving.
	 *
	 * @param {() => Object} read Reads it.
	 * @return {Object} What it read.
	 */
	function inPlace( read ) {
		const openings = document
			.getAnimations()
			.filter( ( { animationName } ) => animationName === OPENING );
		const times = openings.map( ( { currentTime } ) => currentTime );
		openings.forEach( ( opening ) => {
			opening.currentTime = LONGEST;
		} );
		const seen = read();
		openings.forEach( ( opening, index ) => {
			opening.currentTime = times[ index ];
		} );

		return seen;
	}

	// The sheet's movement of a block in view: shown at once like any other, and never again.
	function finishOpening( host ) {
		moving.set( host, [] );
		Promise.all(
			host
				.getAnimations( { subtree: true } )
				.filter( ( { animationName } ) => animationName === OPENING )
				.map( ( { finished } ) => finished )
		).then(
			() => show( host ),
			() => {}
		);
	}

	orShowAll( () => {
		const lessMotion = window.matchMedia(
			'(prefers-reduced-motion: reduce)'
		);
		const print = window.matchMedia( 'print' );
		if ( lessMotion.matches || print.matches ) {
			showAll();
			return;
		}
		// Every block is read before one is held, so the page is laid out once for all of them.
		const ahead = inPlace( () =>
			hosts
				.filter(
					( host ) =>
						// An element that is no box of its own is never in view.
						window.getComputedStyle( host ).display !==
							'contents' &&
						durationOf( host ) > 0 &&
						isAhead( host )
				)
				.map( ( host ) => ( {
					host,
					movements: movementsOf( host, settingOf( host ) ),
				} ) )
		);
		ahead.forEach( ( { host } ) => endOpening( host ) );
		hosts.filter( isOpening ).forEach( finishOpening );
		hold( ahead.flatMap( ( { movements } ) => movements ) );

		const showNamed = orShowAll( () => showAround( named() ) );
		showNamed();
		showAround( document.body.ownerDocument.activeElement );
		document.addEventListener(
			'focusin',
			orShowAll( ( { target } ) => showAround( target ) )
		);
		window.addEventListener( 'hashchange', showNamed );
		// A box that scrolls tells only those that listen before it does.
		document.addEventListener( 'scroll', orShowAll( sweep ), {
			capture: true,
			passive: true,
		} );
		window.addEventListener( 'resize', () => cutsOf.clear() );
		window.addEventListener( 'beforeprint', showAll );
		print.addEventListener( 'change', showAll );
		lessMotion.addEventListener( 'change', showAll );
	} )();
}

startOnce( 'corexReveal', start );
