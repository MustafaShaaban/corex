/**
 * Blocks that reveal (spec 149 slice 6, User Story 5; FR-052 to FR-055; design 149-D3). The script WordPress knows as
 * `corex-reveal`. It acts on every `data-corex-reveal`, which `Reveal.php` prints on a block with the "Reveal" setting.
 *
 * What moves is a part of the page: a block, or with "Inner blocks one after another" each of its inner blocks. The page is
 * printed with every part in its place. A part ahead of a visitor, below the window or in a closed tab, is held where its
 * movement begins, and moves to its place once, when its top has come up by the threshold share of the window's height or that
 * share of it is in view. One already in view as the script looks, or passed, is left as it is.
 *
 * One level moves at a time (FR-053b): what is in a part that is held or moves stands in its place there, at full strength. When
 * that part is in its own place, each part in it that is still ahead of the visitor is held from then on. The inner blocks of one
 * block that come up together start one after another (FR-053c).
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

/** On each inner block that moves by itself. Its number, how many come before it, is the sheet's. */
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
 * @param {Element} element An element.
 * @return {boolean} Whether a visitor has yet to reach it.
 */
const isAhead = ( element ) =>
	! isDrawn( element ) ||
	element.getBoundingClientRect().top >= window.innerHeight;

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
 * @param {Element} element  An element.
 * @param {Element} scroller What it scrolls in.
 * @return {boolean} Whether it is out of sight at its side, as in a row that scrolls sideways.
 */
function isAside( element, scroller ) {
	const box = scroller.getBoundingClientRect();
	const { left, right } = element.getBoundingClientRect();

	return left >= box.right || right <= box.left;
}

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
 * @param {Element} host A block that reveals.
 * @return {Array<{host: Element, element: Element}>} What moves of it: the block, or its inner blocks.
 */
function partsOf( host ) {
	const inner = [ ...host.querySelectorAll( `[${ TURN }]` ) ].filter(
		( element ) => element.closest( `[${ BLOCK }]` ) === host
	);

	return ( inner.length ? inner : [ host ] ).map( ( element ) => ( {
		host,
		element,
	} ) );
}

/**
 * How a part moves. Read with it in its place.
 *
 * @param {{host: Element, element: Element}} part A part of the page.
 * @return {{from: Object[], timing: Object, room: number, step: number, longestWait: number, threshold: number}} Where its movement
 *         begins and its time, as `animate()` takes them; the room it has to go down; the time between two inner blocks and the
 *         longest one waits; and the share that starts it.
 */
function movementOf( { host, element } ) {
	const setting = settingsOf( window.getComputedStyle( host ), 'reveal' );
	const duration = millisecondsOf( setting( 'duration' ), DURATION );
	const from = [
		{
			offset: 0,
			opacity:
				opacityOf( setting( 'opacity-start' ) ) *
				window.getComputedStyle( element ).opacity,
		},
	];
	const room = host.getAttribute( BLOCK ).startsWith( 'rise' )
		? roomUnder( element )
		: 0;
	if ( room ) {
		const distance = readable(
			// It takes a length, and nothing else a `translate` does.
			'outline-offset',
			( text ) => `min(${ text }, 0px)`,
			setting( 'distance' ),
			DISTANCE
		);
		from.push( {
			offset: 0,
			translate: `0 max(0px, min(${ distance }, ${ room }px))`,
			composite: 'add',
		} );
	}

	return {
		from,
		timing: {
			duration,
			easing: readable(
				'animation-timing-function',
				( text ) => text,
				setting( 'easing' ),
				EASING
			),
			fill: 'backwards',
		},
		room,
		step: millisecondsOf( setting( 'stagger' ), STAGGER ),
		longestWait: Math.min(
			millisecondsOf( setting( 'stagger-max' ), STAGGER_MAX ),
			LONGEST - duration
		),
		threshold: Math.min(
			shareOf( setting( 'threshold' ), THRESHOLD ),
			ALL
		),
	};
}

/**
 * @param {Element} element What the sheet may be moving, or what is in it.
 * @return {Animation[]} The sheet's movements there.
 */
const openingsIn = ( element ) =>
	element
		.getAnimations( { subtree: true } )
		.filter( ( { animationName } ) => animationName === OPENING );

/**
 * Reads the page with every part in its place, also those the sheet is moving.
 *
 * @param {() => Object} read Reads it.
 * @return {Object} What it read.
 */
