/**
 * Figures that count up (spec 149 slice 5, User Story 4; FR-041 to FR-046; design 149-D3). The script WordPress knows
 * as `corex-count-up`: it acts on every `data-corex-count-up`, CoreX's own (`corex/stat`) or a site's block's.
 *
 * The page is printed with the final value, and the value never leaves it. A figure out of view as the script starts is
 * covered by a running number, at zero, that only the eye gets: the value under it is see-through, so it keeps its room
 * and its lines, and is what a screen reader, a search and a copy find. Once half of the figure is in view the number
 * counts, and then the cover is taken away and the page is as it was printed.
 *
 * It never leaves a number that is not the value standing in sight: a figure in view as the script starts does not
 * count, one that shows less than half and stays there gets its value, and so does every figure under reduced motion,
 * in print, where the script fails, and where its value takes more than one line, which one running number cannot cover.
 * A value drawn by a gradient counts in its own colour, and has its gradient again with the value.
 *
 * With `data-corex-count-up="always"` a figure in view as the script starts counts too, at once, whatever share of it is
 * in view, so no zero waits there. The browser draws its value first, for one frame at least: a figure can be the largest
 * thing on the screen, and one that is first drawn as the count ends would make the page as late as that.
 */
import { giveGradients, isPlain, takeGradients } from './count-up-gradient';
import { numberIn, signed } from './count-up-number';
import { millisecondsOf, settingsOf, shareOf, startOnce } from './motion';

const ATTRIBUTE = 'data-corex-count-up';

/** The attribute's one word: the figure counts in view as the page opens too. */
const ALWAYS = 'always';

/** CoreX's own values (design 149-D3), where a theme sets none, or one that cannot be read. */
const DURATION = 1200;
const EASING = 'cubic-bezier(0.2, 0, 0, 1)';
const THRESHOLD = 0.5;

/** The share of a figure that is in view for it to be seen. A slide beside the one shown touches the edge, with none. */
const SEEN = 0.01;

/**
 * The browser's own reading of a CSS easing, over a count's time. The animation plays nothing.
 *
 * @param {string} easing   A CSS easing. One the browser cannot read is CoreX's own.
 * @param {number} duration The count's milliseconds.
 * @return {(elapsed: number) => number} The share of the value at a time, from 0 to 1.
 */
function easeOver( easing, duration ) {
	const timing = { duration, fill: 'both' };
	let effect;
	try {
		effect = new window.KeyframeEffect( null, null, { ...timing, easing } );
	} catch {
		effect = new window.KeyframeEffect( null, null, {
			...timing,
			easing: EASING,
		} );
	}
	const clock = new window.Animation( effect );

	return ( elapsed ) => {
		clock.currentTime = elapsed;

		return Math.min(
			Math.max( effect.getComputedTiming().progress, 0 ),
			1
		);
	};
}

/**
 * @param {Element} element An element of the page.
 * @return {string} What parts thousands in its language.
 */
function groupIn( element ) {
	try {
		return new Intl.NumberFormat(
			element.closest( '[lang]' )?.lang || 'en',
			{ numberingSystem: 'latn' }
		)
			.formatToParts( 1234567 )
			.find( ( { type } ) => type === 'group' ).value;
	} catch {
		// A `lang` that names no language.
		return ',';
	}
}

/**
 * @param {string}    css   What it looks like, whatever a theme gives a `span`.
 * @param {...string} parts What it holds.
 * @return {HTMLSpanElement} The element.
 */
function span( css, ...parts ) {
	const element = document.createElement( 'span' );
	element.style.cssText = `all: unset; ${ css }`;
	element.append( ...parts );

	return element;
}

/**
 * @param {Iterable<DOMRect>} boxes What a text is drawn in: none in a closed tab, and one or more on a line, as read right
 *                                  to left "1,300" can have one and its "+" another.
 * @return {boolean} Whether no two of them are on different lines.
 */
const areOnOneLine = ( [ first, ...rest ] ) =>
	rest.every( ( { top } ) => top === first.top );

/**
 * @param {Text} text A text of the page.
 * @return {Element} What cuts or scrolls whatever stands beyond its sides: a slide's row, a card, or the page.
 */
function clipOf( text ) {
	let clip = text.parentElement;
	while (
		clip.parentElement &&
		window.getComputedStyle( clip ).overflowX === 'visible'
	) {
		clip = clip.parentElement;
	}

	return clip;
}

/**
 * @param {Element} clip What cuts whatever stands beyond its sides.
 * @return {{left: number, right: number}} Those sides in the window: within its borders and its scrollbar.
 */
function insideOf( clip ) {
	const { left, right, width } = clip.getBoundingClientRect();
	const { offsetWidth, clientWidth, clientLeft } = clip;
	const scale = width / offsetWidth;

	return {
		left: left + clientLeft * scale,
		right: right - ( offsetWidth - clientLeft - clientWidth ) * scale,
	};
}

/**
 * @param {CSSStyleDeclaration} style The computed style of a text.
 * @return {number} The share of what it gains that goes to its left as it grows: none, half or all.
 */
