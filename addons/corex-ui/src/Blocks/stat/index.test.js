/**
 * Jest test for the Corex Stat block's INLINE editing (spec 029). Asserts the block
 * registers, saves nothing (dynamic), and that edit() renders a RichText region per text
 * field bound to the matching attribute — i.e. it is edited on the canvas, not the sidebar.
 *
 * The @wordpress/* packages are webpack externals (not in node_modules), so they are mocked
 * virtually; RichText is a sentinel we find in the element tree.
 */
import { registerBlockType } from '@wordpress/blocks';
import metadata from './block.json';

const RichTextMock = () => null;
const ToggleControlMock = () => null;

jest.mock( './style.scss', () => ( {} ), { virtual: true } );
jest.mock( '@wordpress/blocks', () => ( { registerBlockType: jest.fn() } ), {
	virtual: true,
} );
jest.mock(
	'@wordpress/block-editor',
	() => ( {
		useBlockProps: ( props ) => props || {},
		RichText: RichTextMock,
		InspectorControls: ( { children } ) => children,
	} ),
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
jest.mock( '@wordpress/i18n', () => ( { __: ( s ) => s } ), { virtual: true } );

import './index.js';

function collect( node, type, out = [] ) {
	if ( ! node || typeof node !== 'object' ) {
		return out;
	}
	if ( node.type === type ) {
		out.push( node );
	}
	const children = node.props && node.props.children;
	const list = Array.isArray( children ) ? children : [ children ];
	list.forEach( ( c ) => collect( c, type, out ) );
	return out;
}

describe( 'stat block — inline editing', () => {
	const [ name, config ] = registerBlockType.mock.calls[ 0 ];

	test( 'registers and saves nothing (dynamic)', () => {
		expect( name ).toBe( metadata.name );
		expect( config.save() ).toBeNull();
	} );

	test( 'edit() renders a RichText per text field, bound to its attribute', () => {
		const setAttributes = jest.fn();
		const element = config.edit( {
			attributes: { value: '98%', label: 'Uptime', description: '' },
			setAttributes,
		} );
		const richTexts = collect( element, RichTextMock );

		expect( richTexts.length ).toBe( 3 ); // value, label, description
		expect( richTexts[ 0 ].props.value ).toBe( '98%' );

		// typing into a field updates its attribute
		richTexts[ 0 ].props.onChange( '99%' );
		expect( setAttributes ).toHaveBeenCalledWith( { value: '99%' } );
	} );
} );

describe( 'stat block: "Count up" (spec 149, FR-040, FR-041)', () => {
	const [ , config ] = registerBlockType.mock.calls[ 0 ];
	const edit = ( attributes, setAttributes = jest.fn() ) =>
		config.edit( {
			attributes: {
				value: '120+',
				label: '',
				description: '',
				...attributes,
			},
			setAttributes,
		} );

	test( 'is a setting, off by default', () => {
		expect( metadata.attributes.countUp ).toEqual( {
			type: 'boolean',
			default: false,
		} );
		const setAttributes = jest.fn();
		const [ toggle ] = collect(
			edit( { countUp: false }, setAttributes ),
			ToggleControlMock
		);

		expect( toggle.props.label ).toBe( 'Count up' );
		expect( toggle.props.checked ).toBe( false );
		toggle.props.onChange( true );
		expect( setAttributes ).toHaveBeenCalledWith( { countUp: true } );
	} );

	test( 'the canvas marks the value as the page does, and shows it as typed', () => {
		const value = ( attributes ) =>
			collect( edit( attributes ), RichTextMock )[ 0 ].props;

		expect( value( { countUp: true } ) ).toMatchObject( {
			value: '120+',
			'data-corex-count-up': '',
		} );
		expect(
			value( { countUp: false } )[ 'data-corex-count-up' ]
		).toBeUndefined();
	} );

	test( 'FR-041a: "Also when the page opens" is a setting, off by default', () => {
		expect( metadata.attributes.countUpAlways ).toEqual( {
			type: 'boolean',
			default: false,
		} );
		const setAttributes = jest.fn();
		const [ , toggle ] = collect(
			edit( { countUp: true, countUpAlways: false }, setAttributes ),
			ToggleControlMock
		);

		expect( toggle.props.label ).toBe( 'Also when the page opens' );
		expect( toggle.props.checked ).toBe( false );
		toggle.props.onChange( true );
		expect( setAttributes ).toHaveBeenCalledWith( { countUpAlways: true } );
	} );

	test.each( [
		[ { countUp: false }, 1, undefined ],
		[ { countUp: false, countUpAlways: true }, 1, undefined ],
		[ { countUp: true }, 2, '' ],
		[ { countUp: true, countUpAlways: true }, 2, 'always' ],
	] )(
		'FR-041a: with %j the panel has %i settings, and the canvas marks the value as the page does',
		( attributes, count, mark ) => {
			const element = edit( attributes );
			const [ value ] = collect( element, RichTextMock );

			expect( collect( element, ToggleControlMock ) ).toHaveLength(
				count
			);
			expect( value.props[ 'data-corex-count-up' ] ).toBe( mark );
		}
	);
} );
