/**
 * The carousel as it was saved before it held blocks (spec 136, FR-039, "Blocks that hold blocks";
 * DECISIONS #675): its slides' text in `slides`, no inner blocks, nothing saved but the comment. Such
 * a block is valid as it is, so the deprecation says itself when it applies: a block with old slides
 * and no inner blocks. Opening it in the editor turns each old slide into a slide block holding a
 * paragraph with the old text, and empties `slides`; the page draws it from `slides` until then.
 */
import { createBlock } from '@wordpress/blocks';

/**
 * @param {Array<{content?: string}>} slides The old slides.
 * @return {Array<Object>} One slide block per old slide, none left out: its text as a paragraph, or
 *                         nothing when it had none (the page skips such a slide, as it did).
 */
function slidesToBlocks( slides ) {
	return slides.map( ( slide ) => {
		const content = String( slide?.content ?? '' );

		return createBlock(
			'corex/slide',
			{},
			content.trim() === ''
				? []
				: [ createBlock( 'core/paragraph', { content } ) ]
		);
	} );
}

export const savedAsText = {
	// What block.json said then, written out: a later change of it must not lose an old slide.
	attributes: {
		slides: { type: 'array', default: [], items: { type: 'object' } },
		perView: { type: 'number', default: 1 },
		autoplay: { type: 'boolean', default: false },
		label: { type: 'string', default: '' },
	},
	supports: {
		html: false,
		anchor: true,
		align: [ 'wide', 'full' ],
		spacing: {
			margin: [ 'top', 'bottom' ],
			padding: [ 'vertical', 'horizontal' ],
		},
		color: { background: true, text: true },
	},
	save: () => null,
	isEligible: ( attributes, innerBlocks ) =>
		Array.isArray( attributes.slides ) &&
		attributes.slides.length > 0 &&
		( innerBlocks?.length ?? 0 ) === 0,
	migrate: ( attributes ) => [
		{ ...attributes, slides: [] },
		slidesToBlocks( attributes.slides ),
	],
};
