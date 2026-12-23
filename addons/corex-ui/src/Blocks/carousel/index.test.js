/**
 * Jest: the carousel's editor (spec 068, US9; spec 136 slice 7, User Story 6 criteria 1 to 3;
 * FR-036, FR-039).
 *
 * The carousel holds slides, and only them, and saves its inner blocks. It is drawn with the page's
 * elements, and its arrows and dots go to a slide by selecting it, so every slide is in reach while
 * editing. Its options stay in the side panel. A carousel saved in the old shape (its slides' text in
 * `slides`, no inner blocks) is migrated when it is opened in the editor.
 *
 * In place of slides it holds one Query Loop or one Gallery (spec 149, FR-010, FR-011); with nothing in it, it
 * asks which. The row of those two is WordPress's own element, marked (`./track`).
 */
import metadata from './block.json';

const InnerBlocksContent = () => null;
const innerBlocksOptions = [];
/** The last props each control of the side panel was drawn with, by its label. */
const mockControls = {};
/** The slides the carousel holds, what they are, the selected block, and the parents of a block. */
const mockStore = {
	order: [],
	blocks: [],
	selected: null,
	parents: {},
	names: {},
};
const mockActions = {
	selectBlock: jest.fn(),
	insertBlock: jest.fn(),
	replaceInnerBlocks: jest.fn(),
};
/** The filters the carousel adds, by the hook. */
const mockFilters = {};

jest.mock( './style.scss', () => ( {} ), { virtual: true } );
jest.mock( './editor.scss', () => ( {} ), { virtual: true } );
jest.mock(
	'@wordpress/hooks',
	() => ( {
		addFilter: ( hook, _name, filter ) => {
			mockFilters[ hook ] = filter;
		},
	} ),
	{ virtual: true }
);
jest.mock(
	'@wordpress/compose',
	() => ( { createHigherOrderComponent: ( wrap ) => wrap } ),
	{ virtual: true }
);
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
			Notice: ( { children } ) =>
				mockElement( 'div', { className: 'notice' }, children ),
			BaseControl: ( { children } ) =>
				mockElement( 'div', { className: 'control' }, children ),
			Placeholder: ( { children, label } ) =>
				mockElement(
					'div',
					{ className: 'placeholder' },
					label,
					children
				),
			Button: ( { children, onClick } ) =>
				mockElement(
					'button',
					{ onClick, className: 'choice' },
					children
				),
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
				getBlocks: () => mockStore.blocks,
				getBlockName: ( id ) => mockStore.names[ id ],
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

/** Lets the canvas be read again after what is drawn in it has changed. */
const settle = () => act( () => Promise.resolve() );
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
	mockStore.blocks = mockStore.order.map( () => ( {
		name: 'corex/slide',
	} ) );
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

	test( 'the track holds the slides, and only slides', () => {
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
			defaultBlock: { name: 'corex/slide' },
			orientation: 'horizontal',
			// The "+" would lie over a slide; "Add slide" is in the toolbar.
			renderAppender: false,
		} );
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

test( 'pressing an arrow or a dot selects nothing, or on a phone the toolbar would move it from under the pointer', () => {
	draw();
	const buttons = all( '.corex-carousel__controls button' );
	expect( buttons ).toHaveLength( 5 );
	for ( const button of buttons ) {
		const down = new window.MouseEvent( 'mousedown', {
			bubbles: true,
			cancelable: true,
		} );
		act( () => button.dispatchEvent( down ) );
		expect( down.defaultPrevented ).toBe( true );
	}
} );

