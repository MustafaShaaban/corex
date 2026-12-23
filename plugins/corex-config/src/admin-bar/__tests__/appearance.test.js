/**
 * How the admin looks to the person signed in, chosen in the top bar (spec 133, FR-020).
 */
import apiFetch from '@wordpress/api-fetch';
import { enableAppearance } from '../appearance.js';

jest.mock(
	'@wordpress/api-fetch',
	() => ( { __esModule: true, default: jest.fn() } ),
	{ virtual: true }
);

const settled = () => new Promise( ( done ) => setTimeout( done ) );
const group = ( pressed ) =>
	[ 'dark', 'light', 'system' ]
		.map(
			( name ) =>
				`<button data-corex-appearance-choice="${ name }" aria-pressed="${
					name === pressed
				}">${ name }</button>`
		)
		.join( '' ) + '<p data-corex-appearance-note></p>';

/** The frame as the server prints it for a person whose admin is dark. */
function printDark() {
	document.body.className = 'corex-admin-screen corex-appearance-dark';
	document.body.innerHTML = `
		<div class="corex-admin" data-corex-theme="dark">
			<div data-corex-appearance id="rail">${ group( 'dark' ) }</div>
			<div data-corex-appearance id="bar">
				<button data-corex-appearance-open aria-expanded="false" aria-controls="panel">Appearance</button>
				<div id="panel" hidden>${ group( 'dark' ) }</div>
			</div>
			<a href="#page" id="page">Page</a>
		</div>`;
	enableAppearance();
}

const frame = () => document.querySelector( '.corex-admin' );
const press = ( name, where = '#bar' ) =>
	document
		.querySelector(
			`${ where } [data-corex-appearance-choice="${ name }"]`
		)
		.click();
const pressed = () =>
	[ ...document.querySelectorAll( '[aria-pressed="true"]' ) ].map(
		( choice ) => choice.textContent
	);

beforeEach( () => {
	// jsdom lays nothing out, so it has no scrolling.
	window.Element.prototype.scrollIntoView = jest.fn();
	apiFetch.mockReset().mockResolvedValue( {} );
	printDark();
} );

test( 'a choice changes the page and both places that show it, and is kept', async () => {
	press( 'light' );

	expect( frame().dataset.corexTheme ).toBe( 'light' );
	expect( document.body.className ).toBe(
		'corex-admin-screen corex-appearance-light'
	);
	expect( pressed() ).toEqual( [ 'light', 'light' ] );
	await settled();
	expect( apiFetch.mock.calls[ 0 ][ 0 ].data ).toEqual( {
		appearance: 'light',
	} );
} );

test( 'System names no theme, so the page follows the device', () => {
	press( 'system', '#rail' );

	expect( frame().hasAttribute( 'data-corex-theme' ) ).toBe( false );
	expect( document.body.className ).toBe( 'corex-admin-screen' );
} );

test( 'a choice that could not be kept is taken back, and said', async () => {
	apiFetch.mockRejectedValue( new Error( 'offline' ) );

	press( 'light' );
	await settled();

	expect( frame().dataset.corexTheme ).toBe( 'dark' );
	expect( pressed() ).toEqual( [ 'dark', 'dark' ] );
	expect(
		document.querySelector( '#bar [data-corex-appearance-note]' )
			.textContent
	).toContain( 'not saved' );
} );

test( 'the panel opens from its button and closes with Escape, which gives the focus back', () => {
	const button = document.querySelector( '[data-corex-appearance-open]' );
	const panel = document.getElementById( 'panel' );

	button.click();
	expect( [ panel.hidden, button.getAttribute( 'aria-expanded' ) ] ).toEqual(
		[ false, 'true' ]
	);

	panel.querySelector( 'button' ).focus();
	panel.querySelector( 'button' ).dispatchEvent(
		new window.KeyboardEvent( 'keydown', {
			key: 'Escape',
			bubbles: true,
		} )
	);
	expect( panel.hidden ).toBe( true );
	expect( document.activeElement ).toBe( button );
} );

test( 'the panel closes when the page beside it is pressed', () => {
	document.querySelector( '[data-corex-appearance-open]' ).click();
	document.getElementById( 'page' ).click();

	expect( document.getElementById( 'panel' ).hidden ).toBe( true );
} );

test( 'a failed choice says nothing, and takes nothing back, once a later one was made', async () => {
	apiFetch
		.mockRejectedValueOnce( new Error( 'offline' ) )
		.mockResolvedValue( {} );

	press( 'light' );
	press( 'dark' );
	press( 'light' );
	await settled();

	expect( frame().dataset.corexTheme ).toBe( 'light' );
	expect( pressed() ).toEqual( [ 'light', 'light' ] );
	expect( document.body.textContent ).not.toContain( 'not saved' );
} );

test( 'the note is seen when the panel was closed before the answer came', async () => {
	apiFetch.mockRejectedValue( new Error( 'offline' ) );
	const open = document.querySelector( '[data-corex-appearance-open]' );

	open.click();
	press( 'light' );
	document.body.click();
	await settled();

	expect( open.getAttribute( 'aria-expanded' ) ).toBe( 'true' );
	expect(
		document
			.querySelector( '#bar [data-corex-appearance-note]' )
			.closest( '[hidden]' )
	).toBeNull();
} );
