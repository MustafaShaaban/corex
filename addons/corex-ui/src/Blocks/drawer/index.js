/**
 * Corex Drawer: a button that opens a panel on one side of the window, holding any blocks (spec 068, US9; spec
 * 136 slice 8b, User Story 6; FR-037 to FR-039; design D-2).
 *
 * In place: `shared/dialog-edit.js` draws the button and the panel, and everything in them is edited where it
 * stands; the side is a setting. The block saves its inner blocks only; `DrawerRenderer` prints the page. A
 * drawer saved before it held blocks migrates when it is opened (`./deprecated`).
 */
import './style.scss';

import { registerBlockType } from '@wordpress/blocks';
import { InnerBlocks, InspectorControls } from '@wordpress/block-editor';
import { PanelBody, SelectControl } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import metadata from './block.json';
import { savedAsText } from './deprecated';
import { DialogEdit } from '../shared/dialog-edit';

function Edit( props ) {
	// What the page makes of a side it does not know (`DrawerRenderer`).
	const side = props.attributes.side === 'start' ? 'start' : 'end';

	return (
		<>
			<InspectorControls>
				<PanelBody title={ __( 'Drawer', 'corex' ) }>
					<SelectControl
						__nextHasNoMarginBottom
						__next40pxDefaultSize
						label={ __( 'Slide from', 'corex' ) }
						help={ __(
							'The end is the right of a page read left to right, and the left of one read right to left. The start is the other side.',
							'corex'
						) }
						value={ side }
						options={ [
							{ label: __( 'End', 'corex' ), value: 'end' },
							{ label: __( 'Start', 'corex' ), value: 'start' },
						] }
						onChange={ ( value ) =>
							props.setAttributes( { side: value } )
						}
					/>
				</PanelBody>
			</InspectorControls>
			<DialogEdit
				{ ...props }
				name="corex-drawer"
				variant={ `corex-drawer--${ side }` }
			/>
		</>
	);
}

registerBlockType( metadata.name, {
	edit: Edit,
	save: () => <InnerBlocks.Content />,
	deprecated: [ savedAsText ],
} );
