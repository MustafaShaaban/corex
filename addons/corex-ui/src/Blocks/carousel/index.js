/**
 * Corex Carousel: a row of slides that each hold any blocks (spec 068, US9; spec 136 slice 7, User
 * Story 6; FR-036, FR-039).
 *
 * In place: the editor draws the page's elements, the slides one after another in the same scrolling
 * row, and each slide's blocks are edited where they stand. The view script does not run here, so
 * nothing moves by itself; the arrows and the dots go to a slide by selecting it, which scrolls it
 * into view, so every slide stays in reach. The block saves its inner blocks only; `CarouselRenderer`
 * prints the page. A carousel saved before it held blocks migrates when it is opened (`./deprecated`).
 */
import './style.scss';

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
	PanelBody,
	RangeControl,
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
import { savedAsText } from './deprecated';

const SLIDE = 'corex/slide';
const MIN_PER_VIEW = 1;
const MAX_PER_VIEW = 6;

/**
 * The slide the editor is on: the one being edited, or the last one gone to. Pressing an arrow selects
 * the carousel itself before the press counts, so the slide is remembered, not read from the selection.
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

function Edit( { attributes, setAttributes, clientId } ) {
	const { autoplay, label } = attributes;
	const perView = Math.max(
		MIN_PER_VIEW,
		Math.min( MAX_PER_VIEW, Math.trunc( attributes.perView ) || 0 )
	);
	const { count, current, go } = useSlides( clientId );
	const { insertBlock } = useDispatch( blockEditorStore );
	const blockProps = useBlockProps( {
		className: `corex-carousel corex-carousel--per-${ perView }`,
	} );
	const trackProps = useInnerBlocksProps(
		{ className: 'corex-carousel__track' },
		{
			allowedBlocks: [ SLIDE ],
			template: [ [ SLIDE ], [ SLIDE ] ],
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
			<InspectorControls>
				<PanelBody title={ __( 'Carousel', 'corex' ) }>
					<RangeControl
						__nextHasNoMarginBottom
						__next40pxDefaultSize
						label={ __( 'Slides per view', 'corex' ) }
						value={ attributes.perView }
						min={ MIN_PER_VIEW }
						max={ MAX_PER_VIEW }
						onChange={ ( value ) =>
							setAttributes( { perView: value } )
						}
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
			</InspectorControls>
			<section { ...blockProps }>
				<div className="corex-carousel__viewport">
					<ul { ...trackProps } />
				</div>
				{ /* The page prints a carousel only with a slide in it, so there is always one dot. */ }
				<CarouselControls
					count={ Math.max( 1, count ) }
					current={ current }
					onGo={ go }
				/>
			</section>
		</>
	);
}

registerBlockType( metadata.name, {
	edit: Edit,
	save: () => <InnerBlocks.Content />,
	deprecated: [ savedAsText ],
} );
