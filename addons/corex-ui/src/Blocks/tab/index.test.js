/**
 * Jest: the tab's editor (spec 136 slice 6a, User Story 5; FR-033).
 *
 * A tab exists only inside tabs. Its label is typed in place, in its title, and its panel holds any
 * blocks. Its fragment follows the label while the tab is new and is kept once the tab has been
 * left; the inspector shows it and lets it be written. A tab with no label is drawn so it can be
 * filled. It declares no anchor: its fragment is the `id` of its panel (FR-004). "Open when the page
 * loads" (slice 11a) has its own test: `open-by-default.test.js`.
 */
import metadata from './block.json';

const RichTextMock = () => null;
const TextControlMock = () => null;
const InnerBlocksContent = () => null;
const innerBlocksOptions = [];
const effects = [];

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
			store: {},
		};
	},
	{ virtual: true }
);
jest.mock(
	'@wordpress/components',
	() => ( {
		PanelBody: ( { children } ) => children,
		TextControl: TextControlMock,
		ToggleControl: () => null,
	} ),
	{ virtual: true }
);
jest.mock(
	'@wordpress/data',
	() => ( { useSelect: () => ( {} ), useDispatch: () => ( {} ) } ),
	{ virtual: true }
);
jest.mock(
	'@wordpress/element',
	() => ( {
		useRef: ( value ) => ( { current: value } ),
		useEffect: ( effect ) => effects.push( effect ),
	} ),
	{ virtual: true }
);
jest.mock(
	'@wordpress/i18n',
	() => ( {
		__: ( s ) => s,
		sprintf: ( format, ...values ) =>
			values.reduce(
				( text, value ) => text.replace( /%s/, String( value ) ),
				format
			),
	} ),
	{ virtual: true }
);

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

function draw( attributes = {}, isSelected = false ) {
	const setAttributes = jest.fn();
	effects.length = 0;
	const element = config.edit( {
		attributes: { label: '', fragment: '', ...attributes },
		setAttributes,
		isSelected,
	} );

	return { element, setAttributes };
}

describe( 'FR-033: a tab', () => {
	test( 'exists only inside tabs and saves only its inner blocks', () => {
		expect( name ).toBe( metadata.name );
		expect( metadata.parent ).toEqual( [ 'corex/tabs' ] );
		expect( metadata.corex.editor ).toBe( 'in-place' );
		expect( config.save().type ).toBe( InnerBlocksContent );
	} );

	test( 'FR-004: declares no anchor, since its fragment is its id, and a margin', () => {
		expect( metadata.supports.anchor ).toBeUndefined();
		expect( metadata.supports.spacing.margin ).toEqual( [
			'top',
			'bottom',
		] );
		expect( metadata.attributes ).toEqual( {
			label: { type: 'string', default: '' },
			fragment: { type: 'string', default: '' },
			openByDefault: { type: 'boolean', default: false },
		} );
	} );

	test( 'draws its title, then its panel, as the page does', () => {
		innerBlocksOptions.length = 0;
		const { element } = draw( { label: 'Overview' } );
		const [ section ] = collect(
			element,
			( node ) => node.props?.className === 'corex-tabs__section'
		);
		const [ title ] = collect( section, byType( RichTextMock ) );
		const [ panel ] = collect(
			section,
			( node ) => node.props?.[ 'data-holds' ] === 'blocks'
		);

		expect( section.type ).toBe( 'div' );
		expect( title.props ).toMatchObject( {
			tagName: 'div',
			className: 'corex-tabs__title',
			value: 'Overview',
			placeholder: 'Tab label',
		} );
		expect( panel.type ).toBe( 'div' );
		expect( panel.props.className ).toBe( 'corex-tabs__panel' );
		// Any blocks, starting with a paragraph.
		expect( innerBlocksOptions[ 0 ].allowedBlocks ).toBeUndefined();
		expect( innerBlocksOptions[ 0 ].template ).toEqual( [
			[ 'core/paragraph' ],
		] );
	} );

	test( 'a tab with no label is drawn, its title asking for one', () => {
		const [ title ] = collect( draw().element, byType( RichTextMock ) );

		expect( title.props.value ).toBe( '' );
		expect( title.props.placeholder ).toBe( 'Tab label' );
	} );

	test( 'a new tab: typing its label makes its fragment', () => {
		const { element, setAttributes } = draw( {}, true );
		const [ title ] = collect( element, byType( RichTextMock ) );

		title.props.onChange( 'نظرة عامة' );
		expect( setAttributes ).toHaveBeenCalledWith( {
			label: 'نظرة عامة',
			fragment: 'نظرة-عامة',
		} );
	} );

	test( 'once a new tab with a label is left, its fragment is kept', () => {
		// The tab is drawn not selected: the editor has moved on, to its panel or another block.
		const { element, setAttributes } = draw( { label: 'Pricing' }, false );
		effects.forEach( ( effect ) => effect() );
		const [ title ] = collect( element, byType( RichTextMock ) );

		title.props.onChange( 'Plans and prices' );
		expect( setAttributes ).toHaveBeenCalledWith( {
			label: 'Plans and prices',
		} );
	} );

	test( 'a new tab with no label yet still follows it when it is left and typed later', () => {
		const { element, setAttributes } = draw( {}, false );
		effects.forEach( ( effect ) => effect() );
		const [ title ] = collect( element, byType( RichTextMock ) );

		title.props.onChange( 'FAQ' );
		expect( setAttributes ).toHaveBeenCalledWith( {
			label: 'FAQ',
			fragment: 'faq',
		} );
	} );

	test( 'a tab opened with a fragment keeps it when its label changes', () => {
		const { element, setAttributes } = draw(
			{ label: 'Overview', fragment: 'overview' },
			true
		);
		const [ title ] = collect( element, byType( RichTextMock ) );

		title.props.onChange( 'At a glance' );
		expect( setAttributes ).toHaveBeenCalledWith( {
			label: 'At a glance',
		} );
	} );

	test( 'the inspector shows the fragment, made from the label until one is written, and keeps what is written in the same form', () => {
		const { element, setAttributes } = draw( { label: 'Our Plans' } );
		const [ field ] = collect( element, byType( TextControlMock ) );

		expect( field.props.label ).toBe( 'Tab address' );
		expect( field.props.value ).toBe( '' );
		expect( field.props.placeholder ).toBe( 'our-plans' );
		field.props.onChange( 'Start Here' );
		expect( setAttributes ).toHaveBeenLastCalledWith( {
			fragment: 'Start Here',
		} );
		field.props.onBlur( { target: { value: 'Start Here' } } );
		expect( setAttributes ).toHaveBeenLastCalledWith( {
			fragment: 'start-here',
		} );
	} );
} );
