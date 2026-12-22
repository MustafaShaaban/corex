/**
 * Jest: the editor of the dialog blocks, the modal's and the drawer's (spec 136 slices 8a and 8b, User Story 6
 * criteria 5 and 7; FR-037, FR-039): the parts they share (`dialog-edit.js`, `dialog-content.js`) as each block
 * registers them; and the drawer's side.
 *
 * In place: the button and the open panel are drawn as on the page, the title, the button's label and the
 * blocks are edited where they stand, and the close button closes nothing. A block saved before it held
 * blocks (its text in `content`, no inner blocks) migrates when it is opened.
 */
import modalMetadata from '../modal/block.json';
import drawerMetadata from '../drawer/block.json';
import { DialogEdit } from './dialog-edit';
import { titleHelp } from './title-help';

const RichTextMock = () => null;
const SelectControlMock = () => null;
const InnerBlocksContent = () => null;
const DefaultBlockAppender = () => null;
const innerBlocksOptions = [];
let mockBlockCount = 0;

jest.mock( '../modal/style.scss', () => ( {} ), { virtual: true } );
jest.mock( '../drawer/style.scss', () => ( {} ), { virtual: true } );
jest.mock(
	'@wordpress/blocks',
	() => ( {
		registerBlockType: jest.fn(),
		createBlock: ( name, attributes = {}, innerBlocks = [] ) => ( {
			name,
			attributes,
			innerBlocks,
		} ),
		rawHandler: ( { HTML } ) => [ { name: 'raw', HTML } ],
	} ),
	{ virtual: true }
);
jest.mock(
	'@wordpress/block-editor',
	() => {
		const InnerBlocks = () => null;
		InnerBlocks.Content = InnerBlocksContent;
		InnerBlocks.DefaultBlockAppender = DefaultBlockAppender;

		return {
			useBlockProps: ( props ) => props || {},
			useInnerBlocksProps: ( props, options ) => {
				innerBlocksOptions.push( options );

				return { ...props, 'data-holds': 'blocks' };
			},
			InnerBlocks,
			RichText: RichTextMock,
			InspectorControls: ( { children } ) => children,
			store: 'core/block-editor',
		};
	},
	{ virtual: true }
);
jest.mock(
	'@wordpress/components',
	() => ( {
		PanelBody: ( { children } ) => children,
		SelectControl: SelectControlMock,
	} ),
	{ virtual: true }
);
jest.mock(
	'@wordpress/data',
	() => ( {
		useSelect: ( read ) =>
			read( () => ( { getBlockCount: () => mockBlockCount } ) ),
	} ),
	{ virtual: true }
);
jest.mock( '@wordpress/i18n', () => ( { __: ( s ) => s } ), {
	virtual: true,
} );

const { registerBlockType } = require( '@wordpress/blocks' );
require( '../modal/index.js' );
require( '../drawer/index.js' );

const registered = Object.fromEntries( registerBlockType.mock.calls );

function collect( node, test, out = [] ) {
	if ( Array.isArray( node ) ) {
		node.forEach( ( one ) => collect( one, test, out ) );
		return out;
	}
	if ( ! node || typeof node !== 'object' ) {
		return out;
	}
	if ( node.type === DialogEdit ) {
		return collect( DialogEdit( node.props ), test, out );
	}
	if ( test( node ) ) {
		out.push( node );
	}
	collect( node.props && node.props.children, test, out );
	return out;
}

const byClass = ( className ) => ( node ) =>
	( node.props?.className ?? '' ).split( ' ' ).includes( className );

const richText = ( tree, holder ) =>
	collect(
		collect( tree, byClass( holder ) ),
		( node ) => node.type === RichTextMock
	)[ 0 ];

/** Each block, and what it has beside what the two share: attributes, and a setting of them. */
const DIALOGS = [
	[ 'corex-modal', modalMetadata, {} ],
	[
		'corex-drawer',
		drawerMetadata,
		{
			attributes: { side: { type: 'string', default: 'end' } },
			set: { side: 'start' },
		},
	],
];

