/**
 * Corex Carousel: a row of slides that each hold any blocks (spec 068, US9; spec 136 slice 7, User
 * Story 6; FR-036, FR-039).
 *
 * In place: the editor draws the page's elements, the slides one after another in the same scrolling
 * row, and each slide's blocks are edited where they stand. The view script does not run here, so
 * nothing moves by itself; the arrows and the dots go to a slide by selecting it, which scrolls it
 * into view, so every slide stays in reach. The block saves its inner blocks only; `CarouselRenderer`
 * prints the page. A carousel saved before it held blocks migrates when it is opened (`./deprecated`).
 *
 * In place of slides it may hold one Query Loop or one Gallery (spec 149, FR-010; `./sources`), edited
 * where it stands as anywhere else (`./track`). With nothing in it, it asks which. What its settings make of
 * its root, on each screen, is `./sizes` (spec 149, FR-020 to FR-025); one put in from the inserter fits the
 * screen, and one saved before those settings stays as it was.
 */
import './style.scss';
import './editor.scss';

import { createBlock, registerBlockType } from '@wordpress/blocks';
import {
	useBlockProps,
	useInnerBlocksProps,
	BlockControls,
	InnerBlocks,
	InspectorControls,
	store as blockEditorStore,
} from '@wordpress/block-editor';
import {
	BaseControl,
	Button,
	Notice,
	PanelBody,
	Placeholder,
	TextControl,
	ToggleControl,
	ToolbarButton,
	ToolbarGroup,
} from '@wordpress/components';
import { useDispatch, useSelect } from '@wordpress/data';
import { useEffect, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import metadata from './block.json';
import { CarouselControls } from './controls';
import { OptionsPanel } from './option-controls';
import { SizeControls, SmallScreensPanel } from './size-controls';
import { rootOf } from './sizes';
import { savedAsText } from './deprecated';
import {
	CHOICES,
	SLIDE,
	allowedBeside,
	holdsMore,
	refuseSlidesBesideSource,
	sourceOf,
} from './sources';
import { markTracks, useDrawnRow } from './track';

/**
 * The slide the editor is on: the one being edited, or the last one gone to. Reaching an arrow by keyboard
 * selects the carousel itself, so the slide is remembered, not read from the selection.
 *
 * @param {string} clientId The carousel.
 * @return {{count: number, current: number, go: (index: number) => void}} How many slides there are,
 *         the index of the current one, and a way to go to another.
 */
function useSlides( clientId ) {
	const { slideIds, editedIndex } = useSelect(
		( select ) => {
			const { getBlockOrder, getBlockParents, getSelectedBlockClientId } =
				select( blockEditorStore );
			const order = getBlockOrder( clientId );
			const selected = getSelectedBlockClientId();
			const chain = selected
				? [ selected, ...getBlockParents( selected ) ]
				: [];

			return {
				slideIds: order,
				editedIndex: ( order ?? [] ).findIndex( ( id ) =>
					chain.includes( id )
				),
			};
		},
		[ clientId ]
	);
	const { selectBlock } = useDispatch( blockEditorStore );
	const [ remembered, setRemembered ] = useState( 0 );

	useEffect( () => {
		if ( editedIndex >= 0 ) {
			setRemembered( editedIndex );
		}
	}, [ editedIndex ] );

	const ids = slideIds ?? [];
	const last = Math.max( 0, ids.length - 1 );

	return {
		count: ids.length,
		current: Math.min( remembered, last ),
		go( index ) {
			const next = Math.max( 0, Math.min( last, index ) );
			if ( ids[ next ] ) {
				setRemembered( next );
				selectBlock( ids[ next ] );
			}
		},
	};
}

/**
 * A carousel with nothing in it: asks what its slides come from. The question is the label, as WordPress
 * hides a placeholder's instructions where the block is narrow. A block dropped or pasted here answers too.
 *
 * @param {Object} props
 * @param {string} props.clientId   The carousel.
 * @param {Object} props.attributes Its attributes.
 */
function EmptyCarousel( { clientId, attributes } ) {
	const { replaceInnerBlocks } = useDispatch( blockEditorStore );
	const { children, ...innerBlocksProps } = useInnerBlocksProps(
		useBlockProps( rootOf( attributes, 0 ) ),
		{ allowedBlocks: allowedBeside( null ), renderAppender: false }
	);

	return (
		<section { ...innerBlocksProps }>
			{ children }
			<Placeholder label={ __( 'What goes in this carousel?', 'corex' ) }>
				{ CHOICES.map( ( { source, label, create } ) => (
					<Button
						key={ source }
						__next40pxDefaultSize
						variant="secondary"
						onClick={ () =>
							replaceInnerBlocks( clientId, create(), true )
						}
					>
						{ label }
					</Button>
				) ) }
			</Placeholder>
		</section>
	);
}

/**
 * A carousel of slides of its own.
 *
 * @param {Object} props
 * @param {string} props.clientId   The carousel.
 * @param {Object} props.attributes Its attributes.
 */
function SlidesCarousel( { clientId, attributes } ) {
	const { count, current, go } = useSlides( clientId );
	const { insertBlock } = useDispatch( blockEditorStore );
	const blockProps = useBlockProps( rootOf( attributes, count ) );
	const trackProps = useInnerBlocksProps(
		{ className: 'corex-carousel__track' },
		{
			allowedBlocks: allowedBeside( SLIDE ),
			defaultBlock: { name: SLIDE },
			directInsert: true,
			orientation: 'horizontal',
			// The "+" would lie over a slide's content; "Add slide" is in the toolbar.
			renderAppender: false,
		}
	);

	return (
		<>
			<BlockControls>
				<ToolbarGroup>
					<ToolbarButton
						onClick={ () =>
							insertBlock( createBlock( SLIDE ), count, clientId )
						}
					>
						{ __( 'Add slide', 'corex' ) }
					</ToolbarButton>
				</ToolbarGroup>
			</BlockControls>
			<section { ...blockProps }>
				<div className="corex-carousel__viewport">
					<ul { ...trackProps } />
				</div>
				{ /* The page prints a carousel only with a slide in it, so there is always one dot. */ }
				<CarouselControls
					attributes={ attributes }
					count={ Math.max( 1, count ) }
					current={ current }
					onGo={ go }
				/>
			</section>
		</>
	);
}

/**
 * A carousel of the records of a Query Loop or the images of a Gallery. The arrows and the dots move the
 * row; with no record or image there is nothing to move, as on the page.
 *
 * @param {Object} props
 * @param {Object} props.attributes Its attributes.
 * @param {string} props.source     The block it takes its slides from.
 */
function SourceCarousel( { attributes, source } ) {
	const { ref, count, current, go } = useDrawnRow();
	const { children, ...innerBlocksProps } = useInnerBlocksProps(
		useBlockProps( { ...rootOf( attributes, count ), ref } ),
		{ allowedBlocks: allowedBeside( source ), renderAppender: false }
	);

	return (
		<section { ...innerBlocksProps }>
			{ children }
			{ count > 0 && (
				<CarouselControls
					attributes={ attributes }
					count={ count }
					current={ current }
					onGo={ go }
				/>
			) }
		</section>
	);
}

/**
 * @param {string|null} source What a carousel takes its slides from.
 * @return {import('react').ComponentType} The component that draws it.
 */
function carouselOf( source ) {
	if ( source === null ) {
		return EmptyCarousel;
	}

	return source === SLIDE ? SlidesCarousel : SourceCarousel;
}

function Edit( { attributes, setAttributes, clientId } ) {
	const { autoplay, label } = attributes;
	const { source, isMixed } = useSelect(
		( select ) => {
			const blocks = select( blockEditorStore ).getBlocks( clientId );

			return { source: sourceOf( blocks ), isMixed: holdsMore( blocks ) };
		},
		[ clientId ]
	);
	const Carousel = carouselOf( source );

	return (
		<>
			<InspectorControls>
				<PanelBody title={ __( 'Carousel', 'corex' ) }>
					{ isMixed && (
						// The panel spaces what is a control, and this stands among them.
						<BaseControl __nextHasNoMarginBottom>
							<Notice status="warning" isDismissible={ false }>
								{ __(
									'This carousel holds more than one source of slides. Visitors see only the first: delete the others.',
									'corex'
								) }
							</Notice>
						</BaseControl>
					) }
					<SizeControls
						attributes={ attributes }
						setAttributes={ setAttributes }
					/>
					<ToggleControl
						__nextHasNoMarginBottom
						label={ __(
							'Autoplay (pauses on hover/focus)',
							'corex'
						) }
						checked={ autoplay }
						onChange={ ( value ) =>
							setAttributes( { autoplay: value } )
						}
					/>
					<TextControl
						__nextHasNoMarginBottom
						__next40pxDefaultSize
						label={ __( 'Accessible label', 'corex' ) }
						value={ label }
						onChange={ ( value ) =>
							setAttributes( { label: value } )
						}
					/>
				</PanelBody>
				<OptionsPanel
					attributes={ attributes }
					setAttributes={ setAttributes }
				/>
				<SmallScreensPanel
					attributes={ attributes }
					setAttributes={ setAttributes }
				/>
			</InspectorControls>
			<Carousel
				clientId={ clientId }
				attributes={ attributes }
				source={ source }
			/>
		</>
	);
}

markTracks();
refuseSlidesBesideSource();

registerBlockType( metadata.name, {
	edit: Edit,
	save: () => <InnerBlocks.Content />,
	deprecated: [ savedAsText ],
	// Put in from the inserter, a carousel shows fewer slides on a tablet and a phone (FR-021).
	variations: [
		{
			name: 'corex-carousel',
			isDefault: true,
			scope: [ 'inserter' ],
			attributes: { fitScreen: true },
		},
	],
} );
