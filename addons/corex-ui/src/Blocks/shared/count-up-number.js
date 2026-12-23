/**
 * The number in a figure that counts up (spec 149, FR-042): whether a value is one number with an optional prefix and
 * suffix, and how it is written on the way. A wrong number is worse than no motion, so a value that could be read two
 * ways is no number here, and the page shows it as written.
 */

/** The zero of each set of digits: Latin, Arabic-Indic, and Persian. */
const ZEROS = [ '0', '٠', '۰' ];
const DIGIT = '[0-9٠-٩۰-۹]';

/** What parts a number: points and commas, the Arabic thousands and decimal signs, an apostrophe, and the spaces used for it. */
const MARK = "[.,'’٬٫، \u00a0\u2009\u202f]";
const NUMBER = new RegExp( `${ DIGIT }+(?:${ MARK }${ DIGIT }+)*` );

/** A sign such as "+", "~" or "$", or a currency such as "US$". A "#" makes a rank, and a point a part of a number. */
const PREFIX =
	/^(?:[^\p{L}\p{N}#№]*\p{L}{1,3}(?=\p{Sc}))?[^\p{L}\p{N}#№]*(?<![.,٫])$/u;

/** A sign, or a unit of three letters at most: "%", "M+", "km²", "k/mo". Not "1st" or "9 pm", which name a thing. */
const SUFFIX =
	/^(?!\s*(?:st|nd|rd|th|[ap]\.?m)(?!\p{L}))(?:[^\p{L}\p{N}]*\p{L}[²³]?){0,3}[^\p{L}\p{N}]*$/iu;

/** The most characters a number has, with its marks: thirty digits and their commas. No figure is longer, and a text of digits is. */
export const LONGEST = 40;

/** What a share of the count is a whole number of, so that a number of any length is counted exactly. */
const STEPS = 1_000_000n;

/**
 * @param {Array<string>} parts What the marks part.
 * @return {boolean} Whether they are thousands: one to three digits, then three each time.
 */
const isGrouped = ( [ first, ...rest ] ) =>
	/^[1-9]\d{0,2}$/.test( first ) &&
	rest.every( ( { length } ) => length === 3 );

/**
 * @param {string} digits The digits before a decimal point.
 * @return {boolean} Whether they are a number's.
 */
const isWhole = ( digits ) => /^(0|[1-9]\d*)$/.test( digits );

/**
 * @param {string}       number  A number, in Latin digits.
 * @param {() => string} groupOf What parts thousands in the page's language.
 * @return {?{group: string, point: string}} Its marks, or `null` when it is not clearly a number.
 */
function marksOf( number, groupOf ) {
	const [ first, ...others ] = number.match( /\D/g ) ?? [];
	if ( ! first ) {
		// "007" is a code.
		return isWhole( number ) ? { group: '', point: '' } : null;
	}
	const parts = number.split( /\D/ );
	const last = others.at( -1 ) ?? first;
	const isPoint = '.,٫'.includes( last );

	if ( others.length === 0 && ( first === '٫' || ! isGrouped( parts ) ) ) {
		return isPoint && isWhole( parts[ 0 ] )
			? { group: '', point: first }
			: null;
	}
	if ( first === '٫' ) {
		return null;
	}
	if ( others.every( ( mark ) => mark === first ) ) {
		// "1.300" is a thousand and more in one language, and a little over one in another.
		const isClear = others.length > 0 || ! isPoint || groupOf() === first;

		return isClear && isGrouped( parts )
			? { group: first, point: '' }
			: null;
	}

	return isPoint &&
		others.slice( 0, -1 ).every( ( mark ) => mark === first ) &&
		isGrouped( parts.slice( 0, -1 ) )
		? { group: first, point: last }
		: null;
}

/**
 * Finds the number a value is.
 *
 * @param {string}       text    The value, with its prefix and suffix.
 * @param {() => string} groupOf What parts thousands in the page's language. It is asked only where it decides.
 * @return {?{start: number, end: number, at: (progress: number) => string}} Where the number stands in the text, and
 *         how it is written at a share of the count, from 0 to 1. `null` for a value that does not count.
 */
export function numberIn( text, groupOf ) {
	const match = NUMBER.exec( text );
	if ( ! match || match[ 0 ].length > LONGEST ) {
		return null;
	}
	const { 0: written, index: start } = match;
	const end = start + written.length;
	const zero = ZEROS.findLast(
		( sign ) => sign <= written[ 0 ]
	).charCodeAt();
	const number = written.replace( new RegExp( DIGIT, 'g' ), ( digit ) =>
		String.fromCharCode( digit.charCodeAt() - zero + 48 )
	);
	const marks =
		PREFIX.test( text.slice( 0, start ) ) &&
		SUFFIX.test( text.slice( end ) ) &&
		// Digits of another set are no digits now.
		new RegExp( `^\\d+(?:${ MARK }\\d+)*$` ).test( number ) &&
		marksOf( number, groupOf );
	const whole = BigInt( number.replace( /\D/g, '' ) );
	if ( ! marks || ! whole ) {
		return null;
	}
	const { group, point } = marks;
	const decimals = point
		? number.length - number.lastIndexOf( point ) - 1
		: 0;

	return {
		start,
		end,
		at( progress ) {
			const share = BigInt( Math.round( progress * Number( STEPS ) ) );
			const digits = ( ( whole * share * 2n + STEPS ) / ( STEPS * 2n ) )
				.toString()
				.padStart( decimals + 1, '0' );
			const cut = digits.length - decimals;

			return (
				digits.slice( 0, cut ).replace( /\B(?=(\d{3})+$)/g, group ) +
				point +
				digits.slice( cut )
			).replace( /\d/g, ( digit ) =>
				String.fromCharCode( Number( digit ) + zero )
			);
		},
	};
}

/**
 * Nothing is "minus zero": a value below zero has its minus from the first number that is.
 *
 * @param {string} prefix What stands before the number.
 * @param {string} number The number, as it is written on the way.
 * @return {string} Both.
 */
export const signed = ( prefix, number ) =>
	( /[1-9١-٩۱-۹]/.test( number ) ? prefix : prefix.replace( /[-−]/, '' ) ) +
	number;
