/**
 * Plain text typed on the canvas. A `RichText` holds HTML and these attributes hold text, which the renderer
 * escapes: shown as it prints, kept as it was typed, with no formatting.
 */
import { escapeEditableHTML } from '@wordpress/escape-html';

/**
 * @param {string} html What a `RichText` holds. A paste can bring markup its formats do not take out.
 * @return {string} Its text, a line break in it a space.
 */
function toText( html ) {
	const holder = document.createElement( 'template' );
	holder.innerHTML = html;
	holder.content
		.querySelectorAll( 'br' )
		.forEach( ( lineBreak ) => lineBreak.replaceWith( ' ' ) );

	return holder.content.textContent;
}

/**
 * @param {string|undefined}       text     The attribute's text.
 * @param {(text: string) => void} onChange Called with the text typed.
 * @return {Object} The props of a `RichText` that takes plain text on one line.
 */
export function plainText( text, onChange ) {
	return {
		value: escapeEditableHTML( text || '' ),
		onChange: ( html ) => onChange( toText( html ) ),
		allowedFormats: [],
		disableLineBreaks: true,
		withoutInteractiveFormatting: true,
	};
}
