/**
 * The "Messages for visitors" form (spec 124, FR-007).
 *
 * The server renders, checks and saves everything. This only says that something is not saved yet,
 * asks before the page is left with it, counts a message once its field is left, and offers Clear
 * while there is a date or time to clear. With this file absent or broken the form still saves, and
 * Clear, which would do nothing, stays hidden.
 *
 * Buildless and jQuery-free, like the other admin enhancements loaded beside the shell.
 */
( function () {
	'use strict';

	/**
	 * How long the server will find this text: whole characters, with a line break as one, after
	 * the space around it is gone. `String.length` would count an emoji as two.
	 *
	 * @param {string} text What is in the field.
	 * @return {number} Its length.
	 */
	function lengthOf( text ) {
		return Array.from(
			text.replace( /\r\n?/g, '\n' ).replace( /^[ \t\n]+|[ \t\n]+$/g, '' )
		).length;
	}

	/**
	 * Write how many characters a message has, in the page's own digits.
	 *
	 * @param {HTMLTextAreaElement} field The message.
	 */
	function count( field ) {
		const line = document.getElementById( field.id + '-help' );

		line.textContent = line
			.getAttribute( 'data-corex-count' )
			.replace( '{n}', String( lengthOf( field.value ) ) );
	}

	/**
	 * Offer Clear while there is something to clear, and keep focus off a button that went.
	 *
	 * @param {HTMLElement} group The date, the time and their Clear.
	 */
	function bindClear( group ) {
		const inputs = Array.from( group.querySelectorAll( 'input' ) );
		const clear = group.querySelector( '[data-corex-clear]' );
		const update = function () {
			clear.hidden = inputs.every( ( input ) => input.value === '' );
		};

		clear.addEventListener( 'click', function () {
			inputs.forEach( ( input ) => {
				input.value = '';
			} );
			inputs[ 0 ].focus();
			group.dispatchEvent(
				new window.Event( 'input', { bubbles: true } )
			);
		} );
		group.addEventListener( 'input', update );
		update();
	}

	const form = document.querySelector( '[data-corex-messages]' );
	if ( ! form ) {
		return;
	}

	const unsaved = form.querySelector( '[data-corex-unsaved]' );
	form.addEventListener( 'input', function () {
		const sentence = unsaved.getAttribute( 'data-corex-unsaved' );
		if ( unsaved.textContent !== sentence ) {
			unsaved.textContent = sentence;
		}
	} );

	// The line beside Save says whether something would be lost: the server writes it too, when it
	// refused a save. Applying a mode is another form, so it leaves these messages behind.
	let isSaving = false;
	form.addEventListener( 'submit', () => {
		isSaving = true;
	} );
	window.addEventListener( 'pageshow', () => {
		isSaving = false;
	} );
	window.addEventListener( 'beforeunload', function ( event ) {
		if ( isSaving || ! form.isConnected || unsaved.textContent === '' ) {
			return undefined;
		}
		event.preventDefault();
		event.returnValue = unsaved.textContent;

		return event.returnValue;
	} );

	form.querySelectorAll( 'textarea' ).forEach( ( field ) =>
		field.addEventListener( 'blur', () => count( field ) )
	);
	form.querySelectorAll( '[data-corex-when]' ).forEach( bindClear );

	const refusal = form.querySelector( '[role="alert"]' );
	if ( refusal ) {
		refusal.focus();
	}
} )();
