/**
 * Corex Tabs: tabs that each hold any blocks (spec 136 slices 6a and 6b, User Story 5; FR-033 to
 * FR-035, FR-039; DECISIONS #675).
 *
 * In place: the editor draws the tabs' root as the element that holds its tab blocks, as the page
 * does, and each tab's label and blocks are edited where they stand; tabs are added, moved and removed
 * as blocks. The block saves its inner blocks only; `TabsRenderer` prints the page, every panel under
 * its title, and the view script (`./view.js`, loaded only where the block is) makes them tabs, or an
 * accordion below the theme's navigation breakpoint. Tabs saved before they held blocks are shown as
 * they are until an editor presses "Convert" (`./legacy`).
 *
 * One setting, in the sidebar: "Advance by itself", off by default, and the seconds each tab stays.
 * Nothing advances in the editor.
 */
import './style.scss';

import { registerBlockType } from '@wordpress/blocks';
import {
	useBlockProps,
	useInnerBlocksProps,
	InnerBlocks,
	InspectorControls,
	store as blockEditorStore,
} from '@wordpress/block-editor';
import { PanelBody, RangeControl, ToggleControl } from '@wordpress/components';
import { useSelect } from '@wordpress/data';
import { __ } from '@wordpress/i18n';
import metadata from './block.json';
import { OldTabs, isOldShape } from './legacy';

const TAB = 'corex/tab';

// The seconds a tab stays: the renderer keeps the same floor and top.
const MIN_SECONDS = 4;
const MAX_SECONDS = 60;

/**
 * @param {number|undefined} seconds The seconds chosen, or nothing when the field was emptied.
 * @return {number} The seconds to keep.
 */
function allowedSeconds( seconds ) {
	return Number.isFinite( seconds )
		? Math.min( MAX_SECONDS, Math.max( MIN_SECONDS, seconds ) )
		: metadata.attributes.seconds.default;
}

function BlockTabs( { attributes, setAttributes } ) {
	const { advance, seconds } = attributes;
	const innerBlocksProps = useInnerBlocksProps(
		useBlockProps( { className: 'corex-tabs' } ),
		{
			allowedBlocks: [ TAB ],
			template: [ [ TAB ], [ TAB ] ],
			defaultBlock: { name: TAB },
			directInsert: true,
		}
	);

	return (
		<>
			<InspectorControls>
				<PanelBody title={ __( 'Tabs', 'corex' ) }>
					<ToggleControl
						__nextHasNoMarginBottom
						label={ __( 'Advance by itself', 'corex' ) }
						help={ __(
							'Moves to the next tab after a few seconds, with a Pause button beside the tabs. It never moves on a phone, or for a visitor who asked for less motion.',
							'corex'
						) }
						checked={ !! advance }
						onChange={ ( value ) =>
							setAttributes( { advance: value } )
						}
					/>
					{ advance && (
						<RangeControl
							__nextHasNoMarginBottom
							__next40pxDefaultSize
							label={ __( 'Seconds for each tab', 'corex' ) }
							help={ __(
								'Give a visitor time to read the longest tab.',
								'corex'
							) }
							value={ seconds }
							min={ MIN_SECONDS }
							max={ MAX_SECONDS }
							onChange={ ( value ) =>
								setAttributes( {
									seconds: allowedSeconds( value ),
								} )
							}
						/>
					) }
				</PanelBody>
			</InspectorControls>
			<div { ...innerBlocksProps } />
		</>
	);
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
