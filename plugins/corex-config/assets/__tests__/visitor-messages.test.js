/**
 * The "Messages for visitors" form, as the person who fills it in meets it (spec 124, FR-007).
 *
 * `visitor-messages.js` is a build-free IIFE, so it is loaded by evaluating the file against a real
 * DOM, as `operations-mode.test.js` does. The markup is the shape `VisitorMessagesCard` renders.
 */
const fs = require( 'fs' );
const path = require( 'path' );

const SCRIPT = path.join( __dirname, '..', 'visitor-messages.js' );
const UNSAVED = 'You have unsaved changes. The preview shows what is saved.';

/**
 * The form as the server renders it, with the script bound.
 *
 * @param {string} [date]    The saved date, or none.
 * @param {string} [refusal] The refusal's markup, or none.
 * @param {string} [said]    What the server already says beside Save, after a refusal.
 */
function open( date = '', refusal = '', said = '' ) {
	document.body.innerHTML = `
		<form data-corex-messages>
			<textarea id="message">Saved</textarea>
			<p id="message-help" data-corex-count="{n} of 300 characters">5 of 300 characters</p>
			<div data-corex-when>
				<input type="date" id="date" value="${ date }" />
				<input type="time" id="time" />
				<button type="button" hidden data-corex-clear>Clear</button>
			</div>
			${ refusal }
			<p role="status" data-corex-unsaved="${ UNSAVED }">${ said }</p>
		</form>`;

	new Function( fs.readFileSync( SCRIPT, 'utf8' ) )();
}

/**
 * Type into a field, as a person would.
 *
 * @param {string} id    The field.
 * @param {string} value What to type.
 */
function type( id, value ) {
	const field = document.getElementById( id );
	field.value = value;
	field.dispatchEvent( new window.Event( 'input', { bubbles: true } ) );
}

/** Leave the page, and answer whether the browser would ask first. */
function leaving() {
	return ! window.dispatchEvent(
		new window.Event( 'beforeunload', { cancelable: true } )
	);
}

const clearButton = () => document.querySelector( '[data-corex-clear]' );
const unsavedLine = () =>
	document.querySelector( '[data-corex-unsaved]' ).textContent;

describe( 'the messages for visitors form', () => {
	it( 'FR-007: says something is not saved from the first change, and not before', () => {
		open();
		expect( unsavedLine() ).toBe( '' );

		type( 'message', 'New words' );

		expect( unsavedLine() ).toBe( UNSAVED );
	} );

	it.each( [
		[ 'an emoji as one character', 'Hi 😀', '4 of 300 characters' ],
		[ 'not the space around it', '  Hi \n', '2 of 300 characters' ],
		[ 'a line break as one', 'a\nb', '3 of 300 characters' ],
	] )( 'FR-007: counts %s, when the field is left', ( name, text, line ) => {
		open();
		const help = document.getElementById( 'message-help' );

		type( 'message', text );
		expect( help.textContent ).toBe( '5 of 300 characters' );
		document
			.getElementById( 'message' )
			.dispatchEvent( new window.Event( 'blur' ) );

		expect( help.textContent ).toBe( line );
	} );

	it( 'FR-007: offers Clear only while a date or a time is set', () => {
		open();
		expect( clearButton().hidden ).toBe( true );

		type( 'time', '18:00' );

		expect( clearButton().hidden ).toBe( false );
	} );

	it( 'FR-007: Clear empties both, marks the change, and leaves focus on the date', () => {
		open( '2026-12-22' );
		type( 'time', '18:00' );

		clearButton().click();

		expect( document.getElementById( 'date' ).value ).toBe( '' );
		expect( document.getElementById( 'time' ).value ).toBe( '' );
		expect( clearButton().hidden ).toBe( true );
		expect( unsavedLine() ).toBe( UNSAVED );
		expect( document.activeElement.id ).toBe( 'date' );
	} );

	it( 'FR-007: opens on the refusal, when there is one', () => {
		open(
			'',
			'<div role="alert" tabindex="-1" id="refusal">Nothing was saved.</div>'
		);

		expect( document.activeElement.id ).toBe( 'refusal' );
	} );

	it( 'FR-007: asks before leaving with something typed, and not before', () => {
		open();
		expect( leaving() ).toBe( false );

		type( 'message', 'New words' );

		expect( leaving() ).toBe( true );
	} );

	it( 'FR-007: asks before leaving a refused save, which nothing kept', () => {
		open( '', '', UNSAVED );

		expect( leaving() ).toBe( true );
	} );

	it( 'FR-007: does not ask when this form is what leaves, until the person comes back', () => {
		open();
		type( 'message', 'New words' );

		document
			.querySelector( 'form' )
			.dispatchEvent( new window.Event( 'submit' ) );
		expect( leaving() ).toBe( false );

		window.dispatchEvent( new window.Event( 'pageshow' ) );
		expect( leaving() ).toBe( true );
	} );
} );
