/**
 * Jest: what a dialog block's view script answers (spec 136 slice 8a; FR-037, FR-038): each block its own
 * trigger and close button, one inside another too; closing, whichever way, stops what plays and gives the
 * focus back. jsdom has no `showModal`, so the two calls are stand-ins that do what a browser's do here;
 * `tests/e2e/dialogs.spec.js` and `block-dialogs.spec.js` press the rendered blocks.
 */
import { wireDialogs } from './dialog';

const modal = ( id, body ) =>
	`<div class="corex-modal-wrap">
		<button class="corex-modal__trigger" id="${ id }-trigger">Open</button>
		<dialog class="corex-modal" id="${ id }">
			<div class="corex-modal__header"><button class="corex-modal__close" id="${ id }-close" data-corex-modal-close></button></div>
			<div class="corex-modal__body">${ body }</div>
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
	document.body.innerHTML = modal(
		'outer',
		`<video></video>${ modal( 'inner', '<audio></audio>' ) }`
	);
	wireDialogs( 'corex-modal' );
} );

afterEach( () => {
	delete window.HTMLDialogElement.prototype.showModal;
	delete window.HTMLDialogElement.prototype.close;
	jest.restoreAllMocks();
} );

describe( 'a dialog block on the page', () => {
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
		const body = outer.querySelector( '.corex-modal__body' );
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
