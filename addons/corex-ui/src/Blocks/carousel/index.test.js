/**
 * Jest: the carousel's editor (spec 068, US9; spec 136 slice 7, User Story 6 criteria 1 to 3;
 * FR-036, FR-039).
 *
 * The carousel holds slides, and only them, and saves its inner blocks. It is drawn with the page's
 * elements, and its arrows and dots go to a slide by selecting it, so every slide is in reach while
 * editing. Its options stay in the side panel. A carousel saved in the old shape (its slides' text in
 * `slides`, no inner blocks) is migrated when it is opened in the editor.
 */
import metadata from './block.json';

const InnerBlocksContent = () => null;
const innerBlocksOptions = [];
/** The last props each control of the side panel was drawn with, by its label. */
const mockControls = {};
/** The slides the carousel holds, the selected block, and the parents of a block. */
const mockStore = { order: [], selected: null, parents: {} };
const mockActions = { selectBlock: jest.fn(), insertBlock: jest.fn() };

jest.mock( './style.scss', () => ( {} ), { virtual: true } );
jest.mock(
	'@wordpress/blocks',
	() => ( {
		registerBlockType: jest.fn(),
		createBlock: ( name, attributes = {}, innerBlocks = [] ) => ( {
			name,
			attributes,
			innerBlocks,
		} ),
	} ),
	{ virtual: true }
);
jest.mock(
	'@wordpress/block-editor',
	() => {
		const InnerBlocks = () => null;
		InnerBlocks.Content = InnerBlocksContent;

		return {
			store: 'core/block-editor',
			useBlockProps: ( props ) => props || {},
			useInnerBlocksProps: ( props, options ) => {
				innerBlocksOptions.push( options );

				return { ...props, 'data-holds': 'blocks' };
			},
			InnerBlocks,
			InspectorControls: ( { children } ) => children,
			BlockControls: ( { children } ) => children,
		};
	},
	{ virtual: true }
);
jest.mock(
	'@wordpress/components',
	() => {
		const mockControl = ( props ) => {
			mockControls[ props.label ] = props;

			return null;
		};
		// eslint-disable-next-line import/no-extraneous-dependencies
		const mockElement = require( 'react' ).createElement;

		return {
			PanelBody: ( { children } ) => children,
			RangeControl: mockControl,
			ToggleControl: mockControl,
			TextControl: mockControl,
			ToolbarGroup: ( { children } ) => children,
			ToolbarButton: ( { children, onClick } ) =>
				mockElement(
					'button',
					{ onClick, className: 'toolbar' },
					children
				),
		};
	},
	{ virtual: true }
);
jest.mock(
	'@wordpress/data',
	() => ( {
		useSelect: ( mapSelect ) =>
			mapSelect( () => ( {
				getBlockOrder: () => mockStore.order,
				getSelectedBlockClientId: () => mockStore.selected,
				getBlockParents: ( id ) => mockStore.parents[ id ] || [],
			} ) ),
		useDispatch: () => mockActions,
	} ),
	{ virtual: true }
);
jest.mock(
	'@wordpress/i18n',
	() => ( {
		__: ( s ) => s,
		sprintf: ( format, value ) => format.replace( '%d', String( value ) ),
	} ),
	{ virtual: true }
);

// eslint-disable-next-line import/no-extraneous-dependencies
const { act, createElement } = require( 'react' );
// eslint-disable-next-line import/no-extraneous-dependencies
const { createRoot } = require( 'react-dom/client' );
const { registerBlockType } = require( '@wordpress/blocks' );
require( './index.js' );

const [ name, config ] = registerBlockType.mock.calls[ 0 ];

let container;
let root;
let setAttributes;

/**
 * Draws the carousel's edit in the page.
 *
 * @param {Object} attributes Attributes over the defaults.
 */
function draw( attributes = {} ) {
	act( () =>
		root.render(
			createElement( config.edit, {
				attributes: {
					slides: [],
					perView: 1,
					autoplay: false,
					label: '',
					...attributes,
				},
				setAttributes,
				clientId: 'c1',
			} )
		)
	);
}

const all = ( selector ) =>
	Array.from( container.querySelectorAll( selector ) );
const press = ( selector ) =>
	act( () => container.querySelector( selector ).click() );
const currentDots = () =>
	all( '.corex-carousel__dot' ).map( ( dot ) =>
		dot.getAttribute( 'aria-current' )
	);

