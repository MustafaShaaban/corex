/**
 * A tab's address fragment (spec 136, FR-033): the `id` of its panel, so a link to `#pricing` opens
 * that tab. The same rule as `TabFragments::fragmentOf()` on the page: Unicode letters, marks and
 * digits are kept, every other run of characters becomes one hyphen, and the text is lower case
 * where its script has case. An Arabic label gives an Arabic fragment.
 */

/**
 * Reads a label's text the way the browser would show it. The label is parsed into an inert
 * document (no script runs and nothing is inserted into the page), and only its text is kept, so
 * its markup and character references are read in one step.
 *
 * @param {string} text Text that may hold inline markup and character references.
 * @return {string} The text alone, its references read.
 */
function plainText( text ) {
	const source = String( text ?? '' );

	if ( typeof window === 'undefined' || ! window.DOMParser ) {
		return source;
	}

	return (
		new window.DOMParser().parseFromString( source, 'text/html' ).body
			.textContent ?? ''
	);
}

/**
 * @param {string} text A label, or a fragment an editor wrote.
 * @return {string} The fragment it gives, or '' when it holds no letter or digit.
 */
export function fragmentOf( text ) {
	return plainText( text )
		.toLowerCase()
		.replace( /[^\p{L}\p{M}\p{N}]+/gu, '-' )
		.replace( /^-+|-+$/g, '' );
}

/**
 * What typing a label changes. While a tab is new (it had no fragment when it was opened, and has
 * not been left since), its fragment follows its label; after that the fragment is kept, so a link
 * made to the tab keeps working when its label is reworded.
 *
 * @param {string}  label     The label as typed.
 * @param {boolean} following Whether the fragment still follows the label.
 * @return {{label: string, fragment?: string}} The attributes to set.
 */
export function labelChange( label, following ) {
	return following ? { label, fragment: fragmentOf( label ) } : { label };
}
