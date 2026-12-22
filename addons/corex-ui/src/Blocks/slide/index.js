/**
 * Corex Slide: one slide of a carousel (spec 136 slice 7, User Story 6; FR-036).
 *
 * In place: the editor draws the page's slide element, and it is the element that holds the slide's
 * blocks, any of them. The block saves its inner blocks only; `SlideRenderer` prints the page. A
 * slide with nothing in it is drawn here so it can be filled, and is skipped on the page.
 */
import { registerBlockType } from '@wordpress/blocks';
import {
	useBlockProps,
	useInnerBlocksProps,
	InnerBlocks,
} from '@wordpress/block-editor';
import metadata from './block.json';

function Edit() {
	const innerBlocksProps = useInnerBlocksProps(
		useBlockProps( { className: 'corex-carousel__slide' } ),
		{ template: [ [ 'core/paragraph' ] ] }
	);

	return <li { ...innerBlocksProps } />;
}

registerBlockType( metadata.name, {
	edit: Edit,
	save: () => <InnerBlocks.Content />,
} );
