/**
 * Jest: the accordion item's editor (spec 136 slices 5 and 10, User Story 4; FR-030, FR-032, FR-041, FR-043).
 *
 * An item exists only inside an accordion. Its question is typed in place, in the `summary`, as a
 * heading of the accordion's level or as plain text; its answer holds any blocks. The item is
 * drawn open, and pressing its question does not close it, so both stay in reach while editing.
 * The kit's chevron sits beside the question, hidden from assistive technology.
 */
import metadata from './block.json';

const RichTextMock = () => null;
const InnerBlocksContent = () => null;
const ToggleControlMock = () => null;
const innerBlocksOptions = [];
const mockLibrary = { url: undefined, isGone: false };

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
			RichText: RichTextMock,
			InspectorControls: ( { children } ) => children,
		};
	},
	{ virtual: true }
);
jest.mock(
	'@wordpress/components',
	() => ( {
		PanelBody: ( { children } ) => children,
		ToggleControl: ToggleControlMock,
	} ),
	{ virtual: true }
);
jest.mock( '@wordpress/i18n', () => ( { __: ( s ) => s } ), {
	virtual: true,
} );

// The panel, and what it reads of the library, have their own test: `picture.test.js`.
jest.mock( './picture', () => ( {
	PicturePanel: () => null,
	useLibraryPicture: ( { url } ) => ( { url, ...mockLibrary } ),
} ) );

const { registerBlockType } = require( '@wordpress/blocks' );
require( './index.js' );

function collect( node, test, out = [] ) {
	if ( Array.isArray( node ) ) {
		node.forEach( ( n ) => collect( n, test, out ) );
		return out;
	}
	if ( ! node || typeof node !== 'object' ) {
		return out;
	}
	if ( test( node ) ) {
		out.push( node );
	}
	collect( node.props && node.props.children, test, out );
	return out;
}

const byType = ( type ) => ( node ) => node.type === type;

const [ name, config ] = registerBlockType.mock.calls[ 0 ];

function draw( {
	question = 'What is CoreX?',
	openByDefault = false,
	picture = {},
	pictureAlt = '',
	context = {},
} = {} ) {
	const setAttributes = jest.fn();
	const element = config.edit( {
		attributes: { question, openByDefault, picture, pictureAlt },
		setAttributes,
		context,
	} );

	return { element, setAttributes };
}

describe( 'FR-030: an accordion item', () => {
	test( 'exists only inside an accordion and saves only its inner blocks', () => {
		expect( name ).toBe( metadata.name );
		expect( metadata.parent ).toEqual( [ 'corex/accordion' ] );
		expect( metadata.corex.editor ).toBe( 'in-place' );
		expect( config.save().type ).toBe( InnerBlocksContent );
	} );

	test( 'declares the anchor and a margin, as every block a person can insert does', () => {
		expect( metadata.supports.anchor ).toBe( true );
		expect( metadata.supports.spacing.margin ).toEqual( [
			'top',
			'bottom',
		] );
	} );

	test( 'the question is typed in place, in the summary', () => {
		const { element, setAttributes } = draw();
		const [ summary ] = collect( element, byType( 'summary' ) );
		const [ question ] = collect( summary, byType( RichTextMock ) );

		expect( summary.props.className ).toBe( 'corex-accordion__summary' );
		expect( question.props ).toMatchObject( {
			tagName: 'span',
			className: 'corex-accordion__question',
			value: 'What is CoreX?',
			placeholder: 'Question',
		} );
		question.props.onChange( 'Why CoreX?' );
		expect( setAttributes ).toHaveBeenCalledWith( {
			question: 'Why CoreX?',
		} );
	} );

	test( "FR-032: the question is a heading of the accordion's level", () => {
		const { element } = draw( {
			context: { 'corex/accordionHeadingLevel': 3 },
		} );

		expect(
			collect( element, byType( RichTextMock ) )[ 0 ].props.tagName
		).toBe( 'h3' );
		expect(
			collect(
				draw( { context: { 'corex/accordionHeadingLevel': 9 } } )
					.element,
				byType( RichTextMock )
			)[ 0 ].props.tagName
		).toBe( 'span' );
		expect( metadata.usesContext ).toContain(
			'corex/accordionHeadingLevel'
		);
	} );

	test( 'is drawn open, and pressing the question does not close it', () => {
		const { element } = draw();
		const [ details ] = collect( element, byType( 'details' ) );
		const [ summary ] = collect( element, byType( 'summary' ) );
		const event = { preventDefault: jest.fn() };

		expect( details.props.className ).toBe( 'corex-accordion__item' );
		expect( details.props.open ).toBe( true );
		summary.props.onClick( event );
		summary.props.onKeyUp( event );
		expect( event.preventDefault ).toHaveBeenCalledTimes( 2 );
		// Not a stop of its own for the keyboard: Tab goes to the question's text field.
		expect( summary.props.tabIndex ).toBe( -1 );
	} );

	test( 'the answer holds any blocks and starts with a paragraph', () => {
		innerBlocksOptions.length = 0;
		const { element } = draw();
		const [ answer ] = collect(
			element,
			( node ) => node.props && node.props[ 'data-holds' ] === 'blocks'
		);

		expect( answer.type ).toBe( 'div' );
		expect( answer.props.className ).toBe( 'corex-accordion__content' );
		expect( innerBlocksOptions[ 0 ].allowedBlocks ).toBeUndefined();
		expect( innerBlocksOptions[ 0 ].template ).toEqual( [
			[ 'core/paragraph' ],
		] );
	} );

	test( "FR-032: the kit's chevron follows the question, hidden from assistive technology", () => {
		const [ summary ] = collect( draw().element, byType( 'summary' ) );
		const [ icon ] = collect( summary, byType( 'svg' ) );

		expect( icon.props ).toMatchObject( {
			className: 'corex-accordion__icon',
			'aria-hidden': 'true',
			focusable: 'false',
		} );
	} );
} );