describe( 'spec 149, FR-010: a carousel takes its slides from one place', () => {
	const hold = ( ...names ) => {
		mockStore.blocks = names.map( ( block ) => ( { name: block } ) );
	};
	const allowed = () => innerBlocksOptions.at( -1 ).allowedBlocks;

	test( 'with nothing in it, it asks which, and takes any of the three', () => {
		hold();
		draw();

		expect( container.querySelector( '.placeholder' ).textContent ).toBe(
			'What goes in this carousel?My own slidesPosts from the sitePictures'
		);
		expect( all( '.corex-carousel__controls' ) ).toHaveLength( 0 );
		expect( allowed() ).toEqual( [
			'corex/slide',
			'core/query',
			'core/gallery',
		] );
		expect( metadata.allowedBlocks ).toEqual( allowed() );
	} );

	test.each( [
		[ 'My own slides', [ 'corex/slide', 'corex/slide' ] ],
		[ 'Posts from the site', [ 'core/query' ] ],
		[ 'Pictures', [ 'core/gallery' ] ],
	] )( '"%s" puts it in and selects it', ( label, names ) => {
		hold();
		draw();
		act( () =>
			all( '.choice' )
				.find( ( button ) => button.textContent === label )
				.click()
		);

		const [ id, blocks, isSelected ] =
			mockActions.replaceInnerBlocks.mock.calls[ 0 ];
		expect( [ id, isSelected ] ).toEqual( [ 'c1', true ] );
		expect( blocks.map( ( block ) => block.name ) ).toEqual( names );
	} );

	test( 'a loop starts with the newest posts, each with its picture and its title, and words for none', () => {
		hold();
		draw();
		act( () => all( '.choice' )[ 1 ].click() );
		const [ loop ] = mockActions.replaceInnerBlocks.mock.calls[ 0 ][ 1 ];

		expect( loop.attributes.query ).toMatchObject( {
			postType: 'post',
			perPage: 8,
			orderBy: 'date',
			order: 'desc',
			inherit: false,
		} );
		expect(
			loop.innerBlocks.map( ( block ) => [
				block.name,
				block.innerBlocks.map( ( inner ) => inner.name ),
			] )
		).toEqual( [
			[
				'core/post-template',
				[ 'core/post-featured-image', 'core/post-title' ],
			],
			[ 'core/query-no-results', [ 'core/paragraph' ] ],
		] );
	} );

	test.each( [
		// WordPress changes a loop's design by putting another loop in its place.
		[ 'core/query', [ 'core/query' ] ],
		[ 'core/gallery', [] ],
		[ 'corex/slide', [ 'corex/slide' ] ],
	] )(
		'once it holds %s, the others are not offered',
		async ( source, names ) => {
			hold( source );
			draw();
			await settle();
			expect( allowed() ).toEqual( names );
			expect( all( '.placeholder, .notice' ) ).toHaveLength( 0 );
		}
	);

	test( 'nor is a slide, which WordPress lets into any carousel for naming it as its parent', () => {
		const filter =
			mockFilters[ 'blockEditor.__unstableCanInsertBlockType' ];
		const may = ( blockName, parent, canInsert = true ) =>
			filter( canInsert, { name: blockName }, 'c1', {
				getBlock: () => parent,
			} );
		const holding = ( ...names ) => ( {
			name: 'corex/carousel',
			innerBlocks: names.map( ( one ) => ( { name: one } ) ),
		} );

		expect( may( 'corex/slide', holding( 'core/query' ) ) ).toBe( false );
		expect( may( 'corex/slide', holding( 'core/gallery' ) ) ).toBe( false );
		expect( may( 'corex/slide', holding() ) ).toBe( true );
		expect( may( 'corex/slide', holding( 'corex/slide' ) ) ).toBe( true );
		// It refuses only; and what goes elsewhere, or at the top of the page, is not its business.
		expect( may( 'corex/slide', holding(), false ) ).toBe( false );
		expect( may( 'core/query', holding( 'core/query' ) ) ).toBe( true );
		expect( may( 'core/paragraph', null ) ).toBe( true );
	} );

	test( 'a second source is named in the side panel, and the first draws the carousel', async () => {
		hold( 'corex/slide', 'corex/slide', 'core/query' );
		draw();
		// In a control's own element, so it stands as far from the setting under it as a setting does.
		expect( all( '.control > .notice' ) ).toHaveLength( 1 );
		expect( all( 'ul.corex-carousel__track' ) ).toHaveLength( 1 );

		hold( 'core/query', 'core/query' );
		draw();
		await settle();
		expect( all( '.notice' ) ).toHaveLength( 1 );
	} );
} );

