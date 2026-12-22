/**
 * Jest: Corex Hero inline editing (spec 035; spec 136 slice 9a). The words typed on the canvas, the picture's
 * three facts, the settings of the side panel and their warning, and the slot, which shows only where a site
 * names a block for it. What the canvas draws in each layout is `tests/hero-variants.test.js`'s.
 */
import { registerBlockType } from '@wordpress/blocks';
import metadata from './block.json';

const RichTextMock = () => null;
const URLInputButtonMock = () => null;
const ButtonMock = ( { children, onClick } ) => ( { onClick, children } );
const MediaUploadMock = () => null;
const SelectControlMock = () => null;
const NoticeMock = ( { children } ) => children;

// What the editor's stores answer: the block's children, the blocks a site allows, a Group's styles.
const mockStores = { count: 0, allowed: [], styles: [] };

jest.mock( './style.scss', () => ( {} ), { virtual: true } );
jest.mock(
	'@wordpress/blocks',
	() => ( { registerBlockType: jest.fn(), store: {} } ),
	{ virtual: true }
);
jest.mock(
	'@wordpress/data',
	() => ( {
		useSelect: ( read ) =>
			read( () => ( {
				getBlockCount: () => mockStores.count,
				getBlockType: ( name ) =>
					name === 'corex/hero'
						? { allowedBlocks: mockStores.allowed }
						: { title: `The ${ name }` },
				getBlockStyles: () => mockStores.styles,
			} ) ),
	} ),
	{ virtual: true }
);
jest.mock(
	'@wordpress/block-editor',
	() => ( {
		useBlockProps: ( props ) => props || {},
		useInnerBlocksProps: ( props ) => ( { ...props, children: 'BLOCKS' } ),
		InnerBlocks: {
			Content: () => null,
			ButtonBlockAppender: () => null,
		},
		RichText: RichTextMock,
		InspectorControls: ( { children } ) => children,
		MediaUpload: MediaUploadMock,
		MediaUploadCheck: ( { children } ) => children,
		URLInputButton: URLInputButtonMock,
		store: {},
	} ),
	{ virtual: true }
);
jest.mock(
	'@wordpress/components',
	() => ( {
		BaseControl: ( { children } ) => children,
		Flex: ( { children } ) => children,
		PanelBody: ( { children } ) => children,
		Button: ButtonMock,
		Notice: NoticeMock,
		RangeControl: () => null,
		SelectControl: SelectControlMock,
	} ),
	{ virtual: true }
);
jest.mock(
	'@wordpress/i18n',
	() => ( {
		__: ( s ) => s,
		_x: ( s ) => s,
		sprintf: ( s, ...values ) =>
			values.reduce( ( text, value ) => text.replace( '%s', value ), s ),
	} ),
	{ virtual: true }
);

import './index.js';

const [ name, config ] = registerBlockType.mock.calls[ 0 ];
const PICTURE = { id: 9, url: 'https://cdn/x.jpg', alt: 'X' };

/**
 * The elements the editor draws, and those of its own components.
 *
 * @param {Object}   attributes    Those set.
 * @param {Function} setAttributes Called with what a control sets.
 */
const draw = ( attributes = {}, setAttributes = jest.fn() ) =>
	config.edit( {
		attributes: { level: 2, image: {}, ...attributes },
		setAttributes,
		clientId: 'hero-1',
	} );

/**
 * Every element under a node that passes a test. The editor's own components are drawn; the packages' are not.
 *
 * @param {*}        node Elements.
 * @param {Function} test What to look for.
 * @param {Array}    out  Those found.
 */
function find( node, test, out = [] ) {
	if ( Array.isArray( node ) ) {
		node.forEach( ( child ) => find( child, test, out ) );
		return out;
	}
	if ( ! node || typeof node !== 'object' ) {
		return out;
	}
	if ( test( node ) ) {
		out.push( node );
	}
	if ( typeof node.type === 'function' && node.type.name === 'Slot' ) {
		return find( node.type( node.props ), test, out );
	}

	return find( node.props && node.props.children, test, out );
}

const ofType = ( type ) => ( node ) => node.type === type;
const ofClass = ( className ) => ( node ) =>
	String( node.props?.className ).split( ' ' ).includes( className );
const control = ( element, label ) =>
	find(
		element,
		( node ) =>
			node.type === SelectControlMock && node.props.label === label
	)[ 0 ];
