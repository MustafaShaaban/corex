/**
 * The picture beside an accordion item's question, in the editor (spec 136 slice 10b, FR-043; design D-4): its panel
 * in the side panel, and what the media library says of it. `AccordionPicture` prints it on the page from its id, so
 * a picture deleted from the library is on no page, and the panel says so.
 */
import {
	MediaUpload,
	MediaUploadCheck,
	store as blockEditorStore,
} from '@wordpress/block-editor';
import {
	Button,
	Flex,
	Notice,
	PanelBody,
	TextareaControl,
} from '@wordpress/components';
import { store as coreStore } from '@wordpress/core-data';
import { useDispatch, useSelect } from '@wordpress/data';
import { useRef } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

/**
 * The file an address is of, whatever size or edit of it: `2026/12/office` of `…/2026/12/office-300x150.jpg`. The same
 * rule as `AccordionPicture::fileOf()`.
 *
 * @param {string} url The address of a picture.
 * @return {string} Its folders and its name, without what WordPress adds to it.
 */
const fileOf = ( url ) =>
	url
		.replace( /[?#].*$/, '' )
		.split( '/' )
		.slice( -3 )
		.join( '/' )
		.replace( /\.\w+$/, '' )
		.replace( /(?:-(?:\d+x\d+|scaled|rotated|e\d{10,}))+$/, '' );

/**
 * @param {{id: number|undefined, url: string|undefined}} picture The picture chosen, if there is one.
 * @return {{url: string|undefined, isGone: boolean}} The address of what the page shows, and whether it was deleted.
 */
export function useLibraryPicture( { id, url } ) {
	const { record, error } = useSelect(
		( select ) => {
			if ( ! id ) {
				return {};
			}
			const { getEntityRecord, getResolutionError } = select( coreStore );
			const asked = [ 'postType', 'attachment', id, { context: 'view' } ];

			return {
				record: getEntityRecord( ...asked ),
				error: getResolutionError( 'getEntityRecord', asked ),
			};
		},
		[ id ]
	);

	// Content that came from another site has that site's number, which is another picture here.
	const isTheOneChosen =
		record?.source_url &&
		( ! url || fileOf( url ) === fileOf( record.source_url ) );

	return {
		url: isTheOneChosen
			? ( record.media_details?.sizes?.medium?.source_url ??
				record.source_url )
			: url,
		// WordPress gives the answer as it came, or read into an error. Any other failure says nothing of the picture.
		isGone: ( error?.status ?? error?.data?.status ) === 404,
	};
}

/**
 * @param {Object}                props
 * @param {Object}                props.attributes    The item's: `picture`, `{id, url}` or `{}`, and its `pictureAlt`.
 * @param {(set: Object) => void} props.setAttributes Sets some of them.
 * @param {boolean}               props.isGone        Whether the picture was deleted from the media library.
 */
export function PicturePanel( { attributes, setAttributes, isGone } ) {
	const { picture = {}, pictureAlt = '' } = attributes;
	const { __unstableMarkLastChangeAsPersistent: endUndoStep } =
		useDispatch( blockEditorStore );
	const panel = useRef( null );
	const chooseButton = useRef( null );
	const hasPicture = Boolean( picture.id );

	// The editor makes one step of undo of changes to the same attributes in a row. A picture chosen, then replaced or
	// removed, is a step each.
	const set = ( value, words ) => {
		setAttributes( { picture: value, pictureAlt: words } );
		endUndoStep();
	};

	// The button pressed goes with the picture, so the focus moves to the one that adds another, or to the panel's
	// title for a person who may not upload and has no such button.
	const remove = () => {
		set( {}, '' );
		(
			chooseButton.current ?? panel.current.querySelector( 'button' )
		).focus();
	};

	return (
		<PanelBody ref={ panel } title={ __( 'Picture', 'corex' ) }>
			<Flex direction="column" gap={ 4 }>
				{ hasPicture && isGone && (
					<Notice status="warning" isDismissible={ false }>
						{ __(
							'This picture is no longer in the media library, so the page shows none. Choose another or remove it.',
							'corex'
						) }
					</Notice>
				) }
				<Flex justify="flex-start" wrap>
					<MediaUploadCheck>
						<MediaUpload
							// Decoration until it is described here: the library's own words may repeat the question.
							onSelect={ ( { id, url } ) =>
								set(
									{ id, url },
									id === picture.id ? pictureAlt : ''
								)
							}
							allowedTypes={ [ 'image' ] }
							value={ picture.id }
							render={ ( { open } ) => (
								<Button
									ref={ chooseButton }
									variant="secondary"
									onClick={ open }
								>
									{ hasPicture
										? __( 'Replace picture', 'corex' )
										: __( 'Add a picture', 'corex' ) }
								</Button>
							) }
						/>
					</MediaUploadCheck>
					{ hasPicture && (
						<Button isDestructive variant="link" onClick={ remove }>
							{ __( 'Remove picture', 'corex' ) }
						</Button>
					) }
				</Flex>
				{ hasPicture && ! isGone && (
					<TextareaControl
						__nextHasNoMarginBottom
						label={ __( 'Picture description', 'corex' ) }
						help={ __(
							'Leave it empty for decoration, which a screen reader passes over. Fill it only when the picture says something the question does not: the words are read as part of the question.',
							'corex'
						) }
						value={ pictureAlt }
						onChange={ ( words ) =>
							setAttributes( { pictureAlt: words } )
						}
					/>
				) }
			</Flex>
		</PanelBody>
	);
}
