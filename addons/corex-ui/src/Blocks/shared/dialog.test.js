/**
 * Jest: what a dialog block's view script answers (spec 136 slices 8a and 8b; FR-037, FR-038), for the modal,
 * the drawer and one inside the other: each block its own trigger and close button; closing, whichever way, stops what plays and gives the
 * focus back. jsdom has no `showModal`, so the two calls are stand-ins that do what a browser's do here;
 * `tests/e2e/dialogs.spec.js` and `block-dialogs.spec.js` press the rendered blocks.
 */
import { wireDialogs } from './dialog';

const block = ( name, id, body ) =>
	`<div class="${ name }-wrap">
		<button class="${ name }__trigger" id="${ id }-trigger">Open</button>
		<dialog class="${ name }" id="${ id }">
			<div class="${ name }__header"><button class="${ name }__close" id="${ id }-close" data-${ name }-close></button></div>
			<div class="${ name }__body">${ body }</div>
		</dialog>
	</div>`;

const at = ( id ) => document.getElementById( id );
const closed = () => new Promise( ( done ) => setTimeout( done ) );

let pause;

beforeEach( () => {
	pause = jest
		.spyOn( window.HTMLMediaElement.prototype, 'pause' )
		.mockImplementation( () => {} );
	const dialogs = window.HTMLDialogElement.prototype;
	dialogs.showModal = function () {
		this.setAttribute( 'open', '' );
	};
	// A browser closes at once and says so in a task of its own.
	dialogs.close = function () {
		if ( this.hasAttribute( 'open' ) ) {
			this.removeAttribute( 'open' );
			setTimeout( () =>
				this.dispatchEvent( new window.Event( 'close' ) )
			);
		}
	};
} );

afterEach( async () => {
	// A closing the test did not wait for is told here, not in the next test.
	await closed();
	delete window.HTMLDialogElement.prototype.showModal;
	delete window.HTMLDialogElement.prototype.close;
	jest.restoreAllMocks();
} );

describe.each( [
	[ 'corex-modal', 'corex-modal' ],
	[ 'corex-drawer', 'corex-drawer' ],
	[ 'corex-drawer', 'corex-modal' ],
	[ 'corex-modal', 'corex-drawer' ],
] )( 'a %s that holds a %s, on the page', ( outerName, innerName ) => {
	beforeEach( () => {
		document.body.innerHTML = block(
			outerName,
			'outer',
			`<video></video>${ block( innerName, 'inner', '<audio></audio>' ) }`
		);
		// Each block's own view script.
		new Set( [ outerName, innerName ] ).forEach( wireDialogs );
	} );

	it( 'opens and closes its own dialog, not the one inside it', async () => {
		at( 'outer-trigger' ).click();
		expect( at( 'outer' ).open ).toBe( true );
		expect( at( 'inner' ).open ).toBe( false );

		at( 'inner-trigger' ).click();
		at( 'inner-close' ).click();
		await closed();
		expect( at( 'inner' ).open ).toBe( false );
		expect( at( 'outer' ).open ).toBe( true );
		expect( document.activeElement ).toBe( at( 'inner-trigger' ) );
		// The one inside paused what it holds, and only that.
		expect( pause.mock.contexts ).toEqual( [
			document.querySelector( 'audio' ),
		] );

		at( 'outer-close' ).click();
		await closed();
		expect( document.activeElement ).toBe( at( 'outer-trigger' ) );
	} );

	it( 'FR-038: closed by something else, it stops what plays in it and in one inside it', async () => {
		at( 'outer-trigger' ).click();

		// A form with method="dialog", Escape, or a site's own script: the browser closes it.
		at( 'outer' ).close();
		await closed();

		expect( pause.mock.contexts ).toEqual( [
			document.querySelector( 'video' ),
			document.querySelector( 'audio' ),
		] );
		expect( document.activeElement ).toBe( at( 'outer-trigger' ) );
	} );

	it( 'FR-038: opened by something else than its trigger, it has its players back and its body in reach', async () => {
		const outer = at( 'outer' );
		const body = outer.querySelector( `.${ outerName }__body` );
		body.insertAdjacentHTML(
			'beforeend',
			'<iframe src="https://www.youtube.com/embed/x"></iframe>'
		);
		outer.showModal();
		outer.close();
		await closed();
		expect( outer.querySelector( 'iframe' ) ).toBeNull();

		// Laid out now, and taller than it was.
		Object.defineProperty( body, 'scrollHeight', { value: 9 } );
		outer.showModal();
		await closed();

		expect( outer.querySelector( 'iframe' ) ).not.toBeNull();
		expect( body.getAttribute( 'tabindex' ) ).toBe( '0' );
	} );

	it( 'closed with one still open inside it, closes that one too, so the page is not held inert by it', async () => {
		at( 'outer-trigger' ).click();
		at( 'inner-trigger' ).click();

		at( 'outer' ).close();
		await closed();

		expect( at( 'inner' ).open ).toBe( false );
	} );

	it( 'still opens, closes and stops what plays where the browser knows no modal dialog', async () => {
		delete window.HTMLDialogElement.prototype.showModal;
		delete window.HTMLDialogElement.prototype.close;

		at( 'outer-trigger' ).click();
		expect( at( 'outer' ).hasAttribute( 'open' ) ).toBe( true );
		at( 'outer-close' ).click();

		expect( at( 'outer' ).hasAttribute( 'open' ) ).toBe( false );
		expect( pause ).toHaveBeenCalled();
	} );
} );