const words = ( node ) =>
	find( node, ( child ) => typeof child.props?.children !== 'undefined' )
		.flatMap( ( child ) => [ child.props.children ].flat() )
		.filter( ( child ) => typeof child === 'string' )
		.join( ' ' );
<<<<<<< HEAD

beforeEach( () => {
	Object.assign( mockStores, { count: 0, allowed: [], styles: [] } );
} );

=======

beforeEach( () => {
	Object.assign( mockStores, { count: 0, allowed: [], styles: [] } );
} );

>>>>>>> origin/main
describe( 'hero block: inline editing', () => {
	test( 'registers, and saves what its slot holds', () => {
		expect( name ).toBe( metadata.name );
		expect( config.save().type.name ).toBe( 'Content' );
		expect( config.deprecated ).toBeUndefined();
	} );

	test( 'types the eyebrow, title, subtitle and button on the canvas', () => {
		const typed = find( draw(), ofType( RichTextMock ) );

		expect( typed.map( ( { props } ) => props.className ) ).toEqual( [
			'corex-hero__eyebrow',
			'corex-hero__title',
			'corex-hero__subtitle',
			'corex-hero__cta',
		] );
	} );

	test( 'FR-017: is a section, and its button is a link typed in place', () => {
		const element = draw();
		const [ button ] = find( element, ofClass( 'corex-hero__cta' ) );

		expect( element.type ).toBe( 'section' );
		expect( button.props.tagName ).toBe( 'a' );
	} );

	test( 'a media select stores { id, url, alt }', () => {
		const setAttributes = jest.fn();
		const [ media ] = find(
			draw( {}, setAttributes ),
			ofType( MediaUploadMock )
		);
		media.props.onSelect( PICTURE );

		expect( setAttributes ).toHaveBeenCalledWith( { image: PICTURE } );
	} );

	test( 'FR-017: every address field sits in an element marked editor-only, with no block class', () => {
		const holders = find(
			draw( { secondStyle: 'link' } ),
			( node ) => node.props?.[ 'data-corex-editor-only' ]
		);

		expect(
			holders.map( ( holder ) => [
				find( holder, ofType( URLInputButtonMock ) ).length,
				String( holder.props.className || '' ),
			] )
		).toEqual( [
			[ 1, '' ],
			[ 1, '' ],
		] );
	} );
} );

describe( 'the settings of slice 9a', () => {
	test.each( [
		[ 'Layout', 'layout', {}, [ 'centered', 'split' ] ],
		[ 'Text position', 'textAlign', {}, [ 'center', 'start' ] ],
		[
			'Scrim',
			'scrim',
			{ image: PICTURE },
			[ 'none', 'light', 'medium', 'strong' ],
		],
		[ 'Second action', 'secondStyle', {}, [ 'none', 'outline', 'link' ] ],
	] )(
		'FR-050, FR-051, FR-054: %s offers its choices and sets its attribute',
		( label, attribute, set, values ) => {
			const setAttributes = jest.fn();
			const { props } = control( draw( set, setAttributes ), label );
			props.onChange( values[ 1 ] );

			expect( props.options.map( ( { value } ) => value ) ).toEqual(
				values
			);
			expect( metadata.attributes[ attribute ] ).toEqual( {
				type: 'string',
				enum: values,
				default: values[ 0 ],
			} );
			expect( setAttributes ).toHaveBeenCalledWith( {
				[ attribute ]: values[ 1 ],
			} );
		}
	);

	test.each( [
		[ 'no picture', {}, false, false ],
		[ 'a picture and no scrim', { image: PICTURE }, true, true ],
		[
			'a picture under a scrim',
			{ image: PICTURE, scrim: 'light' },
			true,
			false,
		],
		[ 'Split', { image: PICTURE, layout: 'split' }, false, false ],
	] )(
		'FR-054: with %s, the scrim is offered (or not) and the warning shows (or not)',
		( _case, set, isOffered, isWarned ) => {
			const element = draw( set );

			expect( Boolean( control( element, 'Scrim' ) ) ).toBe( isOffered );
			expect(
				find( element, ofType( NoticeMock ) ).map(
					( { props } ) => props.children
				)
			).toEqual(
				isWarned
					? [
							'The text may not be readable over this picture. Add a scrim.',
						]
					: []
			);
		}
	);

	test( 'FR-050: the text of Split has no position to choose', () => {
		expect(
			control( draw( { layout: 'split' } ), 'Text position' )
		).toBeUndefined();
	} );

	test( 'FR-051: the second action is typed as plain text, and each address field says whose it is', () => {
		const setAttributes = jest.fn();
		const element = draw(
			{ secondStyle: 'link', secondText: 'A < B' },
			setAttributes
		);
		const [ second ] = find( element, ofClass( 'corex-hero__link' ) );
		second.props.onChange( 'See <strong>our</strong> work' );

		expect( second.props.value ).toBe( 'A &lt; B' );
		expect( setAttributes ).toHaveBeenCalledWith( {
			secondText: 'See our work',
		} );
		expect(
			find( element, ( node ) => node.props?.role === 'group' ).map(
				( { props } ) => props[ 'aria-label' ]
			)
		).toEqual( [ 'Button link', 'Second action link' ] );
	} );

	test.each( [
		[ [ { name: 'corex-band-dark' } ], true ],
		[ [ { name: 'corex-other' } ], false ],
		[ undefined, false ],
	] )(
		'FR-054: under a scrim it is the dark band where the theme has it (%j)',
		( styles, isBand ) => {
			mockStores.styles = styles;

			expect(
				draw( {
					image: PICTURE,
					scrim: 'light',
				} ).props.className.includes( 'is-style-corex-band-dark' )
			).toBe( isBand );
			expect( draw( { image: PICTURE } ).props.className ).toBe(
				'corex-hero'
			);
		}
	);
} );

