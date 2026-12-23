/**
 * What count-up and reveal share (spec 149): when a script of a page starts, and how it reads what a theme sets of a movement
 * (FR-080 to FR-082, FR-087). A value that is missing or cannot be read is CoreX's own, which each script states.
 */

/** The longest movement, whatever a theme sets: what moves by itself for five seconds needs a Pause button (WCAG 2.2.2). */
export const LONGEST = 4500;

/**
 * @param {CSSStyleDeclaration} style The computed style of the element that moves.
 * @param {string}              block The name of the group of tokens, as in a property (`count-up`).
 * @return {(name: string) => string} What is set of a name: the element's own value, then the theme's token; '' with neither.
 */
export const settingsOf = ( style, block ) => ( name ) =>
	(
		style.getPropertyValue( `--corex-${ block }-${ name }` ) ||
		style.getPropertyValue( `--wp--custom--${ block }--${ name }` )
	).trim();

/**
 * @param {string} text     A CSS time.
 * @param {number} standard CoreX's own, in milliseconds.
 * @return {number} Its milliseconds, or CoreX's own for what is no time.
 */
export function millisecondsOf( text, standard ) {
	const [ , number, unit ] = /^([\d.]+)(m?s)$/i.exec( text ) ?? [];
	const time = Number( number ) * ( /^s$/i.test( unit ) ? 1000 : 1 );

	return Number.isNaN( time ) ? standard : Math.min( time, LONGEST );
}

/**
 * @param {string} text     The share of an element in view that starts its movement.
 * @param {number} standard CoreX's own.
 * @return {number} The share, from 0 to 1, or CoreX's own for what is none.
 */
export const shareOf = ( text, standard ) =>
	text !== '' && text >= 0 && text <= 1 ? Number( text ) : standard;

/**
 * Starts a script once the page is read, and only once: a page can load the script twice.
 *
 * @param {string}     name  A name on `window` that is the script's alone.
 * @param {() => void} start Starts it.
 */
export function startOnce( name, start ) {
	if ( window[ name ] ) {
		return;
	}
	window[ name ] = true;
	if ( document.readyState === 'loading' ) {
		document.addEventListener( 'DOMContentLoaded', start );
	} else {
		start();
	}
}
