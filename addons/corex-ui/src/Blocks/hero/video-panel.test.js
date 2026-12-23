/**
 * Jest: the hero's video in the side panel (spec 136 slice 9b, FR-055): a file of each format, chosen, replaced and
 * removed; and the two things it says: that a video needs a poster, and that a file is no video it can use.
 */
import { VideoPanel } from './video-panel';

const mockState = { values: [], at: 0 };

jest.mock(
	'@wordpress/block-editor',
	() => ( {
		MediaUpload: 'media-upload',
		MediaUploadCheck: ( { children } ) => children,
	} ),
	{ virtual: true }
);
jest.mock(
	'@wordpress/components',
	() => ( {
		BaseControl: 'base-control',
		Button: 'the-button',
		Flex: 'the-flex',
		Notice: 'the-notice',
		PanelBody: 'panel-body',
	} ),
	{ virtual: true }
);
jest.mock(
	'@wordpress/element',
	() => ( {
		// Each call keeps its own value from one drawing to the next, as React does.
		useState: ( initial ) => {
			const at = mockState.at++;
			if ( ! ( at in mockState.values ) ) {
				mockState.values[ at ] = initial;
			}
			return [
				mockState.values[ at ],
				( value ) => {
					mockState.values[ at ] = value;
				},
			];
		},
		useRef: ( current ) => ( { current } ),
	} ),
	{ virtual: true }
);
jest.mock(
	'@wordpress/i18n',
	() => ( {
		__: ( s ) => s,
		sprintf: ( s, value ) => s.replace( '%s', value ),
	} ),
	{ virtual: true }
);

const POSTER = 'The video is not shown yet: it needs a poster. Add a picture.';
const REFUSED = 'The video must be a WebM or an MP4 file.';
const WEBM = 'https://example.test/loops/sea.webm?x=1';

/**
 * Every element of one type under a node.
 *
 * @param {*}      node Elements.
 * @param {string} type The type.
 * @return {Array} Those found, a media window's own button among them.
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

const draw = ( attributes = {}, more = {} ) => {
	mockState.at = 0;

	return VideoPanel( {
		attributes: { videoWebm: '', videoMp4: '', ...attributes },
		setAttributes: jest.fn(),
		hasPoster: true,
		...more,
	} );
};
const names = ( panel ) =>
	all( panel, 'base-control' ).map(
		( { props } ) => props.help?.props?.children
	);
const notices = ( panel ) =>
	all( panel, 'the-notice' ).map( ( { props } ) => props.children );
const buttons = ( panel ) =>
	all( panel, 'the-button' ).map( ( { props } ) => props.children );

beforeEach( () => {
	mockState.values = [];
} );

test( 'FR-055: a file of each format can be added, and one that is set is named, replaced and removed', () => {
	const setAttributes = jest.fn();
	expect( buttons( draw() ) ).toEqual( [
		'Add WebM video',
		'Add MP4 video',
	] );

	const panel = draw( { videoWebm: WEBM }, { setAttributes } );
	expect( buttons( panel ) ).toEqual( [
		'Replace WebM video',
		'Remove WebM video',
		'Add MP4 video',
	] );
	expect( names( panel ) ).toEqual( [ 'sea.webm', undefined ] );

	// The button that removes it goes with it, so the focus moves to the one that adds another.
	const [ choose, remove ] = all( panel, 'the-button' );
	const focus = jest.fn();
	( choose.ref ?? choose.props.ref )( { focus } );
	remove.props.onClick();
	expect( focus ).toHaveBeenCalledTimes( 1 );
	expect( setAttributes ).toHaveBeenCalledWith( { videoWebm: '' } );
} );

test( 'FR-055: the library offers one format, and a file goes where its own format does', () => {
	const setAttributes = jest.fn();
	const [ webm, mp4 ] = all( draw( {}, { setAttributes } ), 'media-upload' );
	expect( [ webm.props.allowedTypes, mp4.props.allowedTypes ] ).toEqual( [
		[ 'video/webm' ],
		[ 'video/mp4' ],
	] );

	webm.props.onSelect( { url: 'https://a.test/a.mp4', mime: 'video/mp4' } );
	expect( setAttributes ).toHaveBeenCalledWith( {
		videoMp4: 'https://a.test/a.mp4',
	} );
} );

test( 'a file that is neither is not taken, and the panel says so until one is', () => {
	const setAttributes = jest.fn();
	const choose = ( media ) =>
		all(
			draw( {}, { setAttributes } ),
			'media-upload'
		)[ 0 ].props.onSelect( media );

	choose( { url: 'https://a.test/a.mov', mime: 'video/quicktime' } );
	expect( setAttributes ).not.toHaveBeenCalled();
	expect( notices( draw() ) ).toEqual( [ REFUSED ] );

	choose( { url: WEBM, mime: 'video/webm' } );
	expect( notices( draw() ) ).toEqual( [] );
} );

test.each( [
	[ 'a video and no picture', { videoWebm: WEBM }, false, [ POSTER ] ],
	[ 'a video and its poster', { videoWebm: WEBM }, true, [] ],
	[ 'no video and no picture', {}, false, [] ],
] )(
	'US7 edge case: with %s, it says a poster is needed (or not)',
	( _case, attributes, hasPoster, said ) => {
		expect( notices( draw( attributes, { hasPoster } ) ) ).toEqual( said );
	}
);

test.each( [
	[ 'https://a.test/%D8%A8%D8%AD%D8%B1%20one.webm', 'بحر one.webm' ],
	[ 'https://a.test/50%25.webm?x=1', '50%.webm' ],
	// Not an encoding: it is shown as it is.
	[ 'https://a.test/100%.webm', '100%.webm' ],
] )( 'the name of %s is shown as a person wrote it', ( url, name ) => {
	expect( names( draw( { videoWebm: url } ) )[ 0 ] ).toBe( name );
} );

test( 'the panel opens for a hero that has a video, and does not close when its video is removed', () => {
	const isOpen = ( attributes ) => draw( attributes ).props.initialOpen;
	expect( isOpen( { videoWebm: WEBM } ) ).toBe( true );
	expect( isOpen( {} ) ).toBe( true );

	mockState.values = [];
	expect( isOpen( {} ) ).toBe( false );
} );
