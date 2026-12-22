/**
 * How a dialog block saved before it held blocks becomes one that does (spec 136, FR-039). Such a block is
 * valid as it is, so its deprecation says itself when it applies: an old text and no inner blocks. Opening
 * it in the editor turns the text into blocks and empties `content`; the page draws it from `content` until
 * then. The title, the button's label and every other setting are kept.
 */
import { oldTextToBlocks } from './old-text';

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
		oldTextToBlocks( attributes.content ),
	];
}
