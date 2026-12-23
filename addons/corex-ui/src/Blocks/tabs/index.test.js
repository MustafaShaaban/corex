/**
 * Jest: the tabs' editor (spec 136 slices 6a, 6b and 11b, User Story 5; FR-033, FR-035,
 * FR-039, FR-046, FR-047).
 *
 * Tabs hold tab blocks, and only them, and save their inner blocks. Tabs saved in the old shape
 * (their labels and text in `tabs`, no inner blocks) are shown as they are, with WordPress's Notice
 * saying what converting changes and a "Convert" button. They are never converted by themselves:
 * there is no deprecation, and drawing them changes nothing, so loaded and saved untouched they stay
 * in the old shape. The button turns each old tab into a tab block holding a paragraph with the old
 * text, and empties `tabs`.
 */
import metadata from './block.json';

const RichTextMock = () => null;
const InnerBlocksContent = () => null;
const NoticeMock = () => null;
const ButtonMock = () => null;
const ToggleMock = () => null;
const RangeMock = () => null;
const SelectMock = () => null;
const innerBlocksOptions = [];
const mockBlockCounts = {};
const mockReplaceInnerBlocks = jest.fn();
// Runs the batch at once; `mockBatching` says whether a call is inside it (one batch is one Undo step).
let mockBatching = false;
const mockBatch = jest.fn( ( run ) => {
	mockBatching = true;
	run();
	mockBatching = false;
} );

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
		Button: ButtonMock,
		Notice: NoticeMock,
		ToggleControl: ToggleMock,
		RangeControl: RangeMock,
		SelectControl: SelectMock,
	} ),
	{ virtual: true }
);
jest.mock(
	'@wordpress/data',
	() => ( {
		useSelect: ( mapSelect ) =>
			mapSelect( () => ( {
				getBlockCount: ( clientId ) => mockBlockCounts[ clientId ] ?? 0,
			} ) ),
		useDispatch: () => ( {
			replaceInnerBlocks: mockReplaceInnerBlocks,
		} ),
		useRegistry: () => ( { batch: mockBatch } ),
	} ),
	{ virtual: true }
);
jest.mock( '@wordpress/i18n', () => ( { __: ( s ) => s } ), {
	virtual: true,
} );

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
const byClass = ( className ) => ( node ) =>
	node.props?.className === className;

const [ name, config ] = registerBlockType.mock.calls[ 0 ];

/**
 * Draws the editor as WordPress does: `edit` picks the shape, and the shape's component draws.
 *
 * @param {Object} attributes    The block's attributes.
 * @param {number} innerBlocks   How many inner blocks it holds.
 * @param {Object} setAttributes The block's setter.
 * @return {Object} What the shape's component draws.
 */
function draw( attributes = {}, innerBlocks = 0, setAttributes = jest.fn() ) {
	mockBlockCounts.t1 = innerBlocks;
	const props = {
		attributes: { tabs: [], ...attributes },
		setAttributes,
		clientId: 't1',
	};
	const shape = config.edit( props );

	return shape.type( shape.props );
}

const OLD = {
	tabs: [
		{
			label: 'Overview',
			content: 'Intro with <strong>bold</strong> text.',
		},
		{ label: 'Pricing', content: '' },
		{ label: '', content: 'A tab with no label keeps its text.' },
		{ label: 'الأسعار', content: 'نص' },
	],
};

describe( 'FR-033: tabs hold tab blocks', () => {
	test( 'register by their block.json, in place, and save only their inner blocks', () => {
		expect( name ).toBe( metadata.name );
		expect( metadata.corex.editor ).toBe( 'in-place' );
		expect( config.save().type ).toBe( InnerBlocksContent );
	} );

	test( 'draw their root as the element that holds the tabs, and allow only tabs', () => {
		innerBlocksOptions.length = 0;
		const [ element ] = collect( draw( {}, 2 ), byClass( 'corex-tabs' ) );

		expect( element.type ).toBe( 'div' );
		expect( element.props.className ).toBe( 'corex-tabs' );
		expect( element.props[ 'data-holds' ] ).toBe( 'blocks' );
		expect( innerBlocksOptions[ 0 ] ).toMatchObject( {
			allowedBlocks: [ 'corex/tab' ],
			template: [ [ 'corex/tab' ], [ 'corex/tab' ] ],
			defaultBlock: { name: 'corex/tab' },
		} );
		expect( metadata.allowedBlocks ).toEqual( [ 'corex/tab' ] );
	} );

	test( 'FR-034: load one view script, only where the block is', () => {
		expect( metadata.viewScript ).toBe( 'file:./view.js' );
	} );

	test( 'keep the supports they had', () => {
		expect( metadata.supports ).toEqual( {
			html: false,
			anchor: true,
			align: [ 'wide', 'full' ],
			spacing: {
				margin: [ 'top', 'bottom' ],
				padding: [ 'vertical', 'horizontal' ],
			},
			color: { background: true, text: true },
		} );
	} );
} );

