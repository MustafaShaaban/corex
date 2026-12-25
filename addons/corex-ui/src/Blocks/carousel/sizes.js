/**
 * How many slides a carousel shows on a desktop, a tablet and a phone, or how wide each is (spec 149, FR-020 to FR-021a):
 * the editor's copy of `CarouselSizes.php`, and of what `CarouselOptions.php` makes of the root (FR-022 to FR-026), held to
 * them by `tests/Fixtures/Blocks/carousel-sizes.json`.
 */
export const MIN_PER_VIEW = 1;
export const MAX_PER_VIEW = 6;
export const SLIDE_WIDTH = '20rem';
export const DEFAULT_SECONDS = 5;
export const MIN_SECONDS = 4;
export const MAX_SECONDS = 60;

/** The slides on a tablet and on a phone for each number on a desktop (design 149-D1). */
const FIT = {
	1: [ 1, 1 ],
	2: [ 2, 1 ],
	3: [ 2, 1 ],
	4: [ 3, 1 ],
	5: [ 4, 2 ],
	6: [ 4, 2 ],
};

/** The numbers on a desktop that show a phone one slide and part of the next. */
const PEEK = [ 2, 3, 4 ];

const SPACE = /^var:(preset\|spacing\|[a-z0-9-]+)$/;
const LENGTH = /^(?:\d*\.)?\d+(?:px|rem|em|vw)$/;

const count = ( number ) =>
	Math.max(
		MIN_PER_VIEW,
		Math.min( MAX_PER_VIEW, Math.trunc( number ) || 0 )
	);

function widthOf( width ) {
	const [ , space ] = SPACE.exec( width ) ?? [];
	if ( space ) {
		return `var(--wp--${ space.replaceAll( '|', '--' ) }, ${ SLIDE_WIDTH })`;
	}

	return LENGTH.test( width ) && parseFloat( width ) > 0
		? width
		: SLIDE_WIDTH;
}

/**
 * @param {number|undefined} seconds The seconds chosen, or nothing when the field was emptied.
 * @return {number} The seconds to keep.
 */
export const secondsOf = ( seconds ) =>
	Number.isFinite( seconds )
		? Math.trunc(
				Math.max( MIN_SECONDS, Math.min( MAX_SECONDS, seconds ) )
			)
		: DEFAULT_SECONDS;

/**
 * @param {Object} attributes The carousel's.
 * @return {{isCentred: boolean, hasArrows: boolean, hasSideArrows: boolean, hasDots: boolean, isLoop: boolean, fadesStart: boolean, fadesEnd: boolean, seconds: number, areSet: boolean}}
 *         Where its current slide and its arrows stand, which controls it has, where it fades, the seconds each slide
 *         stays, and whether any of these is not as a carousel saved before them has it.
 */
export function optionsOf( attributes ) {
	const isCentred = attributes.slideAlign === 'center';
	const hasArrows = attributes.arrows !== false;
	const hasSideArrows = hasArrows && attributes.arrowsAt === 'sides';
	const hasDots = attributes.dots !== false;
	const isLoop = attributes.loop === true;
	const fadesStart = [ 'start', 'both' ].includes( attributes.fade );
	const fadesEnd = [ 'end', 'both' ].includes( attributes.fade );
	const seconds = secondsOf( attributes.seconds );

	return {
		isCentred,
		hasArrows,
		hasSideArrows,
		hasDots,
		isLoop,
		fadesStart,
		fadesEnd,
		seconds,
		areSet:
			isCentred ||
			attributes.openingSlide > 1 ||
			! hasArrows ||
			hasSideArrows ||
			! hasDots ||
			isLoop ||
			fadesStart ||
			fadesEnd ||
			( attributes.autoplay === true && seconds !== DEFAULT_SECONDS ),
	};
}

/**
 * @param {Object} attributes The carousel's.
 * @return {{perView: number, tablet: number, phone: number, hasPeek: boolean, width: string|null, stack: number, areSet: boolean}}
 *         The slides in view on each screen, whether a phone shows part of the next, the width given in place of a
 *         count, how many a phone stacks, and whether any of the carousel's settings is on, one of `optionsOf()` too.
 */
export function sizesOf( attributes ) {
	const { fitScreen, perViewTablet, perViewPhone, stackPhone } = attributes;
	const perView = count( attributes.perView );
	const width =
		attributes.sizeBy === 'width' ? widthOf( attributes.slideWidth ) : null;
	const fits =
		fitScreen === true ||
		perViewTablet !== undefined ||
		perViewPhone !== undefined;
	const table = fits ? FIT[ perView ] : [ perView, perView ];
	const stack = Math.max( 0, Math.trunc( stackPhone ) || 0 );

	return {
		perView,
		tablet: count( perViewTablet ?? table[ 0 ] ),
		phone: count( perViewPhone ?? table[ 1 ] ),
		hasPeek:
			width === null &&
			fits &&
			perViewPhone === undefined &&
			PEEK.includes( perView ),
		width,
		stack,
		areSet:
			fits ||
			width !== null ||
			stack > 0 ||
			optionsOf( attributes ).areSet,
	};
}

/**
 * @param {Object} attributes The carousel's.
 * @param {number} total      How many slides it holds.
 * @return {{className: string, style: Object}} What the page prints on the carousel's root.
 */
export function rootOf( attributes, total ) {
	const { perView, tablet, phone, hasPeek, width, stack, areSet } =
		sizesOf( attributes );
	const {
		isCentred,
		hasArrows,
		hasSideArrows,
		hasDots,
		fadesStart,
		fadesEnd,
	} = optionsOf( attributes );
	const isCounted = width === null;
	const classes = [ 'corex-carousel', `corex-carousel--per-${ perView }` ];
	if ( ! areSet ) {
		return { className: classes.join( ' ' ), style: {} };
	}

	const when = {
		kit: true,
		stack: stack > 0,
		peek: stack === 0 && total > 1 && hasPeek,
		'still-desktop': isCounted && total <= perView,
		'still-tablet': isCounted && total <= tablet,
		'still-phone': stack > 0 || ( isCounted && total <= phone ),
		center: isCentred,
		sides: hasSideArrows,
		'fade-start': fadesStart,
		'fade-end': fadesEnd,
		bar: ! hasArrows && ! hasDots && ! fadesEnd,
	};
	Object.keys( when ).forEach( ( name ) => {
		if ( when[ name ] ) {
			classes.push( `corex-carousel--${ name }` );
		}
	} );

	return {
		className: classes.join( ' ' ),
		style: isCounted
			? {
					'--corex-carousel-tablet': tablet,
					'--corex-carousel-phone': phone,
				}
			: { '--corex-carousel-slide-width': width },
	};
}
