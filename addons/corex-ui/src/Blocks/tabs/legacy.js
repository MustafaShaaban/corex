/**
 * Tabs as they were saved before they held blocks (spec 136, FR-039, "Blocks that hold blocks";
 * DECISIONS #675): their labels and text in `tabs`, no inner blocks, nothing saved but the comment.
 * The page draws them exactly as before, radio inputs and no script, for as long as they stay so.
 *
 * The editor shows them as they are, each label and text typed in place, with WordPress's Notice
 * saying what converting changes and a "Convert" button. Nothing converts them by itself: drawing
 * them sets nothing, so a page saved for another reason keeps them in the old shape. The button
 * turns each old tab into a tab block holding a paragraph with its text, and empties `tabs`.
 */
import { createBlock } from '@wordpress/blocks';
import {
	useBlockProps,
	RichText,
	InspectorControls,
	store as blockEditorStore,
} from '@wordpress/block-editor';
import { PanelBody, Button, Notice } from '@wordpress/components';
import { useDispatch, useRegistry } from '@wordpress/data';
import { __ } from '@wordpress/i18n';
import { fragmentOf } from '../tab/fragment';

/**
 * @param {Array<{label?: string, content?: string}>} tabs The old tabs.
 * @return {Array<Object>} One tab block per old tab, none left out: its label, a fragment made from
 *                         it, and its text as a paragraph, or nothing when it had none.
 */
export function tabsToBlocks( tabs ) {
	return tabs.map( ( tab ) => {
		const label = String( tab?.label ?? '' );
		const content = String( tab?.content ?? '' );

		return createBlock(
			'corex/tab',
			{ label, fragment: fragmentOf( label ) },
			content.trim() === ''
				? []
				: [ createBlock( 'core/paragraph', { content } ) ]
		);
	} );
}

/**
 * @param {Array<Object>|undefined} tabs        The `tabs` attribute.
 * @param {number|undefined}        innerBlocks How many inner blocks the block holds.
 * @return {boolean} Whether the block is in the old shape: old tabs, and no inner blocks.
 */
export function isOldShape( tabs, innerBlocks ) {
	return Array.isArray( tabs ) && tabs.length > 0 && ! innerBlocks;
}

export function OldTabs( { attributes, setAttributes, clientId } ) {
	const { replaceInnerBlocks } = useDispatch( blockEditorStore );
	const registry = useRegistry();
	const blockProps = useBlockProps( { className: 'corex-tabs is-editing' } );
	const tabs = attributes.tabs;

	const setTab = ( index, key, value ) =>
		setAttributes( {
			tabs: tabs.map( ( tab, i ) =>
				i === index ? { ...tab, [ key ]: value } : tab
			),
		} );
	const addTab = () =>
		setAttributes( { tabs: [ ...tabs, { label: '', content: '' } ] } );
	const removeTab = ( index ) =>
		setAttributes( { tabs: tabs.filter( ( _tab, i ) => i !== index ) } );
	// The tab blocks first, so the editor of the new shape finds them and adds no tab of its own; both
	// in one batch, so one Undo takes the whole conversion back.
	const convert = () =>
		registry.batch( () => {
			replaceInnerBlocks( clientId, tabsToBlocks( tabs ) );
			setAttributes( { tabs: [] } );
		} );

	return (
		<div { ...blockProps }>
			<InspectorControls>
				<PanelBody title={ __( 'Tabs', 'corex' ) }>
					<Button variant="secondary" onClick={ addTab }>
						{ __( 'Add tab', 'corex' ) }
					</Button>
				</PanelBody>
			</InspectorControls>

			<Notice
				status="warning"
				isDismissible={ false }
				actions={ [
					{
						label: __( 'Convert', 'corex' ),
						onClick: convert,
						variant: 'primary',
					},
				] }
			>
				{ __(
					'These tabs were saved before a tab could hold blocks, and the page shows them as it always has. Converting makes each tab a tab block: its label stays, its text becomes a paragraph you can add any blocks to, and the page shows the tabs with keyboard keys, a link to each tab and an accordion on phones.',
					'corex'
				) }
			</Notice>

			{ tabs.map( ( tab, index ) => (
				<div className="corex-tabs__edit-row" key={ index }>
					<RichText
						tagName="span"
						className="corex-tabs__label"
						value={ tab.label }
						onChange={ ( v ) => setTab( index, 'label', v ) }
						placeholder={ __( 'Tab label', 'corex' ) }
					/>
					<div className="corex-tabs__panel">
						<RichText
							tagName="div"
							value={ tab.content }
							onChange={ ( v ) => setTab( index, 'content', v ) }
							placeholder={ __( 'Tab content', 'corex' ) }
						/>
						<Button
							isDestructive
							variant="link"
							onClick={ () => removeTab( index ) }
						>
							{ __( 'Remove tab', 'corex' ) }
						</Button>
					</div>
				</div>
			) ) }

			<Button variant="secondary" onClick={ addTab }>
				{ __( 'Add tab', 'corex' ) }
			</Button>
		</div>
	);
}
