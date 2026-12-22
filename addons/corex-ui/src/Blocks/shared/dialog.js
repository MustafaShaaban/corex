/**
 * A dialog block on the page: `corex/modal`, and every dialog block whose markup `DialogMarkup` draws
 * (spec 136, FR-037, FR-038). The native `<dialog>` gives the focus trap, `::backdrop` and Escape for free;
 * this opens it from its trigger, closes it on its close button and on a press on the backdrop, and keeps
 * what it holds in reach of the keyboard while that is more than fits.
 *
 * However it opens (its trigger, a site's own script), what was stopped in it is put back. However it closes
 * (its button, the backdrop, Escape, a form with `method="dialog"`, a site's own script), what plays in it
 * stops and the focus goes back to its trigger. What a dialog holds can hold another: each answers its own
 * buttons only.
 *
 * With scripting off this does not run and nothing answers the buttons: the style sheet then shows the
 * dialog in the page and hides both (`_dialog-panel.scss`).
 */
import { onBackdropPress } from './backdrop-press';
import { keepInReachOfTheKeyboard } from './keyboard-scroll';
import { startPlayers, stopPlayers } from './players';

/** A dialog of these blocks that is open. */
const OPEN = ':is(.corex-modal, .corex-drawer)[open]';

/**
 * @param {HTMLDialogElement} dialog The dialog.
 */
function open( dialog ) {
	if ( typeof dialog.showModal === 'function' ) {
		dialog.showModal();
	} else {
		dialog.setAttribute( 'open', '' ); // Very old browsers: shown in the page.
	}
}

/**
 * @param {HTMLDialogElement} dialog The dialog.
 */
function close( dialog ) {
	if ( typeof dialog.close === 'function' ) {
		dialog.close();
	} else {
		dialog.removeAttribute( 'open' );
		dialog.dispatchEvent( new window.Event( 'close' ) );
	}
}

/**
 * @param {Element} wrap One block.
 * @param {string}  name The class every class of it starts with.
 */
function wire( wrap, name ) {
	const trigger = wrap.querySelector( `:scope > .${ name }__trigger` );
	const dialog = wrap.querySelector( `:scope > dialog.${ name }` );
	const body = dialog?.querySelector( `:scope > .${ name }__body` );
	if ( ! trigger || ! body ) {
		return;
	}

	const readBody = keepInReachOfTheKeyboard( dialog, body );

	trigger.addEventListener( 'click', () => open( dialog ) );
	// Whatever opened it: the trigger, or a site's own script.
	new window.MutationObserver( () => {
		if ( dialog.hasAttribute( 'open' ) ) {
			startPlayers( dialog );
			readBody();
		}
	} ).observe( dialog, { attributeFilter: [ 'open' ] } );
	onBackdropPress( dialog, () => close( dialog ) );
	dialog
		.querySelector( `:scope > .${ name }__header > [data-${ name }-close]` )
		?.addEventListener( 'click', () => close( dialog ) );

	dialog.addEventListener( 'close', () => {
		stopPlayers( dialog );
		// One left open inside a closed one is not drawn and would keep the whole page from answering.
		dialog.querySelectorAll( OPEN ).forEach( close );
		trigger.focus();
	} );
}

/**
 * Wire every block of one kind on the page, those inside another block too.
 *
 * @param {string} name The class every class of the block starts with (`corex-modal`).
 */
export function wireDialogs( name ) {
	const init = () =>
		document
			.querySelectorAll( `.${ name }-wrap` )
			.forEach( ( wrap ) => wire( wrap, name ) );

	if ( document.readyState !== 'loading' ) {
		init();
	} else {
		document.addEventListener( 'DOMContentLoaded', init );
	}
}
