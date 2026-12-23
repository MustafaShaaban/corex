/**
 * Jest: the picture beside an accordion item's question, in the editor (spec 136 slice 10b, User Story 4 criterion 10;
 * FR-043): chosen, replaced, removed and described in the side panel, and what the panel says of one that was deleted
 * from the media library. Where the canvas draws it is `index.test.js`'s.
 */
import { PicturePanel, useLibraryPicture } from './picture';

const mockStore = { record: undefined, error: null, asked: [] };
const mockUndoStep = jest.fn();

jest.mock(
	'@wordpress/block-editor',
	() => ( {
		MediaUpload: 'media-upload',
		MediaUploadCheck: ( { children } ) => children,
		store: { name: 'core/block-editor' },
	} ),
	{ virtual: true }
);
jest.mock(
	'@wordpress/components',
	() => ( {
		Button: 'the-button',
		Flex: 'the-flex',
		Notice: 'the-notice',
		PanelBody: 'panel-body',
		TextareaControl: 'text-area',
	} ),
	{ virtual: true }
);
jest.mock( '@wordpress/core-data', () => ( { store: { name: 'core' } } ), {
	virtual: true,
} );
jest.mock(
	'@wordpress/data',
	() => ( {
		useSelect: ( read ) =>
			read( () => ( {
				getEntityRecord: ( ...asked ) => {
					mockStore.asked.push( asked );
					return mockStore.record;
				},
				getResolutionError: () => mockStore.error,
			} ) ),
		useDispatch: () => ( {
			__unstableMarkLastChangeAsPersistent: mockUndoStep,
		} ),
	} ),
	{ virtual: true }
);
jest.mock(
	'@wordpress/element',
	() => ( { useRef: ( current ) => ( { current } ) } ),
	{ virtual: true }
);
jest.mock( '@wordpress/i18n', () => ( { __: ( s ) => s } ), {
	virtual: true,
} );

const PICTURE = { id: 7, url: 'https://example.test/a.jpg' };

/**
 * Every element of one type under a node, a media window's own button among them.
 *
 * @param {Object|Array|undefined} node Elements.
 * @param {string}                 type The type.
 * @return {Array} Those found.
 */
function all( node, type ) {
	if ( Array.isArray( node ) ) {
		return node.flatMap( ( child ) => all( child, type ) );
	}
	if ( ! node?.props ) {
		return [];
	}

	return [
		...( node.type === type ? [ node ] : [] ),
		...all( node.props.render?.( { open: jest.fn() } ), type ),
		...all( node.props.children, type ),
	];
}

function draw( picture, { pictureAlt = 'A view', isGone = false } = {} ) {
	const setAttributes = jest.fn();
	const panel = PicturePanel( {
		attributes: { picture, pictureAlt },
		setAttributes,
		isGone,
	} );

	return {
		setAttributes,
		ref: panel.ref ?? panel.props.ref,
		buttons: all( panel, 'the-button' ),
		notices: all( panel, 'the-notice' ),
		descriptions: all( panel, 'text-area' ),
		library: all( panel, 'media-upload' )[ 0 ].props,
	};
}
const labels = ( { buttons } ) =>
	buttons.map( ( { props } ) => props.children );

