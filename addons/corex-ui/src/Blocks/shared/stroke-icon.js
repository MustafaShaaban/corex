/**
 * One of the kit's line icons, for a view script that adds it to the page: 24 by 24, a 1.75px stroke
 * with round ends in the colour of the text around it, and nothing to a screen reader. Its size is the
 * style sheet's.
 */
const SVG = 'http://www.w3.org/2000/svg';

/**
 * @param {string} className The icon's classes.
 * @param {string} line      Its path.
 * @return {SVGElement} The icon.
 */
export function strokeIcon( className, line ) {
	const icon = document.createElementNS( SVG, 'svg' );
	icon.setAttribute( 'class', className );
	icon.setAttribute( 'viewBox', '0 0 24 24' );
	icon.setAttribute( 'aria-hidden', 'true' );
	icon.setAttribute( 'focusable', 'false' );
	const path = document.createElementNS( SVG, 'path' );
	path.setAttribute( 'd', line );
	path.setAttribute( 'fill', 'none' );
	path.setAttribute( 'stroke', 'currentColor' );
	path.setAttribute( 'stroke-width', '1.75' );
	path.setAttribute( 'stroke-linecap', 'round' );
	path.setAttribute( 'stroke-linejoin', 'round' );
	icon.appendChild( path );

	return icon;
}
