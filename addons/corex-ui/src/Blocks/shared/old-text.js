/**
 * What an editor makes of a text saved in an attribute, before its block held blocks (spec 136, FR-039): the
 * modal's text, a carousel's slide, an accordion's answer.
 *
 * The page printed such a text through `wp_kses_post`, and a block saves what it is given: once an
 * administrator saves, a script the page had always left out would run. So what `wp_kses_post` takes out and a
 * browser would run or load is taken out here too. Line breaks of the old field printed as spaces; a
 * paragraph would make a `<br>` of each, so they become the spaces they were.
 */
import { createBlock, rawHandler } from '@wordpress/blocks';
// WordPress gives the bundle this package, as it does the one above.
// eslint-disable-next-line import/no-extraneous-dependencies
import { safeHTML } from '@wordpress/dom';

/** What a paragraph can hold. The old field was a plain box, so a person may have written more in it. */
const INLINE =
	'a, abbr, b, bdi, bdo, br, button, cite, code, data, del, dfn, em, i, img, ins, kbd, mark, q, s, samp, small, span, strike, strong, sub, sup, time, tt, u, var, wbr';

/** Elements that load or draw something of their own. `safeHTML` takes out scripts and handlers. */
const FOREIGN = 'base, embed, iframe, link, math, meta, object, style, svg';

const ADDRESSES = [
	'action',
	'background',
	'cite',
	'formaction',
	'href',
	'poster',
	'src',
];

/** An address that is a script or a page itself. */
const LIVE = [ 'javascript:', 'vbscript:', 'data:' ];

/**
 * @param {string} address An address as an attribute holds it.
 * @return {boolean} Whether it is a script or a page itself, read as a browser reads it.
 */
function isLive( address ) {
	try {
		return LIVE.includes( new URL( address, document.baseURI ).protocol );
	} catch {
		return false;
	}
}

/**
 * @param {string} html An old text.
 * @return {DocumentFragment} It, with nothing in it that would come alive.
 */
function parseSafely( html ) {
	const holder = document.createElement( 'template' );
	holder.innerHTML = safeHTML( html );
	const { content } = holder;
	content
		.querySelectorAll( FOREIGN )
		.forEach( ( element ) => element.remove() );
	ADDRESSES.forEach( ( name ) =>
		content.querySelectorAll( `[${ name }]` ).forEach( ( element ) => {
			if ( isLive( element.getAttribute( name ) ) ) {
				element.removeAttribute( name );
			}
		} )
	);

	return content;
}

/**
 * @param {DocumentFragment} content A text of words and inline elements.
 */
function collapseSpaces( content ) {
	const words = document.createNodeIterator(
		content,
		window.NodeFilter.SHOW_TEXT
	);
	let node;
	while ( ( node = words.nextNode() ) ) {
		// Not `\s`: a space that does not break is a character of the text.
		node.data = node.data.replace( /[ \t\r\n\f]+/g, ' ' );
	}
}

/**
 * @param {DocumentFragment} content A text.
 * @return {string} Its HTML.
 */
function toHtml( content ) {
	const holder = document.createElement( 'div' );
	holder.append( content );

	return holder.innerHTML.trim();
}

/**
 * @param {string} html An old text.
 * @return {Array<Object>} One paragraph holding it; or, for a text of paragraphs, lists and the like, which no
 *                         paragraph can hold, the blocks WordPress makes of it. None for a text of nothing.
 */
export function oldTextToBlocks( html ) {
	const content = parseSafely( html );
	const isInline = Array.from( content.querySelectorAll( '*' ) ).every(
		( element ) => element.matches( INLINE )
	);

	if ( ! isInline ) {
		return rawHandler( { HTML: toHtml( content ) } );
	}
	collapseSpaces( content );
	const text = toHtml( content );

	return text === ''
		? []
		: [ createBlock( 'core/paragraph', { content: text } ) ];
}