describe( 'FR-041: "Open when the page loads"', () => {
	const toggle = ( options ) => {
		const { element, setAttributes } = draw( options );
		const [ { props } ] = collect( element, byType( ToggleControlMock ) );

		return { ...props, setAttributes };
	};

	test( 'is off by default and sets openByDefault', () => {
		expect( metadata.attributes.openByDefault ).toEqual( {
			type: 'boolean',
			default: false,
		} );
		const { label, checked, onChange, setAttributes } = toggle();

		expect( label ).toBe( 'Open when the page loads' );
		expect( [
			checked,
			toggle( { openByDefault: true } ).checked,
		] ).toEqual( [ false, true ] );
		onChange( true );
		expect( setAttributes ).toHaveBeenCalledWith( { openByDefault: true } );
	} );

	test( 'the canvas keeps every item open either way, so the help says it is seen on the page', () => {
		[ false, true ].forEach( ( openByDefault ) => {
			const [ details ] = collect(
				draw( { openByDefault } ).element,
				byType( 'details' )
			);
			expect( details.props.open ).toBe( true );
		} );
		expect( toggle().help ).toContain( 'on the page, not here' );
	} );
} );

describe( 'FR-043: the picture beside the question', () => {
	const PICTURE = { id: 7, url: 'https://example.test/a.jpg' };
	const summaryOf = ( options ) =>
		collect( draw( options ).element, byType( 'summary' ) )[ 0 ];
	const partsOf = ( options ) =>
		summaryOf( options ).props.children.filter( Boolean );

	beforeEach( () => {
		delete mockLibrary.url;
		mockLibrary.isGone = false;
	} );

	test( 'none by default: the question is the first thing in the summary', () => {
		expect( metadata.attributes ).toMatchObject( {
			picture: { type: 'object', default: {} },
			pictureAlt: { type: 'string', default: '' },
		} );
		expect( partsOf()[ 0 ].type ).toBe( RichTextMock );
	} );

	test( 'is drawn as on the page: first in the summary, outside the question, decoration unless described', () => {
		const [ picture, question ] = partsOf( { picture: PICTURE } );

		expect( picture.type ).toBe( 'img' );
		expect( picture.props ).toEqual( {
			className: 'corex-accordion__picture',
			src: PICTURE.url,
			alt: '',
		} );
		expect( question.type ).toBe( RichTextMock );
		expect(
			partsOf( { picture: PICTURE, pictureAlt: 'A view' } )[ 0 ].props.alt
		).toBe( 'A view' );
	} );

	test( 'shows the picture the library has now, and none when it was deleted there', () => {
		mockLibrary.url = 'https://example.test/a-edited.jpg';
		expect( partsOf( { picture: PICTURE } )[ 0 ].props.src ).toBe(
			mockLibrary.url
		);

		mockLibrary.isGone = true;
		expect( partsOf( { picture: PICTURE } )[ 0 ].type ).toBe(
			RichTextMock
		);
	} );

	test( 'the panel sets it on the item', () => {
		const { PicturePanel } = require( './picture' );
		mockLibrary.isGone = true;
		const { element, setAttributes } = draw( { picture: PICTURE } );
		const [ { props } ] = collect( element, byType( PicturePanel ) );

		expect( props.attributes.picture ).toBe( PICTURE );
		expect( props ).toMatchObject( { setAttributes, isGone: true } );
	} );
} );
