/**
 * A figure drawn by a gradient that its text cuts out (`background-clip: text`), while it counts (spec 149, FR-042a).
 *
 * The final value is see-through under the running number, but a browser can still cut the background out with it, and its
 * shape would stand behind the number. The background is therefore away for as long as the figure is covered, and what
 * was see-through is drawn in its own `color`.
 *
 * It is done by a mark on the element and a rule for that mark, so the element's own `style` is never touched. The rule can
 * lose, to an `!important` in the element's `style` or in a layer of the theme's. So nothing is promised of it: the page is
 * read once it is there (`isPlain`), and a figure that still shows a gradient, or no number, has its value instead.
 */

const MARK = 'data-corex-count-up-plain';

/** What is taken away and given back. A theme's transition of it, as in `transition: all`, would show it on the way. */
const TAKEN = /^(background-(image|color)|-webkit-text-fill-color)$/;

const OWN_COLOUR = '-webkit-text-fill-color:currentcolor!important;';

/** The most a colour can cover and still not be seen: a number in it would look like no number. */
const FAINT = 0.1;

/** The elements that are changed now, each with what its rule says. */
const changed = new Map();

/** What the rules say, each once. A mark is a place in this list. */
const looks = [];

let sheet;

const styleOf = ( element ) => window.getComputedStyle( element );

/**
 * @param {string} colour A colour, as a computed style has it: `rgba(0, 0, 0, 0)`, `oklch(0.5 0.2 30 / 0)`.
 * @return {boolean} Whether it is not seen, or hardly.
 */
const isSeeThrough = ( colour ) =>
	colour === 'transparent' ||
	/(?:^rgba\(.*,|\/) ([\d.e-]+)\)$/.exec( colour )?.[ 1 ] <= FAINT;

const hasNoFill = ( element ) =>
	isSeeThrough( styleOf( element ).webkitTextFillColor );

/**
 * @param {string} list A list, as a computed style has it.
 * @return {Array<string>} Its parts. A comma in brackets or in quotes parts nothing.
 */
function partsOf( list ) {
	const parts = [ '' ];
	let depth = 0;
	for ( const sign of list.match( /"(?:\\.|[^"\\])*"|[^]/g ) ) {
		depth += ( sign === '(' ) - ( sign === ')' );
		if ( sign === ',' && depth === 0 ) {
			parts.push( '' );
		} else {
			parts[ parts.length - 1 ] += sign;
		}
	}

	return parts.map( ( part ) => part.trim() );
}

/**
 * @param {Element} element An element.
 * @return {string} What takes away the part of its background that its text cuts out, and nothing else of it: '' with none.
 */
function withoutTextLayers( element ) {
	const style = styleOf( element );
	const clips = style.getPropertyValue( 'background-clip' ).split( ', ' );
	if ( ! clips.includes( 'text' ) ) {
		return '';
	}
	const isText = ( at ) => clips[ at % clips.length ] === 'text';
	const images = partsOf( style.backgroundImage );
	const kept = images.map( ( image, at ) =>
		isText( at ) ? 'none' : image
	);
	// A background's colour is cut out as its last image is.
	const hasColour =
		isText( images.length - 1 ) && ! isSeeThrough( style.backgroundColor );

	return (
		( `${ kept }` === `${ images }`
			? ''
			: `background-image:${ kept }!important;` ) +
		( hasColour ? 'background-color:transparent!important;' : '' )
	);
}

/**
 * @param {Element} host An element that holds a value.
 * @return {Array<Element>} The elements that can draw it: those around it from the page in, itself, and those in it.
 */
function elementsOf( host ) {
	const elements = [ ...host.querySelectorAll( '*' ) ];
	for ( let one = host; one; one = one.parentElement ) {
		elements.unshift( one );
	}

	return elements;
}

/**
 * @param {Element} host An element that holds a value.
 * @return {?Array<Array>} The elements to change, each with what its rule says: none with no gradient. `null` for a figure that is not
 *         to count: its text has no fill and no gradient, or its gradient draws other words too, which would lose it.
 */
