/**
 * Corex Tab: one tab of a tabs block, its label and a panel that holds any blocks (spec 136 slices 6a
 * and 11a, User Story 5; FR-033, FR-045).
 *
 * In place, with the page's elements: the label is typed in the tab's title and the panel's blocks
 * are edited where they stand. The block saves its inner blocks only; `TabRenderer` prints the page,
 * where the panel's `id` is the tab's fragment. The fragment is made from the label while the tab is
 * new, kept once the tab has been left with a label, and can be written in the inspector. A tab with
 * no label is drawn here so it can be filled, and is skipped on the page. "Open when the page loads"
 * (`./open-by-default`), off by default, is for the page alone: every panel is shown here.
 */
import { registerBlockType } from '@wordpress/blocks';
import {
	useBlockProps,
	useInnerBlocksProps,
	InnerBlocks,
	InspectorControls,
	RichText,
} from '@wordpress/block-editor';
import { PanelBody, TextControl, ToggleControl } from '@wordpress/components';
import { useEffect, useRef } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import metadata from './block.json';
import { fragmentOf, labelChange } from './fragment';
import { useOpenByDefault } from './open-by-default';

function Edit( { attributes, setAttributes, isSelected, clientId } ) {
	const { label, fragment, openByDefault } = attributes;
	const setOpenByDefault = useOpenByDefault( clientId, setAttributes );
	// A tab with no fragment when it is opened is new: its fragment follows its label until the tab
	// is left with a label typed.
	const following = useRef( ! fragment );
	useEffect( () => {
		if ( ! isSelected && label ) {
			following.current = false;
		}
	}, [ isSelected, label ] );

	const blockProps = useBlockProps( { className: 'corex-tabs__section' } );
	const innerBlocksProps = useInnerBlocksProps(
		{ className: 'corex-tabs__panel' },
		{ template: [ [ 'core/paragraph' ] ] }
	);
	const address = fragment || fragmentOf( label );

	return (
		<>
			<InspectorControls>
				<PanelBody title={ __( 'Tab settings', 'corex' ) }>
					<TextControl
						__nextHasNoMarginBottom
						__next40pxDefaultSize
						label={ __( 'Tab address', 'corex' ) }
						help={
							address
								? sprintf(
										/* translators: %s: the tab's address fragment, such as "pricing". */
										__(
											'A link to this page that ends in #%s opens this tab. It is made from the label when the tab is new, and kept when the label changes.',
											'corex'
										),
										address
									)
								: __(
										'Made from the label when the tab is new, and kept when the label changes. A link to this page that ends in it opens this tab.',
										'corex'
									)
						}
						value={ fragment }
						placeholder={ fragmentOf( label ) }
						onChange={ ( value ) =>
							setAttributes( { fragment: value } )
						}
						onBlur={ ( event ) =>
							setAttributes( {
								fragment: fragmentOf( event.target.value ),
							} )
						}
					/>
					<ToggleControl
						__nextHasNoMarginBottom
						label={ __( 'Open when the page loads', 'corex' ) }
						help={ __(
							'You see it on the page, not here. Turning it on turns it off for the other tabs of this block. If you copy a tab and two end up set to this, the first one opens.',
							'corex'
						) }
						checked={ !! openByDefault }
						onChange={ setOpenByDefault }
					/>
				</PanelBody>
			</InspectorControls>
			<div { ...blockProps }>
				<RichText
					tagName="div"
					className="corex-tabs__title"
					value={ label }
					onChange={ ( value ) =>
						setAttributes( labelChange( value, following.current ) )
					}
					placeholder={ __( 'Tab label', 'corex' ) }
					aria-label={ __( 'Tab label', 'corex' ) }
					allowedFormats={ [ 'core/bold', 'core/italic' ] }
					withoutInteractiveFormatting
				/>
				<div { ...innerBlocksProps } />
			</div>
		</>
	);
}

registerBlockType( metadata.name, {
	edit: Edit,
	save: () => <InnerBlocks.Content />,
} );
