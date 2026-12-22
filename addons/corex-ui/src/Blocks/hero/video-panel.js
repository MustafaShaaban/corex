/**
 * The hero's video in the editor's side panel (spec 136 slice 9b, FR-055; design D-3): a WebM file, an MP4 file, or
 * both, from the media library. The canvas draws the poster, which is the hero's picture, never the video. With no
 * picture the page draws no video, and the panel says so.
 */
import { MediaUpload, MediaUploadCheck } from '@wordpress/block-editor';
import {
	BaseControl,
	Button,
	Flex,
	Notice,
	PanelBody,
} from '@wordpress/components';
import { useRef, useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';

/** Each format: its name, the setting that holds its address, and its type. */
const FORMATS = [
	{ name: 'WebM', attribute: 'videoWebm', mime: 'video/webm' },
	{ name: 'MP4', attribute: 'videoMp4', mime: 'video/mp4' },
];

/**
 * @param {string} url A file's address.
 * @return {string} The file's name, as a person wrote it.
 */
function fileName( url ) {
	const name = url.split( /[?#]/ )[ 0 ].split( '/' ).pop();
	try {
		return decodeURIComponent( name );
	} catch {
		return name;
	}
}

/**
 * @param {Object} attributes The hero's.
 * @return {boolean} Whether it has a video.
 */
export const hasVideo = ( attributes ) =>
	FORMATS.some( ( { attribute } ) => attributes[ attribute ] );

/**
 * @param {Object}                props
 * @param {Object}                props.attributes    The hero's.
 * @param {(set: Object) => void} props.setAttributes Sets some of them.
 * @param {boolean}               props.hasPoster     Whether it has a picture.
 */
export function VideoPanel( { attributes, setAttributes, hasPoster } ) {
	const [ isRefused, setIsRefused ] = useState( false );
	// As it was when the panel was first drawn: the panel does not close under a person who removes the video.
	const [ isFirstOpen ] = useState( hasVideo( attributes ) );
	const chooseButtons = useRef( {} );

	// The library offers one format, but a person can upload another in its window: each goes where it belongs.
	const choose = ( { url, mime } ) => {
		const format = FORMATS.find( ( one ) => one.mime === mime );
		setIsRefused( ! format );
		if ( format ) {
			setAttributes( { [ format.attribute ]: url } );
		}
	};

	// The button pressed goes with the video, so the focus moves to the one that adds another.
	const remove = ( attribute ) => {
		setAttributes( { [ attribute ]: '' } );
		chooseButtons.current[ attribute ].focus();
	};

	return (
		<PanelBody
			title={ __( 'Background video', 'corex' ) }
			initialOpen={ isFirstOpen }
		>
			<p>
				{ __(
					'It plays silently over the picture and repeats, with a Pause button. The picture shows first, and alone where the video does not play: with reduced motion, a slow connection or data saving. One format is enough; with both, WebM is tried first.',
					'corex'
				) }
			</p>
			<Flex direction="column" gap={ 4 }>
				{ hasVideo( attributes ) && ! hasPoster && (
					<Notice status="warning" isDismissible={ false }>
						{ __(
							'The video is not shown yet: it needs a poster. Add a picture.',
							'corex'
						) }
					</Notice>
				) }
				{ isRefused && (
					<Notice status="error" isDismissible={ false }>
						{ __(
							'The video must be a WebM or an MP4 file.',
							'corex'
						) }
					</Notice>
				) }
				{ FORMATS.map( ( { name, attribute, mime } ) => {
					const url = attributes[ attribute ];

					return (
						<BaseControl
							key={ attribute }
							help={
								url && (
									<span
										style={ { overflowWrap: 'anywhere' } }
									>
										{ fileName( url ) }
									</span>
								)
							}
						>
							<Flex justify="flex-start" wrap>
								<MediaUploadCheck>
									<MediaUpload
										onSelect={ choose }
										allowedTypes={ [ mime ] }
										render={ ( { open } ) => (
											<Button
												ref={ ( element ) => {
													chooseButtons.current[
														attribute
													] = element;
												} }
												variant="secondary"
												onClick={ open }
											>
												{ url
													? sprintf(
															/* translators: %s: a video format, WebM or MP4. */
															__(
																'Replace %s video',
																'corex'
															),
															name
														)
													: sprintf(
															/* translators: %s: a video format, WebM or MP4. */
															__(
																'Add %s video',
																'corex'
															),
															name
														) }
											</Button>
										) }
									/>
								</MediaUploadCheck>
								{ url && (
									<Button
										isDestructive
										variant="link"
										onClick={ () => remove( attribute ) }
									>
										{ sprintf(
											/* translators: %s: a video format, WebM or MP4. */
											__( 'Remove %s video', 'corex' ),
											name
										) }
									</Button>
								) }
							</Flex>
						</BaseControl>
					);
				} ) }
			</Flex>
		</PanelBody>
	);
}
