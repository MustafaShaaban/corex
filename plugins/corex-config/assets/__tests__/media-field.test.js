/**
 * The media field on its own, as an option page loads it (spec 133, SC-006): the Settings page's script
 * is not there, and what Discard needs of it is given to that script.
 */

const LOGO = 'https://site.test/logo.png';

function field( value = '' ) {
	const held = value !== '';
	document.body.innerHTML =
		`<div class="corex-media"><img class="corex-media-preview" src="${ value }" alt="" ${
			held ? '' : 'hidden'
		} />` +
		`<span class="corex-media__icon" ${ held ? 'hidden' : '' }></span>` +
		'<button type="button" class="corex-media-select" data-target="logo">Select image</button>' +
		`<button type="button" class="corex-media-remove" data-target="logo" ${
			held ? '' : 'hidden'
		}>Remove</button>` +
		`<input id="logo" class="corex-media__url" value="${ value }" /></div>`;
	require( '../media-field.js' );

	return {
		input: document.querySelector( '#logo' ),
		preview: () => document.querySelector( '.corex-media-preview' ),
		press: ( part ) =>
			document.querySelector( '.corex-media-' + part ).click(),
	};
}

// The script listens on the document, so it is loaded once: each test draws its field again.
beforeAll( () => {
	document.body.innerHTML = '';
	require( '../media-field.js' );
} );

afterEach( () => {
	delete window.wp;
} );

it( 'SC-006 opens the media library and writes the chosen address, announced as an edit', () => {
	const chosen = {};
	const frame = {
		on: ( event, answer ) => {
			chosen[ event ] = answer;
		},
		open: jest.fn(),
		state: () => ( {
			get: () => ( {
				first: () => ( { toJSON: () => ( { url: LOGO } ) } ),
			} ),
		} ),
	};
	window.wp = { media: jest.fn( () => frame ) };
	const { input, preview, press } = field();
	const edits = jest.fn();
	input.addEventListener( 'change', edits );

	press( 'select' );
	expect( frame.open ).toHaveBeenCalledTimes( 1 );
	chosen.select();

	expect( input.value ).toBe( LOGO );
	expect( edits ).toHaveBeenCalledTimes( 1 );
	expect( preview().hidden ).toBe( false );
	expect( preview().src ).toBe( LOGO );
} );

it( 'SC-006 removes the image and shows the empty frame', () => {
	const { input, preview, press } = field( LOGO );

	press( 'remove' );

	expect( input.value ).toBe( '' );
	expect( preview().hidden ).toBe( true );
	expect( document.querySelector( '.corex-media__icon' ).hidden ).toBe(
		false
	);
} );

it( 'SC-006 gives the Settings page the way to put a preview back', () => {
	jest.resetModules();
	const { input, preview, press } = field( LOGO );
	press( 'remove' );

	window.Corex.mediaField.restorePreview( input );

	expect( preview().hidden ).toBe( false );
	expect( preview().src ).toBe( LOGO );
} );
