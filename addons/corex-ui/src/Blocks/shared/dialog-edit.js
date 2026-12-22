/**
 * The editor of a dialog block that holds blocks (spec 136, User Story 6 criterion 5; FR-037).
 *
 * In place: the button and, under it, the open panel, with the elements `DialogMarkup` prints. The title,
 * the button's label and the blocks are edited where they stand; the two buttons are drawn and open and close nothing.
 * The class `is-editing` puts the panel in the canvas and not over it (`_dialog-panel.scss`).
 */
import {
	useBlockProps,
	useInnerBlocksProps,
	InnerBlocks,
	InspectorControls,
	RichText,
	store as blockEditorStore,
} from '@wordpress/block-editor';
import { PanelBody } from '@wordpress/components';
import { useSelect } from '@wordpress/data';
import { __ } from '@wordpress/i18n';
import { plainText } from './plain-text';
import { titleHelp } from './title-help';

/**
 * A press on the opening button types its label, at its end. The button is wider than its words, and right to
 * left the browser puts a press on an empty one in the button and not in them.
 *
 * @param {Object}      press               A click.
 * @param {Element}     press.target        What was pressed.
 * @param {HTMLElement} press.currentTarget The button.
 */
function typeLabel( { target, currentTarget } ) {
	const label = currentTarget.querySelector( '[contenteditable]' );
	if ( label.contains( target ) ) {
		return;
	}
	label.focus();
	const caret = label.ownerDocument.defaultView.getSelection();
	caret.selectAllChildren( label );
	caret.collapseToEnd();
}

/**
 * @param {Object}   props
 * @param {string}   props.name          The class every class of the block starts with (`corex-modal`).
 * @param {string}   [props.variant]     A class the panel carries beside it (`corex-drawer--start`).
 * @param {Object}   props.attributes    The block's attributes.
 * @param {Function} props.setAttributes Sets them.
 * @param {string}   props.clientId      The block.
 */
export function DialogEdit( {
	name,
	variant = '',
	attributes,
	setAttributes,
	clientId,
} ) {
	const { title, triggerLabel } = attributes;
	const isEmpty = useSelect(
		( select ) => ! select( blockEditorStore ).getBlockCount( clientId ),
		[ clientId ]
	);
	const blockProps = useBlockProps( { className: `${ name }-wrap` } );
	const bodyProps = useInnerBlocksProps(
		{ className: `${ name }__body` },
		// An empty body says where to write. No template: it would put a paragraph in a saved dialog that
		// has a title alone, and the page would have something to save as soon as it was opened.
		{
			renderAppender: isEmpty
				? InnerBlocks.DefaultBlockAppender
				: undefined,
		}
	);
	const help = titleHelp( attributes );

	return (
		<>
			{ help && (
				<InspectorControls>
					<PanelBody>
						<p>{ help }</p>
					</PanelBody>
				</InspectorControls>
			) }
			<div { ...blockProps }>
				<button
					type="button"
					className={ `${ name }__trigger` }
					tabIndex={ -1 }
					onClick={ typeLabel }
				>
					{ /* A browser types into no button that is itself editable. */ }
					<RichText
						{ ...plainText( triggerLabel, ( text ) =>
							setAttributes( { triggerLabel: text } )
						) }
						identifier="triggerLabel"
						tagName="span"
						placeholder={ __( 'Open', 'corex' ) }
						aria-label={ __( 'Button label', 'corex' ) }
					/>
				</button>
				<dialog
					open
					className={ [ name, variant, 'is-editing' ]
						.filter( Boolean )
						.join( ' ' ) }
					aria-label={
						title || triggerLabel || __( 'Open', 'corex' )
					}
				>
					<div className={ `${ name }__header` }>
						<RichText
							{ ...plainText( title, ( text ) =>
								setAttributes( { title: text } )
							) }
							identifier="title"
							tagName="h2"
							className={ `${ name }__title` }
							placeholder={ __( 'Title', 'corex' ) }
							aria-label={ __( 'Title', 'corex' ) }
						/>
						<button
							type="button"
							className={ `${ name }__close` }
							tabIndex={ -1 }
							aria-label={ __( 'Close', 'corex' ) }
						>
							{ /* The cross `DialogMarkup::CROSS` prints. */ }
							<svg
								className={ `${ name }__cross` }
								viewBox="0 0 24 24"
								aria-hidden="true"
								focusable="false"
							>
								<path
									d="M6 6l12 12M18 6 6 18"
									fill="none"
									stroke="currentColor"
									strokeWidth="1.75"
									strokeLinecap="round"
								/>
							</svg>
						</button>
					</div>
					<div { ...bodyProps } />
				</dialog>
			</div>
		</>
	);
}