<<<<<<< HEAD
describe( 'FR-055: a video', () => {
	const VIDEO = { videoMp4: 'https://cdn/x.mp4' };
	const classOf = ( set ) => draw( set ).props.className;

	test( 'the canvas draws its poster, with the room the page keeps for the button', () => {
		const element = draw( { ...VIDEO, image: PICTURE } );

		expect( element.props.className ).toBe(
			'corex-hero corex-hero--kit corex-hero--video'
		);
		expect( find( element, ofType( 'video' ) ) ).toEqual( [] );
		expect(
			find( element, ofType( 'img' ) ).map( ( { props } ) => props.src )
		).toEqual( [ PICTURE.url ] );
	} );

	test( 'with no poster the hero is as with no video, and in Split no room is kept', () => {
		expect( classOf( VIDEO ) ).toBe( 'corex-hero' );
		expect( classOf( { ...VIDEO, image: PICTURE, layout: 'split' } ) ).toBe(
			'corex-hero corex-hero--kit corex-hero--split'
		);
	} );
} );

=======
>>>>>>> origin/main
describe( 'FR-057: the slot', () => {
	const slot = ( element ) => find( element, ofClass( 'corex-hero__slot' ) );
	const hint = ( element ) =>
		find(
			element,
			( node ) =>
				node.props?.[ 'data-corex-editor-only' ] &&
				words( node ).includes( 'BLOCKS' )
		);

	test( 'no block is allowed by default, and nothing of it shows', () => {
		expect( metadata.allowedBlocks ).toEqual( [] );
		expect( slot( draw() ) ).toEqual( [] );
		expect( hint( draw() ) ).toEqual( [] );
	} );

	test( 'empty, where a site allows blocks: the title and text show, and it says which may go there', () => {
		mockStores.allowed = [ 'acme/scene', 'acme/quote' ];
		const element = draw();

		expect( find( element, ofType( RichTextMock ) ) ).toHaveLength( 4 );
		expect( slot( element ) ).toEqual( [] );
		expect( words( hint( element )[ 0 ] ) ).toContain(
			'You can put a block here in place of the headline and the text: The acme/scene, The acme/quote.'
		);
		expect( element.props.className ).toBe( 'corex-hero' );
	} );

	test( 'with a block in it: the block stands in place of the title and the text', () => {
		mockStores.count = 1;
		const element = draw();

		expect(
			find( element, ofType( RichTextMock ) ).map(
				( { props } ) => props.className
			)
		).toEqual( [
			'corex-hero__eyebrow',
			'wp-element-button corex-hero__cta',
		] );
		expect( slot( element ) ).toHaveLength( 1 );
		expect( element.props.className ).toBe( 'corex-hero corex-hero--kit' );
	} );
} );
