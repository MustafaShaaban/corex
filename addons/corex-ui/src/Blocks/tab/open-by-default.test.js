/**
 * Jest: "Open when the page loads" of a tab (spec 136 slice 11a, User Story 5 criterion 10; FR-045).
 *
 * One tab of a block opens with the page, so turning the setting on for a tab turns it off for the
 * block's other tabs, as one change of the editor's store, which is one undo step. Tabs in another block,
 * around this one or inside a panel, are left alone. The store here is a small tree of blocks that notes
 * each change; the real store, and Undo, are read in the editor by `tests/e2e/tabs.spec.js`.
 */
import metadata from './block.json';

const ToggleControlMock = () => null;

/** Each block's parent, and whether it is a tab set to open. */
let mockBlocks;
let mockChanges;

jest.mock( '@wordpress/blocks', () => ( { registerBlockType: jest.fn() } ), {
	virtual: true,
} );
jest.mock(
	'@wordpress/block-editor',
	() => {
		const InnerBlocks = () => null;
		InnerBlocks.Content = () => null;

		return {
			useBlockProps: ( props ) => props || {},
			useInnerBlocksProps: ( props ) => props,
			InnerBlocks,
			RichText: () => null,
			InspectorControls: ( { children } ) => children,
			store: { name: 'core/block-editor' },
		};
	},
	{ virtual: true }
);
jest.mock(
	'@wordpress/components',
	() => ( {
		PanelBody: ( { children } ) => children,
		TextControl: () => null,
		ToggleControl: ToggleControlMock,
	} ),
	{ virtual: true }
);
jest.mock(
	'@wordpress/data',
	() => ( {
		useSelect: () => ( {
			getBlockRootClientId: ( id ) => mockBlocks[ id ].parent,
			getBlockOrder: ( parent ) =>
				Object.keys( mockBlocks ).filter(
					( id ) => mockBlocks[ id ].parent === parent
				),
			getBlockAttributes: ( id ) => mockBlocks[ id ].attributes,
		} ),
		useDispatch: () => ( {
			updateBlockAttributes: ( ids, attributes, options ) => {
				mockChanges.push( [ ids, options ] );
				ids.forEach( ( id ) =>
					Object.assign(
						mockBlocks[ id ].attributes,
						attributes[ id ]
					)
				);
			},
		} ),
	} ),
	{ virtual: true }
);
jest.mock(
	'@wordpress/element',
	() => ( {
		useRef: ( value ) => ( { current: value } ),
		useEffect: () => undefined,
	} ),
	{ virtual: true }
);
jest.mock(
	'@wordpress/i18n',
	() => ( { __: ( text ) => text, sprintf: ( text ) => text } ),
	{ virtual: true }
);

const { registerBlockType } = require( '@wordpress/blocks' );
require( './index.js' );

const [ , config ] = registerBlockType.mock.calls[ 0 ];

function find( node, type ) {
	if ( Array.isArray( node ) ) {
		return node.map( ( one ) => find( one, type ) ).find( Boolean );
	}
	if ( ! node || typeof node !== 'object' ) {
		return undefined;
	}

	return node.type === type ? node : find( node.props?.children, type );
}

/**
 * @param {string} clientId A tab.
 * @return {Object} Its toggle's props, with the tab's own `setAttributes`.
 */
function toggle( clientId ) {
	const setAttributes = jest.fn();
	const { props } = find(
		config.edit( {
			attributes: {
				label: 'A tab',
				fragment: 'a-tab',
				...mockBlocks[ clientId ].attributes,
			},
			setAttributes,
			isSelected: true,
			clientId,
		} ),
		ToggleControlMock
	);

	return { ...props, setAttributes };
}

const setToOpen = () =>
	Object.keys( mockBlocks ).filter(
		( id ) => mockBlocks[ id ].attributes.openByDefault
	);

beforeEach( () => {
	mockChanges = [];
	const tab = ( parent, openByDefault = false ) => ( {
		parent,
		attributes: { openByDefault },
	} );
	mockBlocks = {
		first: tab( 'tabs' ),
		second: tab( 'tabs' ),
		third: tab( 'tabs' ),
		// Tabs in a panel of the first, and a tabs block of its own.
		inside: tab( 'nested', true ),
		insideToo: tab( 'nested' ),
		elsewhere: tab( 'other', true ),
	};
} );

describe( 'FR-045: "Open when the page loads"', () => {
	test( "is off by default, in the words of the accordion item's setting, and says it is seen on the page", () => {
		expect( metadata.attributes.openByDefault ).toEqual( {
			type: 'boolean',
			default: false,
		} );
		const { label, help, checked } = toggle( 'first' );

		expect( label ).toBe( 'Open when the page loads' );
		expect( checked ).toBe( false );
		expect( help ).toContain( 'You see it on the page, not here.' );
		mockBlocks.first.attributes.openByDefault = true;
		expect( toggle( 'first' ).checked ).toBe( true );
	} );

	test( 'turned on for one tab, it is off for the others of the block, in one change; tabs elsewhere are left alone', () => {
		toggle( 'first' ).onChange( true );
		expect( setToOpen() ).toEqual( [ 'first', 'inside', 'elsewhere' ] );

		toggle( 'third' ).onChange( true );
		expect( setToOpen() ).toEqual( [ 'third', 'inside', 'elsewhere' ] );
		expect( mockChanges ).toEqual( [
			[ [ 'first' ], { uniqueByBlock: true } ],
			[ [ 'third', 'first' ], { uniqueByBlock: true } ],
		] );
	} );

	// `setAttributes` changes every tab selected with this one.
	test( 'turned on with several tabs selected, it is on for one', () => {
		const { onChange, setAttributes } = toggle( 'first' );
		onChange( true );

		expect( setAttributes ).not.toHaveBeenCalled();
	} );

	test( 'turned on for a tab inside a panel, it leaves the tabs around it alone', () => {
		mockBlocks.second.attributes.openByDefault = true;
		toggle( 'insideToo' ).onChange( true );

		expect( setToOpen() ).toEqual( [ 'second', 'insideToo', 'elsewhere' ] );
	} );

	test( 'turned off, it changes this tab alone: none is set, and the first opens', () => {
		mockBlocks.second.attributes.openByDefault = true;
		const { onChange, setAttributes } = toggle( 'second' );
		onChange( false );

		expect( setAttributes ).toHaveBeenCalledWith( {
			openByDefault: false,
		} );
		expect( mockChanges ).toEqual( [] );
	} );

	test( 'a copy of a set tab is set too, as it was copied; turning it on for one settles it', () => {
		mockBlocks.first.attributes.openByDefault = true;
		mockBlocks.copy = {
			parent: 'tabs',
			attributes: { openByDefault: true },
		};
		mockBlocks.third.attributes.openByDefault = true;

		expect( toggle( 'copy' ).checked ).toBe( true );
		toggle( 'second' ).onChange( true );
		expect( setToOpen() ).toEqual( [ 'second', 'inside', 'elsewhere' ] );
		expect( mockChanges ).toHaveLength( 1 );
	} );
} );
