/**
 * Dark, Light or System, for the person signed in (spec 133, FR-020). The page changes at once and
 * the choice is kept with their account; one that could not be kept is taken back, and said.
 */
import apiFetch from '@wordpress/api-fetch';
import { __ } from '@wordpress/i18n';

const PINNED = [ 'dark', 'light' ];

const all = ( selector ) => [ ...document.querySelectorAll( selector ) ];
const choices = () => all( '[data-corex-appearance-choice]' );

function chosen() {
	const pressed = choices().find(
		( choice ) => choice.getAttribute( 'aria-pressed' ) === 'true'
	);

	return pressed ? pressed.dataset.corexAppearanceChoice : 'system';
}

/**
 * Draws the page in an appearance, as the server does: a pinned one is named on the frame and on the
 * body, and System names nothing, so the stylesheet follows the device.
 *
 * @param {string} appearance `dark`, `light` or `system`.
 */
function show( appearance ) {
	const pinned = PINNED.includes( appearance );
	all( '.corex-admin' ).forEach( ( frame ) => {
		if ( pinned ) {
			frame.dataset.corexTheme = appearance;
		} else {
			delete frame.dataset.corexTheme;
		}
	} );
	PINNED.forEach( ( name ) =>
		document.body.classList.toggle(
			`corex-appearance-${ name }`,
			name === appearance
		)
	);
	choices().forEach( ( choice ) =>
		choice.setAttribute(
			'aria-pressed',
			String( choice.dataset.corexAppearanceChoice === appearance )
		)
	);
}

function say( words ) {
	if ( words ) {
		// The note is in the panel, which may be closed by the time the server answers.
		all( '[data-corex-appearance-open]' ).forEach( ( button ) =>
			setPanelOpen( button, true )
		);
	}
	all( '[data-corex-appearance-note]' ).forEach( ( note ) => {
		note.textContent = words;
		if ( words ) {
			// On a phone the note is at the end of a menu that scrolls.
			note.scrollIntoView( { block: 'nearest' } );
		}
	} );
}

function panelOf( button ) {
	return button
		.closest( '[data-corex-appearance]' )
		.querySelector( `#${ button.getAttribute( 'aria-controls' ) }` );
}

function setPanelOpen( button, open ) {
	panelOf( button ).hidden = ! open;
	button.setAttribute( 'aria-expanded', String( open ) );
}

/**
 * The button in the bar, which opens the choices under it and closes them again.
 *
 * @param {HTMLElement} button The button.
 */
function enablePanel( button ) {
	const control = button.closest( '[data-corex-appearance]' );
	const panel = panelOf( button );
	const setOpen = ( open ) => setPanelOpen( button, open );

	button.addEventListener( 'click', () => setOpen( panel.hidden ) );
	control.addEventListener( 'keydown', ( event ) => {
		if ( event.key === 'Escape' && ! panel.hidden ) {
			setOpen( false );
			button.focus();
		}
	} );
	document.addEventListener( 'click', ( event ) => {
		if ( ! control.contains( event.target ) ) {
			setOpen( false );
		}
	} );
	control.addEventListener( 'focusout', ( event ) => {
		if (
			event.relatedTarget &&
			! control.contains( event.relatedTarget )
		) {
			setOpen( false );
		}
	} );
}

export function enableAppearance() {
	let kept = chosen();
	// Two choices in quick succession are kept in the order they were made.
	let saving = Promise.resolve();
	let latest = 0;

	const choose = ( appearance ) => {
		const mine = ++latest;
		show( appearance );
		say( '' );
		saving = saving
			.then( () =>
				apiFetch( {
					path: '/corex/v1/me/appearance',
					method: 'POST',
					data: { appearance },
				} )
			)
			.then( () => {
				kept = appearance;
			} )
			.catch( () => {
				// A later choice is on the page already, and answers for itself.
				if ( mine === latest ) {
					show( kept );
					say(
						__( 'Your choice was not saved. Try again.', 'corex' )
					);
				}
			} );
	};

	choices().forEach( ( choice ) =>
		choice.addEventListener( 'click', () =>
			choose( choice.dataset.corexAppearanceChoice )
		)
	);
	all( '[data-corex-appearance-open]' ).forEach( enablePanel );
}