describe.each( DIALOGS )( '%s', ( prefix, metadata, own ) => {
	const config = registered[ metadata.name ];
	const draw = ( attributes = {}, setAttributes = jest.fn() ) =>
		config.edit( {
			attributes: {
				title: '',
				triggerLabel: '',
				content: '',
				...attributes,
			},
			setAttributes,
			clientId: 'd1',
		} );

	describe( 'FR-037: it holds blocks', () => {
		test( 'registers by its block.json, is edited in place and saves only its inner blocks', () => {
			expect( metadata.corex.editor ).toBe( 'in-place' );
			expect( config.save().type ).toBe( InnerBlocksContent );
		} );

		test( 'the body of the panel is the element that holds the blocks, any of them', () => {
			innerBlocksOptions.length = 0;
			const [ body ] = collect( draw(), byClass( `${ prefix }__body` ) );

			expect( body.props[ 'data-holds' ] ).toBe( 'blocks' );
			expect( innerBlocksOptions[ 0 ].allowedBlocks ).toBeUndefined();
			// A template would put a paragraph in an old one with a title alone, and leave its page to save.
			expect( innerBlocksOptions[ 0 ].template ).toBeUndefined();
		} );

		test( 'an empty body always shows where to write; one with blocks shows WordPress’s own appender', () => {
			innerBlocksOptions.length = 0;
			collect( draw(), byClass( prefix ) );
			mockBlockCount = 2;
			collect( draw(), byClass( prefix ) );
			mockBlockCount = 0;

			expect(
				innerBlocksOptions.map( ( options ) => options.renderAppender )
			).toEqual( [ DefaultBlockAppender, undefined ] );
		} );
	} );

	describe( 'US6 criterion 5: the button and the panel are drawn in place', () => {
		test( 'the panel is an open dialog, named as the page names it', () => {
			const panel = ( attributes ) =>
				collect(
					draw( attributes ),
					( node ) => node.type === 'dialog'
				)[ 0 ].props;

			expect( panel( { title: 'Terms' } ) ).toMatchObject( {
				open: true,
				'aria-label': 'Terms',
			} );
			expect( panel( { triggerLabel: 'Read' } )[ 'aria-label' ] ).toBe(
				'Read'
			);
			expect( panel( {} )[ 'aria-label' ] ).toBe( 'Open' );
		} );

		test.each( [
			[ 'title', `${ prefix }__header`, 'Terms' ],
			[ 'triggerLabel', `${ prefix }__trigger`, 'Read' ],
		] )(
			'the %s is typed where it stands, as plain text',
			( attribute, holder, text ) => {
				const setAttributes = jest.fn();
				const field = richText(
					draw( { [ attribute ]: `${ text } & <b>` }, setAttributes ),
					holder
				);

				// RichText holds HTML, the attribute holds the text: it is shown as it prints, never as markup.
				expect( field.props.value ).toBe( `${ text } &amp; &lt;b>` );
				expect( field.props.allowedFormats ).toEqual( [] );
				field.props.onChange( 'Q &amp; A<br>for <strong>you</strong>' );
				expect( setAttributes ).toHaveBeenCalledWith( {
					[ attribute ]: 'Q & A for you',
				} );
			}
		);

		test( 'the buttons are drawn, the keyboard passes them by, and the close button does nothing', () => {
			const buttons = collect(
				draw(),
				( node ) => node.type === 'button'
			);

			expect( buttons ).toHaveLength( 2 );
			buttons.forEach( ( { props } ) => {
				expect( props.type ).toBe( 'button' );
				expect( props.tabIndex ).toBe( -1 );
			} );
			expect( buttons[ 1 ].props.onClick ).toBeUndefined();
		} );

		test( 'a press anywhere on the opening button goes to the end of its label', () => {
			const [ { props } ] = collect(
				draw(),
				byClass( `${ prefix }__trigger` )
			);
			document.body.innerHTML =
				// The canvas around the block carries the attribute too.
				'<div contenteditable="false"><button><span contenteditable="true" tabindex="0">Read</span></button></div>';
			const button = document.querySelector( 'button' );
			const label = button.querySelector( 'span' );

			props.onClick( { target: button, currentTarget: button } );
			expect( document.activeElement ).toBe( label );
			expect( document.getSelection().focusOffset ).toBe( 1 );

			// A press on the words is the browser's: it knows which letter.
			label.blur();
			props.onClick( { target: label, currentTarget: button } );
			expect( document.activeElement ).not.toBe( label );
		} );

		test( 'with no title the sidebar says what a screen reader will announce; with one it says nothing (DECISIONS #316)', () => {
			const words = ( attributes ) =>
				collect(
					draw( attributes ),
					( node ) => node.type === 'p'
				).map( ( node ) => node.props.children );

			expect( words( { title: '', triggerLabel: 'Read' } ) ).toEqual( [
				titleHelp( { title: '', triggerLabel: 'Read' } ),
			] );
			expect( words( { title: 'Terms' } ) ).toEqual( [] );
		} );
	} );

	describe( 'FR-039: one saved in the old shape migrates when opened', () => {
		const [ legacy ] = config.deprecated;
		const migrated = ( content, more = {} ) =>
			legacy.migrate( {
				title: 'Terms',
				triggerLabel: 'Read',
				content,
				...more,
			} );

		test( 'is eligible with an old text and no inner blocks, and only then', () => {
			expect( legacy.isEligible( { content: 'Read this.' }, [] ) ).toBe(
				true
			);
			expect(
				legacy.isEligible( { content: 'Read this.' }, undefined )
			).toBe( true );
			expect(
				legacy.isEligible( { content: 'Read this.' }, [
					{ name: 'core/paragraph' },
				] )
			).toBe( false );
			// The page prints none of these, so there is nothing to bring over.
			[ '', '  \n ', undefined ].forEach( ( content ) =>
				expect( legacy.isEligible( { content }, [] ) ).toBe( false )
			);
		} );

		test( 'saved nothing, as the old block did, and says itself what the old block.json said', () => {
			expect( legacy.save() ).toBeNull();
			expect( legacy.attributes ).toEqual( {
				title: { type: 'string', default: '' },
				triggerLabel: { type: 'string', default: '' },
				content: { type: 'string', default: '' },
				...own.attributes,
			} );
			expect( legacy.supports ).toEqual( {
				html: false,
				anchor: true,
				spacing: { margin: [ 'top', 'bottom' ] },
			} );
		} );

		test( 'its text becomes a paragraph, and the title, the label and what else was set, a drawer’s side too, are kept', () => {
			expect(
				migrated(
					' Read <strong>this</strong> <a href="/x">page</a>. ',
					{
						anchor: 'terms',
						className: 'wide',
						...own.set,
					}
				)
			).toEqual( [
				{
					title: 'Terms',
					triggerLabel: 'Read',
					content: '',
					anchor: 'terms',
					className: 'wide',
					...own.set,
				},
				[
					{
						name: 'core/paragraph',
						attributes: {
							content:
								'Read <strong>this</strong> <a href="/x">page</a>.',
						},
						innerBlocks: [],
					},
				],
			] );
		} );

		test( 'brings nothing alive that the page left out', () => {
			expect(
				migrated(
					'Hi <b onclick="alert(1)">you</b><script>alert(1)</script>'
				)
			).toEqual( [
				expect.objectContaining( { content: '' } ),
				[
					{
						name: 'core/paragraph',
						attributes: { content: 'Hi <b>you</b>' },
						innerBlocks: [],
					},
				],
			] );
		} );

		test( 'a text of paragraphs or lists, which one paragraph cannot hold, becomes the blocks WordPress makes of it', () => {
			const html = 'Before you agree:<ul><li>Read</li></ul>';

			expect( migrated( html )[ 1 ] ).toEqual( [
				{ name: 'raw', HTML: html },
			] );
		} );
	} );
} );