describe( 'FR-035: "Advance by itself"', () => {
	const controls = ( attributes, setAttributes ) => {
		const element = draw( attributes, 2, setAttributes );

		return {
			toggle: collect( element, byType( ToggleMock ) )[ 0 ],
			seconds: collect( element, byType( RangeMock ) )[ 0 ],
		};
	};

	test( 'is off by default, with 5 seconds ready for when it is on', () => {
		expect( metadata.attributes.advance ).toEqual( {
			type: 'boolean',
			default: false,
		} );
		expect( metadata.attributes.seconds ).toEqual( {
			type: 'number',
			default: 5,
		} );
		const { toggle, seconds } = controls( { advance: false, seconds: 5 } );
		expect( toggle.props.label ).toBe( 'Advance by itself' );
		expect( toggle.props.checked ).toBe( false );
		expect( seconds ).toBeUndefined();
	} );

	test( 'turned on, it shows the seconds, from 4 to 60', () => {
		const setAttributes = jest.fn();
		controls( { advance: false }, setAttributes ).toggle.props.onChange(
			true
		);
		expect( setAttributes ).toHaveBeenLastCalledWith( { advance: true } );

		const { seconds } = controls( { advance: true, seconds: 8 } );
		expect( seconds.props ).toMatchObject( { value: 8, min: 4, max: 60 } );
	} );

	test.each( [
		[ 'as chosen', 12, 12 ],
		[ 'never under 4', 1, 4 ],
		[ 'never over 60', 300, 60 ],
		[ '5 when the field is emptied', undefined, 5 ],
	] )( 'the seconds are %s', ( _name, typed, kept ) => {
		const setAttributes = jest.fn();
		controls(
			{ advance: true, seconds: 8 },
			setAttributes
		).seconds.props.onChange( typed );

		expect( setAttributes ).toHaveBeenLastCalledWith( { seconds: kept } );
	} );

	test( 'tabs in the old shape have no such setting', () => {
		expect(
			collect( draw( { ...OLD, advance: true } ), byType( ToggleMock ) )
		).toEqual( [] );
	} );
} );

describe( 'FR-046: "On a phone"', () => {
	const phone = ( attributes, setAttributes ) =>
		collect(
			draw( attributes, 2, setAttributes ),
			byType( SelectMock )
		)[ 0 ];

	test( 'is the accordion by default, or tabs, and says what a phone is', () => {
		expect( metadata.attributes.phone ).toEqual( {
			type: 'string',
			enum: [ 'accordion', 'tabs' ],
			default: 'accordion',
		} );
		const { props } = phone( { phone: 'accordion' } );
		expect( props.label ).toBe( 'On a phone' );
		expect( props.value ).toBe( 'accordion' );
		expect( props.options ).toEqual( [
			{ value: 'accordion', label: 'Accordion' },
			{ value: 'tabs', label: 'Tabs' },
		] );
		expect( props.help ).toContain(
			'the width the theme sets for tabs, or for its menu when it sets none'
		);
		expect( props.help ).toContain( '782' );
	} );

	test( 'the choice is saved with the block', () => {
		const setAttributes = jest.fn();
		phone( { phone: 'accordion' }, setAttributes ).props.onChange( 'tabs' );

		expect( setAttributes ).toHaveBeenLastCalledWith( { phone: 'tabs' } );
	} );

	test( 'FR-047: tabs in the old shape do not offer it until they are converted', () => {
		expect(
			collect( draw( { ...OLD, phone: 'tabs' } ), byType( SelectMock ) )
		).toEqual( [] );
	} );
} );

