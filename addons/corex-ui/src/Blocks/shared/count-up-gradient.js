/**
 * A figure drawn by a gradient that its text cuts out (`background-clip: text`), while it counts (spec 149, FR-042a).
 *
 * The final value is see-through under the running number, but Chromium still cuts the background out with it, so its
 * shape would stand behind the number. The background is therefore away for as long as the figure is covered, and what
 * was see-through is drawn in its own `color`.
 *
 * It is done by a mark on the element and a rule for that mark, so the element's own `style` is never touched. The rule is
 * in a cascade layer: there an `!important` wins over a theme's own.
 */

const MARK = 'data-corex-count-up-plain';
let marks = 0;

/** What is taken away and given back. A theme's transition of it, as in `transition: all`, would show it on the way. */
const TAKEN = /^(background-(image|color)|-webkit-text-fill-color)$/;

/**
 * @param {string} colour A colour, as a computed style has it.
 * @return {boolean} Whether nothing of it is seen.
 */
const isSeeThrough = ( colour ) =>
	/^(transparent|rgba\(.*, 0\)|.*\/ 0\))$/.test( colour );

const hasNoFill = ( style ) => isSeeThrough( style.webkitTextFillColor );

/**
 * @param {string} list A list, as a computed style has it.
 * @return {Array<string>} Its parts. A comma in brackets parts nothing.
 */
function partsOf( list ) {
	const parts = [ '' ];
	let depth = 0;
	for ( const sign of list ) {
		depth += ( sign === '(' ) - ( sign === ')' );
		if ( sign === ',' && depth === 0 ) {
			parts.push( '' );
		} else {
			parts[ parts.length - 1 ] += sign;
		}
	}

	return parts;
}

/**
 * @param {CSSStyleDeclaration} style The computed style of an element.
 * @return {string} What takes away the part of its background that its text cuts out, and nothing else of it: '' with none.
 */
function withoutTextLayers( style ) {
	const clips = partsOf( style.getPropertyValue( 'background-clip' ) );
	const isText = ( at ) => clips[ at % clips.length ].trim() === 'text';
	const images = partsOf( style.backgroundImage );
	const kept = images.map( ( image, at ) =>
		isText( at ) ? 'none' : image.trim()
	);
	// A background's colour is cut out as its last image is.
	const hasColour =
		isText( images.length - 1 ) && ! isSeeThrough( style.backgroundColor );

	return (
		( images.some( ( image, at ) => image.trim() !== kept[ at ] )
			? `background-image:${ kept }!important;`
			: '' ) +
		( hasColour ? 'background-color:transparent!important;' : '' )
	);
}

/**
 * @param {Element} host An element that holds a value.
 * @return {Map<Element, string>} The elements whose text cuts out a background, in the figure and around it, and what takes that
 *         background away.
 */
function groundsOf( host ) {
	const grounds = new Map();
	const add = ( one ) => {
		const look = withoutTextLayers( window.getComputedStyle( one ) );
		if ( look ) {
			grounds.set( one, look );
		}
	};
	for ( let one = host; one; one = one.parentElement ) {
		add( one );
	}
	host.querySelectorAll( '*' ).forEach( add );

	return grounds;
}

/**
 * @param {Element} host An element that holds a value.
 * @return {Array<Text>} Its texts that have no fill of their own, but for spaces.
 */
function unfilledTextsOf( host ) {
	const texts = [];
	const walker = document.createTreeWalker(
		host,
		window.NodeFilter.SHOW_TEXT
	);
	while ( walker.nextNode() ) {
		const { currentNode: text } = walker;
		if (
			text.data.trim() &&
			hasNoFill( window.getComputedStyle( text.parentElement ) )
		) {
			texts.push( text );
		}
	}

	return texts;
}

/**
 * @param {Element} host An element that holds a value.
 * @param {Text}    text The text in it that counts.
 * @return {?Map<Element, string>} What each element is given while the figure is covered: nothing for one with no gradient.
 *         `null` where the number would have no colour, or where the gradient draws words beside the figure too: those
 *         would lose it with the figure.
 */
export function plainLooksOf( host, text ) {
	const looks = groundsOf( host );
	const grounds = [ ...looks.keys() ];
	const isDrawn = ( one ) =>
		grounds.some( ( ground ) => ground.contains( one ) );
	const unfilled = unfilledTextsOf( host );
	const drawn = unfilled.filter( isDrawn );
	const value = host.textContent.trim();
	const drawsMore = grounds.some(
		( one ) => ! host.contains( one ) && one.textContent.trim() !== value
	);
	const hasNoColour = drawn.some( ( { parentElement } ) =>
		isSeeThrough( window.getComputedStyle( parentElement ).color )
	);
	if (
		drawsMore ||
		hasNoColour ||
		( unfilled.includes( text ) && ! isDrawn( text ) )
	) {
		return null;
	}

	// The ground too, for what a sheet writes in it (`::after`).
	const unfilledGrounds = grounds.filter( ( one ) =>
		hasNoFill( window.getComputedStyle( one ) )
	);
	new Set( [
		...unfilledGrounds,
		...drawn.map( ( { parentElement } ) => parentElement ),
	] ).forEach( ( one ) =>
		looks.set(
			one,
			`${ looks.get( one ) ?? '' }-webkit-text-fill-color:currentcolor!important;`
		)
	);

	return looks;
}

/**
 * @param {Map<Element, string>} looks What each element is given.
 * @return {{wear: () => void, drop: () => void}} Ways to give it, and to leave the page as it was. Neither shows a
 *         transition.
 */
export function dresserOf( looks ) {
	if ( looks.size === 0 ) {
		return { wear() {}, drop() {} };
	}
	const elements = [ ...looks.keys() ];
	const first = marks;
	marks += elements.length;
	const sheet = new window.CSSStyleSheet();
	sheet.replaceSync(
		`@layer corex-count-up{${ elements
			.map(
				( one, at ) =>
					`[${ MARK }="${ first + at }"]{${ looks.get( one ) }}`
			)
			.join( '' ) }}`
	);
	const others = () =>
		[ ...document.adoptedStyleSheets ].filter( ( one ) => one !== sheet );

	// One that ends can start another in an element that inherits from it.
	function endTransitions() {
		let running;
		do {
			running = elements
				.flatMap( ( one ) => one.getAnimations( { subtree: true } ) )
				.filter( ( { transitionProperty } ) =>
					TAKEN.test( transitionProperty )
				);
			running.forEach( ( one ) => one.cancel() );
		} while ( running.length > 0 );
	}

	return {
		wear() {
			document.adoptedStyleSheets = [ ...others(), sheet ];
			elements.forEach( ( one, at ) =>
				one.setAttribute( MARK, first + at )
			);
			endTransitions();
		},
		drop() {
			elements.forEach( ( one ) => one.removeAttribute( MARK ) );
			document.adoptedStyleSheets = others();
			endTransitions();
		},
	};
}