describe( 'spec 149, FR-011: the row of a loop or a gallery in the canvas', () => {
	/**
	 * Draws a carousel holding a loop, and what WordPress draws of it.
	 *
	 * @param {string} inside What the loop draws.
	 */
	async function drawLoop( inside ) {
		mockStore.blocks = [ { name: 'core/query' } ];
		draw( { perView: 3 } );
		const loop = document.createElement( 'div' );
		loop.innerHTML = inside;
		container.querySelector( 'section' ).prepend( loop );
		await settle();
	}
	const record = '<li class="wp-block-post"></li>';

	test( 'a dot per record drawn, without the hidden copy of the one edited', async () => {
		await drawLoop(
			`<ul class="corex-carousel__track">${ record }<li class="wp-block-post" style="display: none"></li>${ record }</ul>`
		);
		expect( all( '.corex-carousel__dot' ) ).toHaveLength( 2 );
	} );

	test( 'a dot moves the row and marks itself; no block is selected', async () => {
		await drawLoop(
			`<ul class="corex-carousel__track">${ record.repeat( 3 ) }</ul>`
		);
		const track = container.querySelector( '.corex-carousel__track' );
		track.scrollBy = jest.fn();
		track.getBoundingClientRect = () => ( { left: 20 } );
		track.children[ 2 ].getBoundingClientRect = () => ( { left: 220 } );
		press( '.corex-carousel__dot:nth-child(3)' );

		expect( track.scrollBy ).toHaveBeenCalledWith( { left: 200 } );
		expect( currentDots() ).toEqual( [ null, null, 'true' ] );
		expect( mockActions.selectBlock ).not.toHaveBeenCalled();
	} );

	test( 'a carousel beside the records has a row of its own, which is not counted', async () => {
		await drawLoop(
			`<section class="corex-carousel"><ul class="corex-carousel__track">${ record.repeat( 5 ) }</ul></section><ul class="corex-carousel__track">${ record.repeat( 2 ) }</ul>`
		);
		expect( all( '.corex-carousel__dot' ) ).toHaveLength( 2 );
	} );

	test( 'with no record there is nothing to move, as on the page', async () => {
		await drawLoop( '<p class="corex-carousel__track">No results.</p>' );
		expect( all( '.corex-carousel__controls' ) ).toHaveLength( 0 );
	} );

	test( 'only the loop or the gallery the carousel holds is marked as its row', () => {
		const { isTrack } = require( './track' );
		const carousel = 'corex/carousel';

		expect( isTrack( 'core/gallery', [ carousel ] ) ).toBe( true );
		expect( isTrack( 'core/gallery', [ 'corex/slide', carousel ] ) ).toBe(
			false
		);
		expect(
			isTrack( 'core/post-template', [ 'core/query', carousel ] )
		).toBe( true );
		expect(
			isTrack( 'core/post-template', [
				'core/group',
				'core/query',
				carousel,
				'corex/slide',
				carousel,
			] )
		).toBe( true );
		// In a slide, in a record, beside the records, and alone.
		for ( const parents of [
			[ 'core/query', 'corex/slide', carousel ],
			[ 'core/query', 'core/post-template', 'core/query', carousel ],
			[ 'core/query', 'core/query', carousel ],
			[ 'core/query' ],
			[],
		] ) {
			expect( isTrack( 'core/post-template', parents ) ).toBe( false );
		}
	} );

	test( 'the mark is a class beside those the block has, and other blocks are left alone', () => {
		mockStore.names = { q: 'core/query', c1: 'corex/carousel' };
		mockStore.parents = { t: [ 'q', 'c1' ] };
		const Drawn = ( { wrapperProps } ) =>
			createElement( 'i', { className: wrapperProps?.className } );
		const Filtered = mockFilters[ 'editor.BlockListBlock' ]( Drawn );
		const classOf = ( blockName, clientId ) => {
			act( () =>
				root.render(
					createElement( Filtered, {
						name: blockName,
						clientId,
						wrapperProps: { className: 'is-mine' },
					} )
				)
			);

			return container.querySelector( 'i' ).className;
		};

		expect( classOf( 'core/post-template', 't' ) ).toBe(
			'is-mine corex-carousel__track'
		);
		expect( classOf( 'core/post-template', 'other' ) ).toBe( 'is-mine' );
		expect( classOf( 'core/paragraph', 't' ) ).toBe( 'is-mine' );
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
