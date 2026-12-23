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
 * in print, and where its value takes more than one line, which one running number cannot cover.
 */
import { numberIn } from './count-up-number';

const FIGURE = '[data-corex-count-up]';

/** CoreX's own values (design 149-D3), where a theme sets none, or one that cannot be read. */
const DURATION = 1200;
const EASING = 'cubic-bezier(0.2, 0, 0, 1)';
const THRESHOLD = 0.5;

/** The longest count, whatever a theme sets: what moves by itself for five seconds needs a Pause button (WCAG 2.2.2). */
const LONGEST = 4500;

/** The share of a figure that is in view for it to be seen. A slide beside the one shown touches the edge, with none. */
const SEEN = 0.01;

/**
 * @param {CSSStyleDeclaration} style The computed style of the element that holds a value.
 * @param {string}              name  What a theme sets.
 * @return {string} The block's own value, then the theme's token; '' with neither.
 */
const setting = ( style, name ) =>
	(
		style.getPropertyValue( `--corex-count-up-${ name }` ) ||
		style.getPropertyValue( `--wp--custom--count-up--${ name }` )
	).trim();

/**
 * @param {string} text A CSS time.
 * @return {number} Its milliseconds, or CoreX's own for what is no time.
 */
function millisecondsOf( text ) {
	const [ , number, unit ] = /^([\d.]+)(m?s)$/i.exec( text ) ?? [];
	const time = Number( number ) * ( /^s$/i.test( unit ) ? 1000 : 1 );

	return Number.isNaN( time ) ? DURATION : Math.min( time, LONGEST );
}

/**
 * @param {string} text The share of a figure that starts its count.
 * @return {number} The share, or CoreX's own for what is none.
 */
const shareOf = ( text ) =>
	text !== '' && text >= 0 && text <= 1 ? Number( text ) : THRESHOLD;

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
 * Covers a text of the page with another of the same style, in the same place. The other is in a shadow tree, so the
 * page's own text never changes.
 *
 * @param {Text} text The text.
 * @return {{write: (words: string) => void, follow: () => boolean, remove: () => void}} Ways to write on the cover, to
 *         stand it on the text again, which says whether it can, and to take it away.
 */
function cover( text ) {
	const layer = span(
		'position: absolute; inset: 0; white-space: nowrap; text-decoration: inherit; font-variant-numeric: tabular-nums; user-select: none; pointer-events: none'
	);
	layer.setAttribute( 'aria-hidden', 'true' );
	const running = document.createElement( 'span' );
	layer.attachShadow( { mode: 'open' } ).append( running );
	const box = span( 'position: relative; text-decoration: inherit' );
	text.replaceWith( box );
	const value = span( 'opacity: 0', text );
	box.append( value, layer );
	let offset = 0;

	return {
		write( words ) {
			if ( running.textContent !== words ) {
				running.textContent = words;
			}
		},
		follow() {
			// Read right to left, one line can have a box for "1,300" and another for its "+".
			const [ first, ...rest ] = value.getClientRects();
			if ( ! first || rest.some( ( { top } ) => top !== first.top ) ) {
				return false;
			}
			// The cover starts where the letters do, and its line where the line does. A late font moves both.
			const apart = first.top - running.getBoundingClientRect().top;
			if ( apart !== 0 ) {
				offset += apart;
				layer.style.translate = `0 ${ offset }px`;
			}

			return true;
		},
		remove: () => box.replaceWith( text ),
	};
}

/**
 * @param {Element} host An element that holds a value.
 * @return {?Object} Its figure, or `null` when it does not count.
 */
function figureOf( host ) {
	const style = window.getComputedStyle( host );
	const duration = millisecondsOf( setting( style, 'duration' ) );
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
	// A text drawn by its background is see-through, and so would the running number be.
	const { webkitTextFillColor: fill } = window.getComputedStyle(
		text.parentElement
	);
	if ( /^(transparent|rgba\(.*, 0\))$/.test( fill ) ) {
		return null;
	}
	const ease = easeOver( setting( style, 'easing' ), duration );
	const before = text.data.slice( 0, number.start - from );
	const after = text.data.slice( number.end - from );

	return {
		host,
		text,
		duration,
		threshold: shareOf( setting( style, 'threshold' ) ),
		wordsAt: ( elapsed ) => before + number.at( ease( elapsed ) ) + after,
	};
}

function start() {
	const lessMotion = window.matchMedia( '(prefers-reduced-motion: reduce)' );
	if ( lessMotion.matches ) {
		return;
	}
	const waiting = new Map();
	document.querySelectorAll( FIGURE ).forEach( ( host ) => {
		const figure = figureOf( host );
		if ( figure ) {
			waiting.set( host, figure );
		}
	} );
	if ( waiting.size === 0 ) {
		return;
	}
	const counting = new Set();

	// The value, as the page was printed: the end of every figure, counted or not.
	function end( figure ) {
		stopWaiting( figure );
		counting.delete( figure );
		figure.cover?.remove();
	}

	function stopWaiting( figure ) {
		clearTimeout( figure.wait );
		waiting.delete( figure.host );
		observer.unobserve( figure.host );
	}

	function onFrame( now ) {
		// Every figure is measured before one is written, so the page is laid out once.
		const covered = [ ...counting ].filter( ( figure ) =>
			figure.cover.follow()
		);
		counting.forEach( ( figure ) => {
			figure.began ??= now;
			const elapsed = now - figure.began;
			if ( elapsed < figure.duration && covered.includes( figure ) ) {
				figure.cover.write( figure.wordsAt( elapsed ) );
			} else {
				end( figure );
			}
		} );
		if ( counting.size > 0 ) {
			window.requestAnimationFrame( onFrame );
		}
	}

	function count( figure ) {
		stopWaiting( figure );
		counting.add( figure );
		if ( counting.size === 1 ) {
			window.requestAnimationFrame( onFrame );
		}
	}

	function onSeen( figure, share ) {
		const isSeen = share >= SEEN;
		clearTimeout( figure.wait );
		if ( ! figure.cover && ! isSeen ) {
			figure.cover = cover( figure.text );
			figure.cover.write( figure.wordsAt( 0 ) );
			return;
		}
		if ( ! isSeen ) {
			return;
		}
		// Its first word, as the script starts, or a value on two lines.
		if ( ! figure.cover?.follow() ) {
			end( figure );
		} else if ( share >= figure.threshold ) {
			count( figure );
		} else {
			figure.wait = setTimeout( () => end( figure ), figure.duration );
		}
	}

	const observer = new window.IntersectionObserver(
		( entries ) =>
			entries.forEach( ( { target, intersectionRatio } ) => {
				const figure = waiting.get( target );
				if ( figure ) {
					onSeen( figure, intersectionRatio );
				}
			} ),
		{
			threshold: [
				SEEN,
				...[ ...waiting.values() ].map(
					( { threshold } ) => threshold
				),
			],
		}
	);
	const endAll = () => [ ...waiting.values(), ...counting ].forEach( end );

	waiting.forEach( ( _figure, host ) => observer.observe( host ) );
	lessMotion.addEventListener( 'change', endAll );
	window.addEventListener( 'beforeprint', endAll );
}

// A page can load the script twice.
if ( ! window.corexCountUp ) {
	window.corexCountUp = true;
	if ( document.readyState === 'loading' ) {
		document.addEventListener( 'DOMContentLoaded', start );
	} else {
		start();
	}
}