function changesOf( host ) {
	const words = host.textContent.trim();
	const grounds = [];
	const changes = [];
	for ( const one of elementsOf( host ) ) {
		const background = withoutTextLayers( one );
		if ( background ) {
			if ( ! host.contains( one ) && one.textContent.trim() !== words ) {
				return null;
			}
			grounds.push( one );
		}
		// The ground's own fill too, for what a sheet writes in it (`::after`).
		const isDrawn = grounds.some( ( ground ) => ground.contains( one ) );
		const isUnseen =
			( isDrawn || host.contains( one ) ) && hasNoFill( one );
		if ( isUnseen && ! isDrawn ) {
			return null;
		}
		const look = background + ( isUnseen ? OWN_COLOUR : '' );
		if ( look ) {
			changes.push( [ one, ( changed.get( one ) ?? '' ) + look ] );
		}
	}

	return changes;
}

/**
 * @param {Array<Element>} hosts The elements that hold their values.
 * @return {Array<Element>} What is changed for them.
 */
const changedOf = ( hosts ) =>
	[ ...changed.keys() ].filter( ( one ) =>
		hosts.some( ( host ) => one.contains( host ) || host.contains( one ) )
	);

/**
 * Ends the theme's transitions of what was changed. One that ends can start another in an element that inherits from it.
 *
 * @param {Array<Element>} elements The elements that were changed.
 */
function endTransitions( elements ) {
	let running;
	do {
		running = document
			.getAnimations()
			.filter(
				( { transitionProperty, effect } ) =>
					TAKEN.test( transitionProperty ) &&
					elements.some( ( one ) => one.contains( effect.target ) )
			);
		running.forEach( ( one ) => one.cancel() );
	} while ( running.length > 0 );
}

/** Adopts the sheet, once: with no mark in the page it says nothing. A browser without such sheets keeps its gradients. */
function adoptSheet() {
	try {
		sheet ??= new window.CSSStyleSheet();
		sheet.replaceSync(
			`@layer corex-count-up{${ looks
				.map( ( look, at ) => `[${ MARK }="${ at }"]{${ look }}` )
				.join( '' ) }}`
		);
		if ( ! document.adoptedStyleSheets.includes( sheet ) ) {
			document.adoptedStyleSheets = [
				...document.adoptedStyleSheets,
				sheet,
			];
		}
	} catch {}
}

/**
 * @param {Element} host An element that holds a value.
 * @return {boolean} Whether what was changed for it is so: no gradient of its text is seen, and its text is.
 */
export const isPlain = ( host ) =>
	! changedOf( [ host ] ).some(
		( one ) =>
			withoutTextLayers( one ) ||
			( host.contains( one ) && hasNoFill( one ) )
	);

/**
 * Takes the gradients of figures away, with no transition. Every figure is read before one is changed.
 *
 * @param {Array<Element>} hosts The elements that hold their values.
 * @return {Array<Element>} Those that can count: a rule of the page's can win, or the text have no colour.
 */
export function takeGradients( hosts ) {
	const found = new Map(
		hosts.map( ( host ) => [ host, changesOf( host ) ] )
	);
	const changes = [ ...found.values() ].flatMap( ( one ) => one ?? [] );
	if ( changes.length > 0 ) {
		changes.forEach( ( [ element, look ] ) => {
			if ( ! looks.includes( look ) ) {
				looks.push( look );
			}
			changed.set( element, look );
			element.setAttribute( MARK, looks.indexOf( look ) );
		} );
		adoptSheet();
		endTransitions( changes.map( ( [ element ] ) => element ) );
	}

	return hosts.filter( ( host ) => found.get( host ) && isPlain( host ) );
}

/**
 * Gives them back, with no transition, and leaves no mark in the page. Before the cover goes: what is in it can have one.
 *
 * @param {Array<Element>} hosts The elements that hold their values.
 */
export function giveGradients( hosts ) {
	const elements = changedOf( hosts );
	elements.forEach( ( one ) => {
		one.removeAttribute( MARK );
		changed.delete( one );
	} );
	if ( elements.length > 0 ) {
		endTransitions( elements );
	}
}
