/**
 * Corex Accordion item: one question and its answer, inside an accordion (spec 136 slices 5 and 10,
 * User Story 4; FR-030, FR-032, FR-041, FR-043).
 *
 * In place, with the page's elements: a `details` with the question typed in its `summary` (as a
 * heading of the accordion's level, or plain text) beside the kit's chevron, and the answer, which
 * holds any blocks. The editor draws the item open and keeps it open when its question is pressed or
 * a space is typed in it, so the answer stays in reach. "Open when the page loads" is for the page
 * alone, off by default. A picture from the media library stands before the question (`./picture`), none
 * by default. The block saves its inner blocks only; `AccordionItemRenderer` prints the page.
 */
import { registerBlockType } from '@wordpress/blocks';
import {
	useBlockProps,
	useInnerBlocksProps,
	InnerBlocks,
	InspectorControls,
	RichText,
} from '@wordpress/block-editor';
import { PanelBody, ToggleControl } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import metadata from './block.json';
import { chevron } from '../accordion/chevron';
import { PicturePanel, useLibraryPicture } from './picture';

const LEVELS = [ 2, 3, 4, 5, 6 ];

/**
 * @param {number|string|undefined} level The accordion's heading level, from the block context.
 * @return {string} The question's tag: a heading of that level, or a `span` for plain text.
 */
function questionTag( level ) {
	return LEVELS.includes( Number( level ) )
		? `h${ Number( level ) }`
		: 'span';
}

/**
 * Keeps the item open: in the editor its question is a text field, not a toggle.
 *
 * @param {Event} event A press of the question, or a key let go in it.
 */
const keepOpen = ( event ) => event.preventDefault();

function Edit( { attributes, setAttributes, context } ) {
	const { picture = {}, pictureAlt } = attributes;
	const library = useLibraryPicture( picture.id );
	const blockProps = useBlockProps( {
		className: 'corex-accordion__item',
		open: true,
	} );
	const innerBlocksProps = useInnerBlocksProps(
		{ className: 'corex-accordion__content' },
		{ template: [ [ 'core/paragraph' ] ] }
	);

	return (
		<>
			<InspectorControls>
				<PanelBody title={ __( 'Accordion item settings', 'corex' ) }>
					<ToggleControl
						__nextHasNoMarginBottom
						label={ __( 'Open when the page loads', 'corex' ) }
						help={ __(
							'You see it on the page, not here. In an accordion that opens one at a time, only the first item set to this opens.',
							'corex'
						) }
						checked={ !! attributes.openByDefault }
						onChange={ ( openByDefault ) =>
							setAttributes( { openByDefault } )
						}
					/>
				</PanelBody>
				<PicturePanel
					attributes={ attributes }
					setAttributes={ setAttributes }
					isGone={ library.isGone }
				/>
			</InspectorControls>
			<details { ...blockProps }>
				<summary
					className="corex-accordion__summary"
					// The question's text field takes the focus; the summary is no stop of its own.
					tabIndex={ -1 }
					onClick={ keepOpen }
					onKeyUp={ keepOpen }
				>
					{ picture.id > 0 && ! library.isGone && (
						<img
							className="corex-accordion__picture"
							src={ library.url || picture.url }
							alt={ pictureAlt || '' }
						/>
					) }
					<RichText
						tagName={ questionTag(
							context?.[ 'corex/accordionHeadingLevel' ]
						) }
						className="corex-accordion__question"
						value={ attributes.question }
						onChange={ ( question ) =>
							setAttributes( { question } )
						}
						placeholder={ __( 'Question', 'corex' ) }
						aria-label={ __( 'Question', 'corex' ) }
						allowedFormats={ [ 'core/bold', 'core/italic' ] }
						withoutInteractiveFormatting
					/>
					{ chevron }
				</summary>
				<div { ...innerBlocksProps } />
			</details>
		</>
	);
}

registerBlockType( metadata.name, {
	edit: Edit,
	save: () => <InnerBlocks.Content />,
} );