beforeEach( () => {
	global.IS_REACT_ACT_ENVIRONMENT = true;
	innerBlocksOptions.length = 0;
	mockStore.order = [ 's1', 's2', 's3' ];
	mockStore.selected = null;
	mockStore.parents = {};
	jest.clearAllMocks();
	setAttributes = jest.fn();
	container = document.createElement( 'div' );
	document.body.appendChild( container );
	root = createRoot( container );
} );

afterEach( () => {
	act( () => root.unmount() );
	container.remove();
} );

describe( 'FR-036: the carousel holds slides', () => {
	test( 'registers by its block.json and saves only its inner blocks', () => {
		expect( name ).toBe( metadata.name );
		expect( metadata.corex.editor ).toBe( 'in-place' );
		expect( config.save().type ).toBe( InnerBlocksContent );
	} );

	test( 'the track holds the slides, only slides, and a new carousel starts with two', () => {
		draw( { perView: 3 } );
		const [ track ] = all( '[data-holds="blocks"]' );

		expect( track.tagName ).toBe( 'UL' );
		expect( track.className ).toBe( 'corex-carousel__track' );
		expect(
			container.querySelector(
				'section.corex-carousel.corex-carousel--per-3 > .corex-carousel__viewport > .corex-carousel__track'
			)
		).toBe( track );
		expect( innerBlocksOptions[ 0 ] ).toMatchObject( {
			allowedBlocks: [ 'corex/slide' ],
			template: [ [ 'corex/slide' ], [ 'corex/slide' ] ],
			defaultBlock: { name: 'corex/slide' },
			orientation: 'horizontal',
			// The "+" would lie over a slide; "Add slide" is in the toolbar.
			renderAppender: false,
		} );
		expect( metadata.allowedBlocks ).toEqual( [ 'corex/slide' ] );
	} );

	test( 'keeps the slides per view between 1 and 6, as the page does', () => {
		draw( { perView: 0 } );
		expect( all( '.corex-carousel--per-1' ) ).toHaveLength( 1 );
		draw( { perView: 9 } );
		expect( all( '.corex-carousel--per-6' ) ).toHaveLength( 1 );
	} );
} );

describe( 'User Story 6, criterion 3: every slide is in reach while editing', () => {
	test( 'a dot per slide, and a dot selects its slide', () => {
		draw();
		expect(
			all( '.corex-carousel__dot' ).map( ( dot ) =>
				dot.getAttribute( 'aria-label' )
			)
		).toEqual( [ 'Go to slide 1', 'Go to slide 2', 'Go to slide 3' ] );

		press( '.corex-carousel__dot:nth-child(3)' );
		expect( mockActions.selectBlock ).toHaveBeenCalledWith( 's3' );
		expect( currentDots() ).toEqual( [ null, null, 'true' ] );
	} );

	test( 'the arrows go to the slide before and after, and stop at the ends', () => {
		draw();
		press( '.corex-carousel__arrow--prev' );
		press( '.corex-carousel__arrow--next' );
		press( '.corex-carousel__arrow--next' );
		press( '.corex-carousel__arrow--next' );
		press( '.corex-carousel__arrow--prev' );
		expect( mockActions.selectBlock.mock.calls.flat() ).toEqual( [
			's1',
			's2',
			's3',
			's3',
			's2',
		] );
	} );

	test( 'the arrows start from the slide being edited, and keep it when the press selects the carousel', () => {
		mockStore.selected = 'p2';
		mockStore.parents = { p2: [ 'c1', 's2' ] };
		draw();
		expect( currentDots() ).toEqual( [ null, 'true', null ] );

		// Pressing a button of the carousel selects the carousel itself first.
		mockStore.selected = 'c1';
		draw();
		press( '.corex-carousel__arrow--next' );
		expect( mockActions.selectBlock ).toHaveBeenCalledWith( 's3' );
	} );

	test( 'a slide removed from the end leaves the last one current', () => {
		mockStore.selected = 's3';
		draw();
		mockStore.selected = null;
		mockStore.order = [ 's1', 's2' ];
		draw();
		expect( currentDots() ).toEqual( [ null, 'true' ] );
	} );

	test( '"Add slide" in the toolbar puts a slide at the end', () => {
		draw();
		expect(
			all( '.toolbar' ).map( ( button ) => button.textContent )
		).toEqual( [ 'Add slide' ] );
		press( '.toolbar' );
		expect( mockActions.insertBlock ).toHaveBeenCalledWith(
			{ name: 'corex/slide', attributes: {}, innerBlocks: [] },
			3,
			'c1'
		);
	} );
} );

