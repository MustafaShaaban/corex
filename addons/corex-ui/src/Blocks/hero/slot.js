/**
 * The hero's slot in the editor (spec 136, FR-057; design D-3a): the blocks that stand in place of the headline and
 * the text.
 *
 * A site names the blocks it allows; with none, the slot is not drawn. Empty, it draws nothing the page draws and
 * says what may go there. The element is one and the same before and after, so a block put in keeps its place.
 */
import {
	InnerBlocks,
	store as blockEditorStore,
	useInnerBlocksProps,
} from '@wordpress/block-editor';
import { store as blocksStore } from '@wordpress/blocks';
import { useSelect } from '@wordpress/data';
import { __, sprintf } from '@wordpress/i18n';

/**
 * @param {string} name     The block's name (`corex/hero`).
 * @param {string} clientId The block.
 * @return {{ isFilled: boolean, titles: string }} Whether the slot holds a block, and the titles of the blocks a
 *                                                site allows in it; empty when it allows none.
 */
export function useSlot( name, clientId ) {
	return useSelect(
		( select ) => {
			const { getBlockType } = select( blocksStore );

			return {
				isFilled:
					select( blockEditorStore ).getBlockCount( clientId ) > 0,
				titles: ( getBlockType( name )?.allowedBlocks || [] )
					.map( ( allowed ) => getBlockType( allowed )?.title )
					.filter( Boolean )
					.join( ', ' ),
			};
		},
		[ name, clientId ]
	);
}

/**
 * @param {Object}  props
 * @param {boolean} props.isFilled Whether it holds a block.
 * @param {string}  props.titles   The titles of the blocks it may hold.
 */
export function Slot( { isFilled, titles } ) {
	const { children, ...blocks } = useInnerBlocksProps(
		isFilled
			? { className: 'corex-hero__slot' }
			: { 'data-corex-editor-only': true },
		{
			renderAppender: isFilled
				? undefined
				: InnerBlocks.ButtonBlockAppender,
		}
	);

	return (
		<div { ...blocks }>
			{ ! isFilled && (
				<p>
					{ sprintf(
						/* translators: %s: the titles of the blocks, separated by commas. */
						__(
							'You can put a block here in place of the headline and the text: %s.',
							'corex'
						),
						titles
					) }
				</p>
			) }
			{ children }
		</div>
	);
}
