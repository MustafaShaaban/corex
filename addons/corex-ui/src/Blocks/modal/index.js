/**
 * Corex Modal: a button that opens a dialog holding any blocks (spec 054, US3; spec 136 slice 8a, User
 * Story 6; FR-037 to FR-039; design D-2).
 *
 * In place: `shared/dialog-edit.js` draws the button and the panel, and everything in them is edited where
 * it stands. The block saves its inner blocks only; `ModalRenderer` prints the page. A modal saved before
 * it held blocks migrates when it is opened (`./deprecated`).
 */
import './style.scss';

import { registerBlockType } from '@wordpress/blocks';
import { InnerBlocks } from '@wordpress/block-editor';
import metadata from './block.json';
import { savedAsText } from './deprecated';
import { DialogEdit } from '../shared/dialog-edit';

registerBlockType( metadata.name, {
	edit: ( props ) => <DialogEdit { ...props } name="corex-modal" />,
	save: () => <InnerBlocks.Content />,
	deprecated: [ savedAsText ],
} );