describe( 'FR-036: its options stay as they were', () => {
	test( 'slides per view, autoplay and the accessible label are set in the side panel', () => {
		draw( { perView: 2, autoplay: true, label: 'News' } );

		expect( Object.keys( mockControls ) ).toEqual( [
			'Slides per view',
			'Autoplay (pauses on hover/focus)',
			'Accessible label',
		] );
		expect( mockControls[ 'Slides per view' ] ).toMatchObject( {
			value: 2,
			min: 1,
			max: 6,
		} );
		expect(
			mockControls[ 'Autoplay (pauses on hover/focus)' ].checked
		).toBe( true );
		expect( mockControls[ 'Accessible label' ].value ).toBe( 'News' );

		mockControls[ 'Slides per view' ].onChange( 4 );
		mockControls[ 'Autoplay (pauses on hover/focus)' ].onChange( false );
		mockControls[ 'Accessible label' ].onChange( 'Partners' );
		expect( setAttributes.mock.calls.flat() ).toEqual( [
			{ perView: 4 },
			{ autoplay: false },
			{ label: 'Partners' },
		] );
	} );
} );

describe( 'FR-039: a carousel saved in the old shape migrates when opened', () => {
	const [ legacy ] = config.deprecated;
	const OLD = {
		slides: [
			{ content: 'Our <strong>first</strong> slide.' },
			{ content: '' },
			{ content: 'الشريحة الثالثة' },
		],
	};
	const slide = ( innerBlocks ) => ( {
		name: 'corex/slide',
		attributes: {},
		innerBlocks,
	} );
	const paragraph = ( content ) => ( {
		name: 'core/paragraph',
		attributes: { content },
		innerBlocks: [],
	} );

	test( 'is eligible with old slides and no inner blocks, and only then', () => {
		expect( legacy.isEligible( OLD, [] ) ).toBe( true );
		expect( legacy.isEligible( OLD, undefined ) ).toBe( true );
		expect( legacy.isEligible( OLD, [ { name: 'corex/slide' } ] ) ).toBe(
			false
		);
		expect( legacy.isEligible( { slides: [] }, [] ) ).toBe( false );
		expect( legacy.isEligible( {}, [] ) ).toBe( false );
	} );

	test( 'keeps its own record of what the old block saved, whatever block.json becomes', () => {
		expect( legacy.save() ).toBeNull();
		expect( legacy.attributes ).toEqual( {
			slides: { type: 'array', default: [], items: { type: 'object' } },
			perView: { type: 'number', default: 1 },
			autoplay: { type: 'boolean', default: false },
			label: { type: 'string', default: '' },
		} );
		expect( legacy.supports ).toEqual( {
			html: false,
			anchor: true,
			align: [ 'wide', 'full' ],
			spacing: {
				margin: [ 'top', 'bottom' ],
				padding: [ 'vertical', 'horizontal' ],
			},
			color: { background: true, text: true },
		} );
		expect( legacy.attributes ).not.toBe( metadata.attributes );
		expect( legacy.supports ).not.toBe( metadata.supports );
	} );

	test( 'turns each old slide into a slide holding a paragraph with its text, and keeps the options', () => {
		const [ attributes, innerBlocks ] = legacy.migrate( {
			...OLD,
			perView: 3,
			autoplay: true,
			label: 'News',
			anchor: 'news',
		} );

		expect( attributes ).toEqual( {
			slides: [],
			perView: 3,
			autoplay: true,
			label: 'News',
			anchor: 'news',
		} );
		expect( innerBlocks ).toEqual( [
			slide( [ paragraph( 'Our <strong>first</strong> slide.' ) ] ),
			// A slide with no text stays, empty: the page skips it, as it did, until it is filled.
			slide( [] ),
			slide( [ paragraph( 'الشريحة الثالثة' ) ] ),
		] );
	} );

	test( 'brings nothing alive that the page left out, and keeps a line break the space it printed as', () => {
		const OLD_TEXT = 'Hi\n<b onclick="alert(1)">you</b><script>x</script>';
		const [ text ] = legacy.migrate( {
			slides: [ { content: OLD_TEXT } ],
		} )[ 1 ][ 0 ].innerBlocks;

		expect( text.attributes.content ).toBe( 'Hi <b>you</b>' );
	} );
} );
