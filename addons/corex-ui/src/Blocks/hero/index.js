/**
 * Corex Hero: a dynamic block edited in place (spec 029; spec 136, FR-017 and User Story 7; designs D-3 and
 * D-3a). The editor draws the elements HeroRenderer prints: a `section`, its picture, its words and its actions
<<<<<<< HEAD
 * typed on the canvas, an action a link as on the page. A video is drawn as its poster, the picture. The address
 * fields are the editor's own (`data-corex-editor-only`); the picture and the settings are in the side panel.
 * `parity.json` and `tests/Fixtures/Blocks/hero-variants.json` are the trees both must draw.
=======
 * typed on the canvas, an action a link as on the page. The address fields are the editor's own
 * (`data-corex-editor-only`); the picture and the settings are in the side panel. `parity.json` and
 * `tests/Fixtures/Blocks/hero-variants.json` are the trees both must draw.
>>>>>>> origin/main
 * The text lives in attributes, and HeroRenderer prints it: the block saves only what its slot holds (`./slot`).
 */
import './style.scss';

import { registerBlockType, store as blocksStore } from '@wordpress/blocks';
import {
	useBlockProps,
	InnerBlocks,
	RichText,
	InspectorControls,
	MediaUpload,
	MediaUploadCheck,
	URLInputButton,
} from '@wordpress/block-editor';
import {
	BaseControl,
	PanelBody,
	Button,
	Flex,
	Notice,
	RangeControl,
	SelectControl,
} from '@wordpress/components';
import { useSelect } from '@wordpress/data';
import { __, _x } from '@wordpress/i18n';
import { plainText } from '../shared/plain-text';
import metadata from './block.json';
import { Slot, useSlot } from './slot';
<<<<<<< HEAD
import { hasVideo, VideoPanel } from './video-panel';
=======
>>>>>>> origin/main

/** The classes of the second action, by what it is. HeroRenderer prints the same. */
const SECOND_ACTIONS = {
	outline: 'wp-element-button is-style-corex-secondary corex-hero__second',
	link: 'corex-hero__link',
};

/**
 * @return {boolean} Whether the theme can draw the dark band, which a hero under its scrim is.
 */
function useHasBands() {
	return useSelect(
		( select ) =>
			( select( blocksStore ).getBlockStyles( 'core/group' ) || [] ).some(
				( { name } ) => name === 'corex-band-dark'
			),
		[]
	);
}

/**
 * The address of an action, in an element that is the editor's own.
 *
 * @param {string}                label    Whose address it is.
 * @param {string}                url      The address.
 * @param {(url: string) => void} onChange Sets it.
 */
const address = ( label, url, onChange ) => (
	<div data-corex-editor-only role="group" aria-label={ label }>
		<URLInputButton url={ url } onChange={ onChange } />
	</div>
);
<<<<<<< HEAD