function inPlace( read ) {
	const openings = openingsIn( document.documentElement );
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
	// The parts still to be looked at, each after what it is in.
	const left = new Set( hosts.flatMap( partsOf ) );
	// Those not in their place, by their element: held, moving, or moved by the sheet.
	const busy = new Map();
	// Those of them that are held.
	const held = new Set();
	const watchers = new Map();
	// When the next inner block of a block may start.
	const nextStart = new Map();
	// What cuts a part off: read again when the window's size is another.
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

	const unwatch = ( element ) =>
		watchers.forEach( ( pair ) =>
			pair.forEach( ( watcher ) => watcher.unobserve( element ) )
		);

	// In its place, for good.
	function show( part ) {
		left.delete( part );
		held.delete( part );
		busy.delete( part.element );
		unwatch( part.element );
		if ( part.movement ) {
			part.movement.cancel();
		} else {
			endOpening( part.host );
		}
	}

	const showAll = () => [ ...left, ...busy.values() ].forEach( show );

	// What fails leaves no part held. The console still has the error.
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

	// Parts that are in their place now, so what is in them may move.
	const end = orShowAll( ( parts ) => {
		parts.forEach( show );
		holdNext();
	} );

	function endAround( target ) {
		const parts = [ ...left, ...busy.values() ].filter( ( { host } ) =>
			host.contains( target )
		);
		end( parts );

		return parts.length > 0;
	}

	// What tells that a part is reached: its top, or a share of it.
	function watch( { element, threshold } ) {
		if ( ! watchers.has( threshold ) ) {
			const watcher = ( least, options ) =>
				new window.IntersectionObserver(
					orShowAll( ( entries ) =>
						reach(
							entries.filter(
								( { isIntersecting, intersectionRatio } ) =>
									isIntersecting && intersectionRatio >= least
							)
						)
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
			.forEach( ( watcher ) => watcher.observe( element ) );
	}

	/**
	 * Holds a part where its movement begins, and watches it.
	 *
	 * @param {Object} part A part, with how it moves.
	 */
	function hold( part ) {
		const { element, from, timing } = part;
		held.add( part );
		// Of a block the sheet moves, the inner blocks further down are not the sheet's.
		if ( isOpening( part.host ) ) {
			openingsIn( element ).forEach( ( opening ) => opening.cancel() );
		}
		part.movement = element.animate( from, timing );
		part.movement.pause();
		const isOver = () => end( [ part ] );
		// Also when something else on the page cancels it.
		part.movement.finished.then( isOver, isOver );
		watch( part );
	}

	function isInBusy( { parentElement } ) {
		for ( let at = parentElement; at; at = at.parentElement ) {
			if ( busy.has( at ) ) {
				return true;
			}
		}

		return false;
	}

	/**
	 * Takes the parts that are in nothing held or moving, and holds those ahead of the visitor. Every one is read before one is
	 * held, so the page is laid out once for all of them.
	 */
	function holdNext() {
		if ( ! left.size ) {
			return;
		}
		const next = inPlace( () => {
			const ahead = [];
			left.forEach( ( part ) => {
				const { host, element } = part;
				if ( isInBusy( element ) ) {
					return;
				}
				left.delete( part );
				// An element that is no box of its own is never in view.
				if (
					window.getComputedStyle( element ).display !== 'contents' &&
					isAhead( element )
				) {
					Object.assign( part, movementOf( part ) );
					if ( part.timing.duration ) {
						ahead.push( part );
						busy.set( element, part );
						return;
					}
				}
				if ( isOpening( host ) ) {
					busy.set( element, part );
				}
			} );

			return ahead;
		} );
		next.forEach( hold );
	}

	/**
	 * Starts parts that are reached, those of one block one after another.
	 *
	 * @param {Array<{target: Element, boundingClientRect: DOMRect}>} entries Where each is, in the order of the page.
	 */
	function reach( entries ) {
		const now = document.timeline.currentTime;
		const passed = [];
		entries.forEach( ( { target, boundingClientRect } ) => {
			const part = busy.get( target );
			// Both can tell at once, and a movement that is over would start again.
			if ( ! held.delete( part ) ) {
				return;
			}
			if ( boundingClientRect.bottom <= 0 ) {
				passed.push( part );
				return;
			}
			unwatch( target );
			const { host, movement, step, longestWait } = part;
			const delay = Math.min(
				Math.max( ( nextStart.get( host ) ?? now ) - now, 0 ),
				longestWait
			);
			nextStart.set( host, now + delay + step );
			movement.effect.updateTiming( { delay } );
			movement.play();
		} );
		end( passed );
	}

	/**
	 * @param {Object}  part         A part that is held.
	 * @param {Element} part.element What is held.
	 * @param {number}  part.room    The room it had to go down.
	 * @return {boolean} Whether the page has changed, and what is around the part cuts all of it off where it is held.
	 */
	function isCutOff( { element, room } ) {
		if ( ! room ) {
			return false;
		}
		if ( ! cutsOf.has( element ) ) {
			cutsOf.set( element, placeOf( element ).cuts );
		}

		return cutsOf
			.get( element )
			.some(
				( cut ) => element.getBoundingClientRect().top >= footOf( cut )
			);
	}

	// Looks for the parts no watcher can tell of.
	function sweep( { target } ) {
		const scroller = target.scrollingElement ?? target;
		// A row that scrolls sideways only is at its end wherever it is.
		const isEnd =
			scroller.scrollHeight > viewOf( scroller ) && isAtEnd( scroller );
		end( [ ...held ].filter( isCutOff ) );
		if ( isEnd ) {
			reach(
				[ ...held ]
					.map( ( { element } ) => element )
					.filter( ( element ) => {
						const around =
							placeOf( element ).scroller ??
							document.documentElement;

						return (
							scroller.contains( element ) &&
							! isAhead( element ) &&
							isAtEnd( around ) &&
							! isAside( element, around )
						);
					} )
					.map( ( element ) => ( {
						target: element,
						boundingClientRect: element.getBoundingClientRect(),
					} ) )
			);
		}
	}

	// The sheet's movement of a block in view ends like any other, and is never there again.
	function finishOpening( host ) {
		const parts = [ ...busy.values() ].filter(
			( part ) => part.host === host && ! held.has( part )
		);
		if ( ! parts.length ) {
			endOpening( host );
			return;
		}
		const isOver = () => end( parts );
		Promise.all(
			parts
				.flatMap( ( { element } ) => openingsIn( element ) )
				.map( ( { finished } ) => finished )
		).then( isOver, isOver );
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
		holdNext();
		hosts.filter( isOpening ).forEach( finishOpening );

		endAround( named() );
		endAround( document.body.ownerDocument.activeElement );
		document.addEventListener( 'focusin', ( { target } ) =>
			endAround( target )
		);
		window.addEventListener(
			'hashchange',
			orShowAll( () => {
				const target = named();
				if ( endAround( target ) ) {
					// The browser went to where it was held.
					target.scrollIntoView();
				}
			} )
		);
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