describe( 'FR-039: tabs saved in the old shape', () => {
	test( 'are shown as they are, each label and text typed in place, with no inner blocks set up', () => {
		innerBlocksOptions.length = 0;
		const element = draw( OLD );
		const fields = collect( element, byType( RichTextMock ) );

		expect( element.props.className ).toBe( 'corex-tabs is-editing' );
		expect( fields.map( ( field ) => field.props.value ) ).toEqual( [
			'Overview',
			'Intro with <strong>bold</strong> text.',
			'Pricing',
			'',
			'',
			'A tab with no label keeps its text.',
			'الأسعار',
			'نص',
		] );
		// No inner blocks area, so WordPress inserts no template tab into them.
		expect( innerBlocksOptions ).toEqual( [] );
	} );

	test( "carry WordPress's Notice, saying what converting changes, with a Convert button", () => {
		const [ notice ] = collect( draw( OLD ), byType( NoticeMock ) );

		expect( notice.props.status ).toBe( 'warning' );
		expect( notice.props.isDismissible ).toBe( false );
		expect( notice.props.children ).toContain( 'saved before' );
		expect( notice.props.children ).toContain( 'paragraph' );
		expect( notice.props.actions ).toHaveLength( 1 );
		expect( notice.props.actions[ 0 ] ).toMatchObject( {
			label: 'Convert',
			variant: 'primary',
		} );
	} );

	test( 'loaded and saved untouched, stay in the old shape: no deprecation, and drawing them changes nothing', () => {
		const setAttributes = jest.fn();
		mockReplaceInnerBlocks.mockClear();
		draw( OLD, 0, setAttributes );

		expect( config.deprecated ).toBeUndefined();
		expect( setAttributes ).not.toHaveBeenCalled();
		expect( mockReplaceInnerBlocks ).not.toHaveBeenCalled();
		// What is saved is the inner blocks alone, and the block comment keeps `tabs` as it was.
		expect( config.save().type ).toBe( InnerBlocksContent );
		expect( metadata.attributes.tabs ).toEqual( {
			type: 'array',
			default: [],
		} );
	} );

	test( 'Convert turns each old tab into a tab block holding a paragraph with its text, and empties tabs', () => {
		const inBatch = [];
		const setAttributes = jest.fn( () => inBatch.push( mockBatching ) );
		mockReplaceInnerBlocks.mockClear();
		mockReplaceInnerBlocks.mockImplementation( () =>
			inBatch.push( mockBatching )
		);
		const [ notice ] = collect(
			draw( OLD, 0, setAttributes ),
			byType( NoticeMock )
		);

		notice.props.actions[ 0 ].onClick();

		expect( mockReplaceInnerBlocks ).toHaveBeenCalledWith( 't1', [
			{
				name: 'corex/tab',
				// FR-047: none is set to open when the page loads, so the first opens, as before.
				attributes: { label: 'Overview', fragment: 'overview' },
				innerBlocks: [
					{
						name: 'core/paragraph',
						attributes: {
							content: 'Intro with <strong>bold</strong> text.',
						},
						innerBlocks: [],
					},
				],
			},
			// A tab with no text keeps its label and holds nothing yet.
			{
				name: 'corex/tab',
				attributes: { label: 'Pricing', fragment: 'pricing' },
				innerBlocks: [],
			},
			// A tab with no label keeps its text; the page skips it until it has a label.
			{
				name: 'corex/tab',
				attributes: { label: '', fragment: '' },
				innerBlocks: [
					{
						name: 'core/paragraph',
						attributes: {
							content: 'A tab with no label keeps its text.',
						},
						innerBlocks: [],
					},
				],
			},
			{
				name: 'corex/tab',
				attributes: { label: 'الأسعار', fragment: 'الأسعار' },
				innerBlocks: [
					{
						name: 'core/paragraph',
						attributes: { content: 'نص' },
						innerBlocks: [],
					},
				],
			},
		] );
		expect( setAttributes ).toHaveBeenCalledWith( { tabs: [] } );
		// The inner blocks first, so the new editor finds them and sets up no template tab.
		expect(
			mockReplaceInnerBlocks.mock.invocationCallOrder[ 0 ]
		).toBeLessThan( setAttributes.mock.invocationCallOrder[ 0 ] );
		// Both in one batch, so one Undo takes the whole conversion back.
		expect( inBatch ).toEqual( [ true, true ] );
		mockReplaceInnerBlocks.mockReset();
	} );

	test( 'tabs that hold blocks are drawn in the new shape, even with old tabs left in the attribute', () => {
		const element = draw( OLD, 2 );

		expect( collect( element, byClass( 'corex-tabs' ) ) ).toHaveLength( 1 );
		expect( collect( element, byType( NoticeMock ) ) ).toEqual( [] );
	} );

	test( 'old labels and text are still edited in place, and a tab added or removed in the old shape', () => {
		const setAttributes = jest.fn();
		const element = draw( OLD, 0, setAttributes );
		const [ label ] = collect( element, byType( RichTextMock ) );
		const buttons = collect( element, byType( ButtonMock ) );

		label.props.onChange( 'At a glance' );
		expect( setAttributes ).toHaveBeenLastCalledWith( {
			tabs: [
				{ ...OLD.tabs[ 0 ], label: 'At a glance' },
				...OLD.tabs.slice( 1 ),
			],
		} );
		buttons
			.find( ( button ) => button.props.children === 'Remove tab' )
			.props.onClick();
		expect( setAttributes ).toHaveBeenLastCalledWith( {
			tabs: OLD.tabs.slice( 1 ),
		} );
		buttons
			.find( ( button ) => button.props.children === 'Add tab' )
			.props.onClick();
		expect( setAttributes ).toHaveBeenLastCalledWith( {
			tabs: [ ...OLD.tabs, { label: '', content: '' } ],
		} );
	} );
} );
