/**
 * Jest: the editor of a carousel's slide (spec 136 slice 7, User Story 6; FR-036).
 *
 * A slide exists only inside a carousel, is drawn as the page's slide element, holds any blocks, and
 * saves only them.
 */
import metadata from './block.json';

const InnerBlocksContent = () => null;
const innerBlocksOptions = [];

jest.mock( '@wordpress/blocks', () => ( { registerBlockType: jest.fn() } ), {
	virtual: true,
} );
jest.mock(
	'@wordpress/block-editor',
	() => {
		const InnerBlocks = () => null;
		InnerBlocks.Content = InnerBlocksContent;

		return {
			useBlockProps: ( props ) => props || {},
			useInnerBlocksProps: ( props, options ) => {
				innerBlocksOptions.push( options );

				return { ...props, 'data-holds': 'blocks' };
			},
			InnerBlocks,
		};
	},
	{ virtual: true }
);

const { registerBlockType } = require( '@wordpress/blocks' );
require( './index.js' );

const [ name, config ] = registerBlockType.mock.calls[ 0 ];

describe( 'FR-036: a slide', () => {
	test( 'exists only inside a carousel and saves only its inner blocks', () => {
		expect( name ).toBe( metadata.name );
		expect( metadata.parent ).toEqual( [ 'corex/carousel' ] );
		expect( metadata.corex.editor ).toBe( 'in-place' );
		expect( metadata.attributes ).toBeUndefined();
		expect( config.save().type ).toBe( InnerBlocksContent );
	} );

	test( 'declares the anchor and a margin, as every block a person can insert does', () => {
		expect( metadata.supports.anchor ).toBe( true );
		expect( metadata.supports.spacing.margin ).toEqual( [
			'top',
			'bottom',
		] );
	} );

	test( 'is the slide element of the page, holds any blocks and starts with a paragraph', () => {
		const element = config.edit( {} );

		expect( element.type ).toBe( 'li' );
		expect( element.props ).toMatchObject( {
			className: 'corex-carousel__slide',
			'data-holds': 'blocks',
		} );
		expect( innerBlocksOptions[ 0 ].allowedBlocks ).toBeUndefined();
		expect( innerBlocksOptions[ 0 ].template ).toEqual( [
			[ 'core/paragraph' ],
		] );
	} );
} );