function leftShareOf( { direction, textAlign } ) {
	// `<div align="right">` is `-webkit-right`.
	const align = textAlign.replace( /^-\w+-/, '' );
	if ( align === 'center' ) {
		return 0.5;
	}
	const isEnd = align === 'end';
	const isFromLeft =
		align === 'left' ||
		( align !== 'right' && isEnd === ( direction === 'rtl' ) );

	return isFromLeft ? 0 : 1;
}

/**
 * Covers a text of the page with another of the same style, in the same place. The other is in a shadow tree, so the
 * page's own text never changes.
 *
 * The other can be wider than the value, whose digits it takes: they can have many widths. The cover then grows as the text would
 * by itself, moves aside at the edge of the page or of what clips the figure, and is cut where it has no room at all: it
 * never gives anything more to scroll.
 *
 * @param {Text}    text The text.
 * @param {Element} clip What cuts it.
 * @return {{write: (words: string) => void, measure: () => ?(() => void), remove: () => void}} Ways to write on the cover,
 *         to find its place, which gives the way to put it there or `null` where it has none, and to take it away.
 */
function cover( text, clip ) {
	const layer = span(
		'position: absolute; inset: 0; overflow-x: clip; white-space: nowrap; text-indent: 0; text-align-last: auto; text-decoration: inherit; user-select: none; pointer-events: none'
	);
	layer.setAttribute( 'aria-hidden', 'true' );
	const running = document.createElement( 'span' );
	layer.attachShadow( { mode: 'open' } ).append( running );
	const value = span( 'opacity: 0' );
	const box = span(
		'position: relative; text-decoration: inherit',
		value,
		layer
	);
	// A space at the edge is drawn or not by what is beside it, so it stays outside.
	const printed = text.data;
	const words = printed.trim();
	const edges = printed
		.split( words )
		.map( ( space ) => document.createTextNode( space ) );
	text.replaceWith( edges[ 0 ], box, edges[ 1 ] );
	text.data = words;
	value.append( text );
	let offset = 0;

	return {
		write( next ) {
			if ( running.textContent !== next ) {
				running.textContent = next;
			}
		},
		measure() {
			const lines = value.getClientRects();
			if ( lines.length === 0 || ! areOnOneLine( lines ) ) {
				return null;
			}
			const style = window.getComputedStyle( layer );
			// What is measured is in the window's pixels, and what is set in the figure's own: it can be scaled.
			const scale =
				layer.getBoundingClientRect().width /
					Number.parseFloat( style.width ) || 1;
			const { left, right, width } = value.getBoundingClientRect();
			const number = running.getBoundingClientRect();
			const sides = insideOf( clip );
			const roomLeft = Math.max( left - sides.left, 0 );
			const roomRight = Math.max( sides.right - right, 0 );
			const more = Math.max( number.width - width, 0 );
			const atLeft = Math.min(
				Math.max( more * leftShareOf( style ), more - roomRight ),
				roomLeft
			);
			const toRight = more - atLeft;
			// The line of the number is the value's. A late font moves both.
			offset += ( lines[ 0 ].top - number.top ) / scale;

			return () => {
				layer.style.left = `${ -atLeft / scale }px`;
				layer.style.right = `${
					-Math.min( toRight, roomRight ) / scale
				}px`;
				// Only where it has to be: the ink of a letter can stand a hair out of its own box.
				layer.style.overflowX =
					toRight > roomRight ? 'clip' : 'visible';
				layer.style.translate = `0 ${ offset }px`;
			};
		},
		remove() {
			text.data = printed;
			edges.forEach( ( edge ) => edge.remove() );
			box.replaceWith( text );
		},
	};
}

/**
 * @param {Element} host An element that holds a value.
 * @return {?Object} Its figure, or `null` when it does not count.
 */
function figureOf( host ) {
	const style = window.getComputedStyle( host );
	const setting = settingsOf( style, 'count-up' );
	const duration = millisecondsOf( setting( 'duration' ), DURATION );
	const number = numberIn( host.textContent, () => groupIn( host ) );
	// An element with no box is never in view.
	if ( ! number || ! duration || style.display === 'contents' ) {
		return null;
	}

	// The number is in one text of the page, whatever is around it: not `1<b>,300</b>`.
	const texts = document.createTreeWalker(
		host,
		window.NodeFilter.SHOW_TEXT
	);
	let from = 0;
	while (
		texts.nextNode() &&
		from + texts.currentNode.length <= number.start
	) {
		from += texts.currentNode.length;
	}
	const text = texts.currentNode;
	if ( from + text.length < number.end ) {
		return null;
	}
	const before = text.data.slice( 0, number.start - from ).trimStart();
	const after = text.data.slice( number.end - from ).trimEnd();
	const printed = document.createRange();
	printed.setStart( text, number.start - from - before.length );
	printed.setEnd( text, number.end - from + after.length );
	if ( ! areOnOneLine( printed.getClientRects() ) ) {
		return null;
	}
	const ease = easeOver( setting( 'easing' ), duration );
	const wordsAt = ( elapsed ) =>
		signed( before, number.at( ease( elapsed ) ) ) + after;

	return {
		host,
		text,
		clip: clipOf( text ),
		duration,
		threshold: shareOf( setting( 'threshold' ), THRESHOLD ),
		isAlways: host.getAttribute( ATTRIBUTE ) === ALWAYS,
		wordsAt,
		// Read before anything is covered: a browser that cannot ease a count fails here, and the page has its values.
		first: wordsAt( 0 ),
	};
}

