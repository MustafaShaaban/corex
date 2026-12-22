/**
 * How a dialog block saved before it held blocks becomes one that does (spec 136, FR-039). Such a block is
 * valid as it is, so its deprecation says itself when it applies: an old text and no inner blocks. Opening
 * it in the editor turns the text into blocks and empties `content`; the page draws it from `content` until
 * then. The title, the button's label and every other setting are kept.
 */
import { createBlock, rawHandler } from '@wordpress/blocks';

/** What a paragraph can hold. The old field was a plain box, so a person may have written more in it. */
const INLINE =
	'a, abbr, b, bdi, bdo, br, button, cite, code, data, del, dfn, em, i, img, ins, kbd, mark, q, s, samp, small, span, strike, strong, sub, sup, time, tt, u, var, wbr';

/**
 * @param {string} html An old text.
 * @return {Array<Object>} One paragraph holding it as it is; or, for a text of paragraphs, lists and the
 *                         like, which no paragraph can hold, the blocks WordPress makes of it.
 */
function textToBlocks( html ) {
	const holder = document.createElement( 'template' );
	holder.innerHTML = html;
	const isInline = Array.from( holder.content.children ).every( ( element ) =>
		element.matches( INLINE )
	);

	return isInline
		? [ createBlock( 'core/paragraph', { content: html } ) ]
		: rawHandler( { HTML: html } );
}

/**
 * @param {{content?: string}} attributes    The saved attributes.
 * @param {Array<Object>}      [innerBlocks] The saved inner blocks.
 * @return {boolean} Whether the block is in the old shape and has a text to bring over.
 */
export function isOldShape( attributes, innerBlocks ) {
	return (
		String( attributes.content ?? '' ).trim() !== '' &&
		( innerBlocks?.length ?? 0 ) === 0
	);
}

/**
 * @param {{content: string}} attributes The saved attributes.
 * @return {Array} The attributes with no old text, and the blocks that hold it.
 */
export function migrateContent( attributes ) {
	return [
		{ ...attributes, content: '' },
		textToBlocks( attributes.content.trim() ),
	];
}
