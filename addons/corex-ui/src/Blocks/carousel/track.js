/**
 * The row of a carousel that takes its slides from a Query Loop or a Gallery, in the canvas (spec 149,
 * FR-011, FR-029a). WordPress draws the loop and the gallery there, so the element that holds the records or
 * the images is itself the row: it is given the page's class for it, and `editor.scss` lays it out.
 */
import { store as blockEditorStore } from '@wordpress/block-editor';
import { createHigherOrderComponent } from '@wordpress/compose';
import { useSelect } from '@wordpress/data';
import { useCallback, useEffect, useRef, useState } from '@wordpress/element';
// eslint-disable-next-line import/no-extraneous-dependencies -- WordPress serves it; never bundled.
import { addFilter } from '@wordpress/hooks';
import { GALLERY, LOOP } from './sources';

const CAROUSEL = 'corex/carousel';
const TEMPLATE = 'core/post-template';
const TRACK = 'corex-carousel__track';

/**
 * Whether a block holds a carousel's slides, as the page decides it: a gallery the carousel holds, or the
 * Post Template of the loop it holds, but not one of a loop beside it or in a record.
 *
 * @param {string}        name    The block.
 * @param {Array<string>} parents The names of the blocks around it, the nearest first.
 * @return {boolean} Whether it is the carousel's row.
 */
export function isTrack( name, parents ) {
	if ( name === GALLERY ) {
		return parents[ 0 ] === CAROUSEL;
	}
	const loop = parents.indexOf( LOOP );

	return (
		name === TEMPLATE &&
		loop !== -1 &&
		parents[ loop + 1 ] === CAROUSEL &&
		! parents.slice( 0, loop ).includes( TEMPLATE ) &&
		! parents.slice( 0, loop ).includes( CAROUSEL )
	);
}

function MarkedBlock( { BlockListBlock, ...props } ) {
	const { name, clientId, wrapperProps } = props;
	const isRow = useSelect(
		( select ) => {
			const { getBlockName, getBlockParents } =
				select( blockEditorStore );

			return isTrack(
				name,
				getBlockParents( clientId, true ).map( getBlockName )
			);
		},
		[ clientId, name ]
	);

	return (
		<BlockListBlock
			{ ...props }
			wrapperProps={
				isRow
					? {
							...wrapperProps,
							className: [ wrapperProps?.className, TRACK ]
								.filter( Boolean )
								.join( ' ' ),
						}
					: wrapperProps
			}
		/>
	);
}

/** Marks the row as WordPress draws it. */
export function markTracks() {
	addFilter(
		'editor.BlockListBlock',
		'corex/carousel-track',
		createHigherOrderComponent(
			( BlockListBlock ) => ( props ) =>
				props.name === GALLERY || props.name === TEMPLATE ? (
					<MarkedBlock
						BlockListBlock={ BlockListBlock }
						{ ...props }
					/>
				) : (
					<BlockListBlock { ...props } />
				),
			'withCarouselTrack'
		)
	);
}

/**
 * @param {Element} root The carousel.
 * @return {{track: Element|undefined, items: Array<Element>}} Its row, and the records or images drawn in it.
 *         WordPress keeps a hidden copy of the record being edited.
 */
function rowIn( root ) {
	// Not the row of a carousel among the blocks beside the records.
	const track = Array.from( root.querySelectorAll( `.${ TRACK }` ) ).find(
		( row ) => row.parentElement.closest( '.corex-carousel' ) === root
	);

	return {
		track,
		items: Array.from( track?.children ?? [] ).filter(
			( item ) =>
				item.matches( '.wp-block-post, .wp-block-image' ) &&
				item.style.display !== 'none'
		),
	};
}

/**
 * How many slides the canvas draws, and the way to each. A loop's records are not blocks, so they are
 * counted where they are drawn.
 *
 * @return {{ref: Object, count: number, current: number, go: (index: number) => void}} The carousel's ref,
 *         how many slides there are, the index of the last one gone to, and a way to go to another.
 */
export function useDrawnRow() {
	const ref = useRef();
	// One until the canvas has been read, as a carousel the page prints has at least one.
	const [ count, setCount ] = useState( 1 );
	const [ current, setCurrent ] = useState( 0 );

	useEffect( () => {
		const root = ref.current;
		const read = () => setCount( rowIn( root ).items.length );
		const { MutationObserver } = root.ownerDocument.defaultView;
		const observer = new MutationObserver( read );
		observer.observe( root, {
			attributeFilter: [ 'class', 'style' ],
			childList: true,
			subtree: true,
		} );
		read();

		return () => observer.disconnect();
	}, [] );

	const go = useCallback( ( index ) => {
		const { track, items } = rowIn( ref.current );
		const next = Math.max( 0, Math.min( items.length - 1, index ) );
		if ( ! items[ next ] ) {
			return;
		}
		setCurrent( next );
		// The row alone moves, as on the page.
		const slide = items[ next ].getBoundingClientRect();
		const row = track.getBoundingClientRect();
		const isRtl =
			track.ownerDocument.defaultView.getComputedStyle( track )
				.direction === 'rtl';
		track.scrollBy( {
			left: isRtl ? slide.right - row.right : slide.left - row.left,
		} );
	}, [] );

	return {
		ref,
		count,
		current: Math.min( current, Math.max( 0, count - 1 ) ),
		go,
	};
}
