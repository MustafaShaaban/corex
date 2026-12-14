/**
 * Corex Tabs: tabs that each hold any blocks (spec 136 slice 6a, User Story 5; FR-033, FR-034,
 * FR-039; DECISIONS #675).
 *
 * In place: the editor draws the tabs' root as the element that holds its tab blocks, as the page
 * does, and each tab's label and blocks are edited where they stand; tabs are added, moved and removed
 * as blocks. The block saves its inner blocks only; `TabsRenderer` prints the page, every panel under
 * its title, and the view script (`./view.js`, loaded only where the block is) makes them tabs, or an
 * accordion below the theme's navigation breakpoint. Tabs saved before they held blocks are shown as
 * they are until an editor presses "Convert" (`./legacy`).
 */
import './style.scss';

import { registerBlockType } from '@wordpress/blocks';
import {
	useBlockProps,
	useInnerBlocksProps,
	InnerBlocks,
	store as blockEditorStore,
} from '@wordpress/block-editor';
import { useSelect } from '@wordpress/data';
import metadata from './block.json';
import { OldTabs, isOldShape } from './legacy';

const TAB = 'corex/tab';

function BlockTabs() {
	const innerBlocksProps = useInnerBlocksProps(
		useBlockProps( { className: 'corex-tabs' } ),
		{
			allowedBlocks: [ TAB ],
			template: [ [ TAB ], [ TAB ] ],
			defaultBlock: { name: TAB },
			directInsert: true,
		}
	);

	return <div { ...innerBlocksProps } />;
}

function Edit( props ) {
	const { attributes, clientId } = props;
	const innerBlocks = useSelect(
		( select ) => select( blockEditorStore ).getBlockCount( clientId ),
		[ clientId ]
	);

	return isOldShape( attributes.tabs, innerBlocks ) ? (
		<OldTabs { ...props } />
	) : (
		<BlockTabs { ...props } />
	);
}

registerBlockType( metadata.name, {
	edit: Edit,
	save: () => <InnerBlocks.Content />,
} );