describe( 'FR-037: the drawer’s side', () => {
	const config = registered[ drawerMetadata.name ];
	const draw = ( side, setAttributes = jest.fn() ) =>
		config.edit( {
			attributes: { title: 'Menu', triggerLabel: '', content: '', side },
			setAttributes,
			clientId: 'd1',
		} );

	test.each( [
		[ 'start', 'start' ],
		[ 'end', 'end' ],
		[ 'diagonal', 'end' ],
	] )(
		'saved as %s, its panel is drawn at the %s, as the page draws it',
		( side, drawn ) => {
			const [ panel ] = collect(
				draw( side ),
				( node ) => node.type === 'dialog'
			);

			expect( panel.props.className.split( ' ' ) ).toEqual( [
				'corex-drawer',
				`corex-drawer--${ drawn }`,
				'is-editing',
			] );
		}
	);

	test( 'is chosen in the sidebar', () => {
		const setAttributes = jest.fn();
		const [ setting ] = collect(
			draw( 'end', setAttributes ),
			( node ) => node.type === SelectControlMock
		);

		expect( setting.props.value ).toBe( 'end' );
		expect( setting.props.options ).toEqual( [
			{ label: 'End', value: 'end' },
			{ label: 'Start', value: 'start' },
		] );
		// Which side that is, in either direction of writing.
		expect( setting.props.help ).toMatch(
			/right of a page read left to right/
		);
		setting.props.onChange( 'start' );
		expect( setAttributes ).toHaveBeenCalledWith( { side: 'start' } );
	} );
} );