function Edit( { name, attributes, setAttributes, clientId } ) {
	const {
		eyebrow,
		title,
		subtitle,
		level,
		ctaText,
		ctaUrl,
		image,
		layout,
		textAlign,
		secondText,
		secondUrl,
	} = attributes;
	const hasBands = useHasBands();
	const { isFilled, titles } = useSlot( name || metadata.name, clientId );

=======

function Edit( { name, attributes, setAttributes, clientId } ) {
	const {
		eyebrow,
		title,
		subtitle,
		level,
		ctaText,
		ctaUrl,
		image,
		layout,
		textAlign,
		secondText,
		secondUrl,
	} = attributes;
	const hasBands = useHasBands();
	const { isFilled, titles } = useSlot( name || metadata.name, clientId );

>>>>>>> origin/main
	const hasImage = Boolean( image && image.url );
	const isSplit = layout === 'split';
	const isBehind = hasImage && ! isSplit;
	const isStart = ! isSplit && textAlign === 'start';
	const scrim =
		isBehind && attributes.scrim !== 'none' ? attributes.scrim : undefined;
	const second = SECOND_ACTIONS[ attributes.secondStyle ];
<<<<<<< HEAD
	// With no picture to be its poster the page draws no video.
	const isVideo = hasImage && hasVideo( attributes );
	const isKit = Boolean(
		isSplit || isStart || scrim || second || isVideo || isFilled
	);
=======
	const isKit = Boolean( isSplit || isStart || scrim || second || isFilled );
>>>>>>> origin/main
	const set = ( attribute ) => ( value ) =>
		setAttributes( { [ attribute ]: value } );

	const blockProps = useBlockProps( {
		className: [
			'corex-hero',
			isKit && 'corex-hero--kit',
			isSplit && 'corex-hero--split',
			isStart && 'corex-hero--start',
			scrim && 'corex-hero--scrim',
<<<<<<< HEAD
			isVideo && ! isSplit && 'corex-hero--video',
=======
>>>>>>> origin/main
			scrim && hasBands && 'is-style-corex-band-dark',
		]
			.filter( Boolean )
			.join( ' ' ),
	} );

	const picture = hasImage && (
		<img
			className={ isSplit ? 'corex-hero__image' : 'corex-hero__bg' }
			src={ image.url }
			alt={ image.alt || '' }
		/>
	);
	const actions = (
		<>
			<RichText
				tagName="a"
				identifier="ctaText"
				className={
					isKit
						? 'wp-element-button corex-hero__cta'
						: 'corex-hero__cta'
				}
				value={ ctaText }
				onChange={ set( 'ctaText' ) }
				placeholder={ __( 'Button label', 'corex' ) }
				withoutInteractiveFormatting
			/>
			{ address( __( 'Button link', 'corex' ), ctaUrl, set( 'ctaUrl' ) ) }
			{ second && (
				<>
					<RichText
						{ ...plainText( secondText, set( 'secondText' ) ) }
						tagName="a"
						identifier="secondText"
						className={ second }
						placeholder={ __( 'Second action label', 'corex' ) }
					/>
					{ address(
						__( 'Second action link', 'corex' ),
						secondUrl,
						set( 'secondUrl' )
					) }
				</>
			) }
		</>
	);
	const text = (
		<div className="corex-hero__inner">
			<RichText
				tagName="p"
				identifier="eyebrow"
				className="corex-hero__eyebrow"
				value={ eyebrow }
				onChange={ set( 'eyebrow' ) }
				placeholder={ __( 'Eyebrow (optional)', 'corex' ) }
			/>
			{ ! isFilled && (
				<>
					<RichText
						tagName={ `h${ level || 2 }` }
						identifier="title"
						className="corex-hero__title"
						value={ title }
						onChange={ set( 'title' ) }
						placeholder={ __( 'Headline', 'corex' ) }
					/>
					<RichText
						tagName="p"
						identifier="subtitle"
						className="corex-hero__subtitle"
						value={ subtitle }
						onChange={ set( 'subtitle' ) }
						placeholder={ __( 'Subheadline (optional)', 'corex' ) }
					/>
				</>
			) }
			{ ( isFilled || titles ) && (
				<Slot isFilled={ isFilled } titles={ titles } />
			) }
			{ isKit ? (
				<div className="corex-hero__actions">{ actions }</div>
			) : (
				actions
			) }
		</div>
	);

	return (
		<section { ...blockProps }>
			<InspectorControls>
				<PanelBody title={ __( 'Hero', 'corex' ) }>
					<SelectControl
						label={ __( 'Layout', 'corex' ) }
						help={ __(
							'Split puts the picture beside the text where there is room, and under it where there is not.',
							'corex'
						) }
						value={ layout }
						options={ [
							{
								label: __( 'Centered', 'corex' ),
								value: 'centered',
							},
							{ label: __( 'Split', 'corex' ), value: 'split' },
						] }
						onChange={ set( 'layout' ) }
					/>
					{ ! isSplit && (
						<SelectControl
							label={ __( 'Text position', 'corex' ) }
							value={ textAlign }
							options={ [
								{
									label: __( 'Center', 'corex' ),
									value: 'center',
								},
								{
									label: __( 'Start', 'corex' ),
									value: 'start',
								},
							] }
							onChange={ set( 'textAlign' ) }
						/>
					) }
					<RangeControl
						label={ __( 'Heading level', 'corex' ) }
						value={ level || 2 }
						onChange={ set( 'level' ) }
						min={ 1 }
						max={ 6 }
					/>
					<SelectControl
						label={ __( 'Second action', 'corex' ) }
						value={ attributes.secondStyle }
						options={ [
							{ label: __( 'None', 'corex' ), value: 'none' },
							{
								label: __( 'Outline button', 'corex' ),
								value: 'outline',
							},
							{
								label: __( 'Text link', 'corex' ),
								value: 'link',
							},
						] }
						onChange={ set( 'secondStyle' ) }
					/>
				</PanelBody>
				<PanelBody title={ __( 'Picture', 'corex' ) }>
					<BaseControl>
						<Flex justify="flex-start">
							{ ' ' }
							<MediaUploadCheck>
								<MediaUpload
									onSelect={ ( media ) =>
										setAttributes( {
											image: {
												id: media.id,
												url: media.url,
												alt: media.alt || '',
											},
										} )
									}
									allowedTypes={ [ 'image' ] }
									value={ image && image.id }
									render={ ( { open } ) => (
										<Button
											variant="secondary"
											onClick={ open }
										>
											{ hasImage
												? __(
														'Replace picture',
														'corex'
													)
												: __(
														'Add a picture',
														'corex'
													) }
										</Button>
									) }
								/>
							</MediaUploadCheck>
							{ hasImage && (
								<Button
									isDestructive
									variant="link"
									onClick={ () =>
										setAttributes( { image: {} } )
									}
								>
									{ __( 'Remove picture', 'corex' ) }
								</Button>
							) }
						</Flex>
					</BaseControl>{ ' ' }
					{ isBehind && (
						<SelectControl
							label={ __( 'Scrim', 'corex' ) }
							help={ __(
								'A dark layer between the picture and the text.',
								'corex'
							) }
							value={ attributes.scrim }
							options={ [
								{ label: __( 'None', 'corex' ), value: 'none' },
								{
									label: _x(
										'Light',
										'scrim strength',
										'corex'
									),
									value: 'light',
								},
								{
									label: _x(
										'Medium',
										'scrim strength',
										'corex'
									),
									value: 'medium',
								},
								{
									label: _x(
										'Strong',
										'scrim strength',
										'corex'
									),
									value: 'strong',
								},
							] }
							onChange={ set( 'scrim' ) }
						/>
					) }
					{ isBehind && ! scrim && (
						<Notice status="warning" isDismissible={ false }>
							{ __(
								'The text may not be readable over this picture. Add a scrim.',
								'corex'
							) }
						</Notice>
					) }
				</PanelBody>
				<VideoPanel
					attributes={ attributes }
					setAttributes={ setAttributes }
					hasPoster={ hasImage }
				/>
			</InspectorControls>

			{ isSplit ? (
				<div className="corex-hero__split">
					{ text }
					{ hasImage && (
						<div className="corex-hero__media">{ picture }</div>
					) }
				</div>
			) : (
				<>
					{ picture }
					{ scrim && (
						<div
							className={ `corex-hero__scrim corex-hero__scrim--${ scrim }` }
						/>
					) }
					{ text }
				</>
			) }
		</section>
	);
}

registerBlockType( metadata.name, {
	edit: Edit,
	save: () => <InnerBlocks.Content />,
} );