function start() {
	const lessMotion = window.matchMedia( '(prefers-reduced-motion: reduce)' );
	if ( lessMotion.matches ) {
		return;
	}
	const waiting = new Map();
	document.querySelectorAll( `[${ ATTRIBUTE }]` ).forEach( ( host ) => {
		const figure = figureOf( host );
		if ( figure ) {
			waiting.set( host, figure );
		}
	} );
	if ( waiting.size === 0 ) {
		return;
	}
	const counting = new Set();

	const hostsOf = ( figures ) => figures.map( ( { host } ) => host );

	// The value, as the page was printed: the end of every figure, counted or not.
	function end( figures ) {
		giveGradients( hostsOf( figures ) );
		figures.forEach( ( figure ) => {
			stopWaiting( figure );
			counting.delete( figure );
			figure.cover?.remove();
		} );
	}

	function stopWaiting( figure ) {
		clearTimeout( figure.wait );
		waiting.delete( figure.host );
		observer.unobserve( figure.host );
	}

	const endAll = () => end( [ ...waiting.values(), ...counting ] );

	// What fails leaves no figure covered. The console still has the error.
	const orEndAll =
		( step ) =>
		( ...given ) => {
			try {
				step( ...given );
			} catch ( error ) {
				endAll();
				throw error;
			}
		};

	// Every figure is read before one is moved, so the page is laid out once for all of them. One with no place ends: its value
	// has come to take two lines, or its gradient has come back.
	function place( figures ) {
		const places = figures.map(
			( figure ) => isPlain( figure.host ) && figure.cover.measure()
		);
		end( figures.filter( ( _, at ) => ! places[ at ] ) );
		places.filter( Boolean ).forEach( ( move ) => move() );

		return figures.filter( ( _, at ) => places[ at ] );
	}

	const onFrame = orEndAll( ( now ) => {
		const isOver = ( figure ) => now - figure.began >= figure.duration;
		counting.forEach( ( figure ) => {
			figure.began ??= now;
			if ( ! isOver( figure ) ) {
				figure.cover.write( figure.wordsAt( now - figure.began ) );
			}
		} );
		end( [ ...counting ].filter( isOver ) );
		place( [ ...counting ] );
		if ( counting.size > 0 ) {
			window.requestAnimationFrame( onFrame );
		}
	} );

	function count( figure ) {
		stopWaiting( figure );
		counting.add( figure );
		if ( counting.size === 1 ) {
			window.requestAnimationFrame( onFrame );
		}
	}

	function onSeen( shares ) {
		const figures = [ ...shares.keys() ];
		const isSeen = ( figure ) => shares.get( figure ) >= SEEN;
		figures.forEach( ( figure ) => clearTimeout( figure.wait ) );
		// Its first word comes as the script starts, once the browser has drawn the page.
		const opening = figures.filter( ( figure ) => ! figure.cover );
		// Read each time: a gradient can come while a figure waits, as with a dark theme.
		const plain = takeGradients(
			hostsOf(
				figures.filter(
					( figure ) =>
						figure.cover || figure.isAlways || ! isSeen( figure )
				)
			)
		);
		const canCount = ( { host } ) => plain.includes( host );
		end( figures.filter( ( figure ) => ! canCount( figure ) ) );
		opening.filter( canCount ).forEach( ( figure ) => {
			figure.cover = cover( figure.text, figure.clip );
			figure.cover.write( figure.first );
		} );
		place(
			figures.filter(
				( figure ) => canCount( figure ) && isSeen( figure )
			)
		).forEach( ( figure ) => {
			if (
				opening.includes( figure ) ||
				shares.get( figure ) >= figure.threshold
			) {
				count( figure );
			} else {
				figure.wait = setTimeout(
					() => end( [ figure ] ),
					figure.duration
				);
			}
		} );
	}

	const observer = new window.IntersectionObserver(
		orEndAll( ( entries ) =>
			onSeen(
				new Map(
					entries
						.filter( ( { target } ) => waiting.has( target ) )
						.map( ( { target, intersectionRatio } ) => [
							waiting.get( target ),
							intersectionRatio,
						] )
				)
			)
		),
		{
			threshold: [
				SEEN,
				...[ ...waiting.values() ].map(
					( { threshold } ) => threshold
				),
			],
		}
	);

	waiting.forEach( ( _figure, host ) => observer.observe( host ) );
	lessMotion.addEventListener( 'change', endAll );
	window.addEventListener( 'beforeprint', endAll );
}

startOnce( 'corexCountUp', start );