describe( 'FR-043: the picture panel', () => {
	test( 'with no picture offers one of the library, and nothing to describe', () => {
		const panel = draw( {} );

		expect( labels( panel ) ).toEqual( [ 'Add a picture' ] );
		expect( panel.library.allowedTypes ).toEqual( [ 'image' ] );
		expect( panel.descriptions ).toEqual( [] );
	} );

	test( "sets a chosen picture in one change, as decoration: not with the library's own description", () => {
		const { library, setAttributes } = draw( {}, { pictureAlt: '' } );
		library.onSelect( {
			id: 7,
			url: PICTURE.url,
			alt: 'From the library',
			title: 'a',
		} );

		expect( setAttributes.mock.calls ).toEqual( [
			[ { picture: PICTURE, pictureAlt: '' } ],
		] );
	} );

	test( 'another picture does not keep the description of the last; the same one does', () => {
		const { library, setAttributes, ...panel } = draw( PICTURE );
		expect( labels( panel ) ).toEqual( [
			'Replace picture',
			'Remove picture',
		] );
		expect( library.value ).toBe( 7 );

		library.onSelect( { id: 8, url: 'https://example.test/b.jpg' } );
		library.onSelect( { id: 7, url: PICTURE.url, alt: 'X' } );
		expect( setAttributes.mock.calls ).toEqual( [
			[
				{
					picture: { id: 8, url: 'https://example.test/b.jpg' },
					pictureAlt: '',
				},
			],
			[ { picture: PICTURE, pictureAlt: 'A view' } ],
		] );
	} );

	test( 'choosing and removing are a step of undo each, which the editor would make one of', () => {
		mockUndoStep.mockClear();
		const { library, buttons, setAttributes } = draw( PICTURE );
		library.onSelect( { id: 8, url: 'https://example.test/b.jpg' } );
		expect( mockUndoStep ).toHaveBeenCalledTimes( 1 );
		( buttons[ 0 ].ref ?? buttons[ 0 ].props.ref ).current = {
			focus: () => {},
		};
		buttons[ 1 ].props.onClick();
		expect( mockUndoStep ).toHaveBeenCalledTimes( 2 );
		// It marks the last change, so it comes after it.
		expect( mockUndoStep.mock.invocationCallOrder[ 1 ] ).toBeGreaterThan(
			setAttributes.mock.invocationCallOrder[ 1 ]
		);
	} );

	test( 'removing it leaves nothing, and moves the focus to the button that adds one', () => {
		const { buttons, setAttributes } = draw( PICTURE );
		const [ choose, remove ] = buttons;
		const focus = jest.fn();
		( choose.ref ?? choose.props.ref ).current = { focus };
		remove.props.onClick();

		expect( setAttributes ).toHaveBeenCalledWith( {
			picture: {},
			pictureAlt: '',
		} );
		expect( focus ).toHaveBeenCalledTimes( 1 );
	} );

	test( 'a person who may not upload has no such button, and the focus moves to the title of the panel', () => {
		const { ref, buttons } = draw( PICTURE );
		const title = { focus: jest.fn() };
		ref.current = { querySelector: () => title };
		buttons[ 1 ].props.onClick();

		expect( title.focus ).toHaveBeenCalledTimes( 1 );
	} );

	test( 'has a field for its description, whose help says when to fill it', () => {
		const { descriptions, setAttributes } = draw( PICTURE );
		const [ { props } ] = descriptions;

		expect( props.value ).toBe( 'A view' );
		expect( props.help ).toMatch( /^Leave it empty for decoration/ );
		props.onChange( 'Our office' );
		// An attribute of its own, so undoing the words does not take the picture with them.
		expect( setAttributes ).toHaveBeenCalledWith( {
			pictureAlt: 'Our office',
		} );
	} );

	test( 'says when the picture was deleted, and still offers another or none', () => {
		expect( draw( PICTURE ).notices ).toEqual( [] );
		const panel = draw( PICTURE, { isGone: true } );

		expect( panel.notices[ 0 ].props.children ).toMatch(
			/no longer in the media library/
		);
		expect( panel.descriptions ).toEqual( [] );
		expect( labels( panel ) ).toEqual( [
			'Replace picture',
			'Remove picture',
		] );
	} );
} );

describe( 'FR-043: what the library says of a picture', () => {
	// Read as a plain function: the store it asks is the one above.
	const libraryPicture = useLibraryPicture;
	const ask = ( id, record, error = null, url = undefined ) => {
		Object.assign( mockStore, { record, error, asked: [] } );

		return libraryPicture( { id, url } );
	};
	const YEAR = 'https://example.test/wp-content/uploads/2026/12';

	test( 'its medium size, as the page prints it, where the library made one', () => {
		const sizes = { medium: { source_url: `${ YEAR }/a-300x150.jpg` } };
		const record = {
			source_url: `${ YEAR }/a.jpg`,
			media_details: { sizes },
		};
		expect( ask( 7, record, null, `${ YEAR }/a.jpg` ).url ).toBe(
			`${ YEAR }/a-300x150.jpg`
		);
	} );

	// The same table as in `AccordionPictureTest.php`: the page and the editor show the same picture.
	test.each( [
		[ 'edited since', `${ YEAR }/a-scaled-e1766500000000.jpg`, true ],
		[ 'on another host', 'https://cdn.test/f/2026/12/a.jpg?w=9', true ],
		[ 'another picture', `${ YEAR }/b.jpg`, false ],
		[
			'one of the same name from another month',
			`${ YEAR }/a.jpg`.replace( '/12/', '/11/' ),
			false,
		],
	] )( 'a number that is now %s', ( _what, now, isTheSame ) => {
		const chosen = `${ YEAR }/a-300x150.jpg`;
		expect( ask( 7, { source_url: now }, null, chosen ).url ).toBe(
			isTheSame ? now : chosen
		);
	} );

	test( 'its address as the library has it now', () => {
		expect(
			ask( 7, { source_url: 'https://example.test/a-edited.jpg' } )
		).toEqual( {
			url: 'https://example.test/a-edited.jpg',
			isGone: false,
		} );
		expect( mockStore.asked ).toEqual( [
			[ 'postType', 'attachment', 7, { context: 'view' } ],
		] );
	} );

	test( 'nothing while it loads, and it is asked nothing for an item with no picture', () => {
		expect( ask( 7, undefined ) ).toEqual( {
			url: undefined,
			isGone: false,
		} );
		expect( ask( undefined ).isGone ).toBe( false );
		expect( mockStore.asked ).toEqual( [] );
	} );

	test.each( [
		[ 'the answer as it came', { status: 404 }, true ],
		[ 'the answer read', { data: { status: 404 } }, true ],
		[ 'a person who may not read it', { status: 403 }, false ],
		[ 'no connection', { code: 'offline_error' }, false ],
	] )(
		'that it is gone only when there is no such picture: %s',
		( _case, error, isGone ) => {
			expect( ask( 7, undefined, error ).isGone ).toBe( isGone );
		}
	);
} );
