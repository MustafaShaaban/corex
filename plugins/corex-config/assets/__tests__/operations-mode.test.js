/**
 * The mode panel's form, as the operator meets it (spec 124, User Stories 2 to 4).
 *
 * `operations-mode.js` is a build-free IIFE, so it is loaded by evaluating the file against a real
 * DOM, the pattern `corex-runtime-forms.test.js` uses. The markup below is the shape `ModePanel`
 * renders: every mode's part in the page, the active one marked.
 */
const fs = require( 'fs' );
const path = require( 'path' );

const SCRIPT = path.join( __dirname, '..', 'operations-mode.js' );
const MODES = [ 'staging', 'production', 'coming-soon', 'maintenance' ];

const CONFIRMATIONS = {
	production:
		'<input type="text" name="corex_confirm_phrase" data-phrase="GO LIVE ANYWAY" data-reason="Type GO LIVE ANYWAY to continue." /><input type="hidden" name="corex_seen_blockers" value="ssl" />',
	'coming-soon':
		'<input type="checkbox" name="corex_confirm[]" value="coming-soon" data-reason="Tick the box to continue." />',
	maintenance:
		'<input type="checkbox" name="corex_confirm[]" value="maintenance" data-reason="Tick the box to continue." />',
};

/**
 * The form as the server renders it, with the script bound.
 *
 * @param {Object}  options
 * @param {string}  options.current    The mode the site is in.
 * @param {string}  [options.proposed] The mode the server proposes, the current one by default.
 * @param {boolean} [options.settled]  Whether the mode was chosen here or locked, or is only inherited.
 * @param {boolean} [options.refused]  Whether the current card is not on offer to this person.
 * @param {string}  [options.toast]    A toast above the form.
 * @return {HTMLFormElement} The form.
 */
function modeForm( {
	current,
	proposed = current,
	settled = true,
	refused = false,
	toast = '',
} ) {
	document.body.innerHTML = `${ toast }
		<form data-corex-mode-form data-current-mode="${ current }" data-mode-settled="${
			settled ? '1' : '0'
		}" data-reason-current="This is the mode the site is in." data-reason-inherited="Applying keeps this mode." data-label-busy="Applying…">
			${ MODES.map(
				( mode ) =>
					`<label class="corex-mode__card${
						mode === proposed ? ' is-selected' : ''
					}"><input type="radio" name="corex_mode" value="${ mode }" ${
						mode === proposed ? 'checked' : ''
					} ${ mode === current && refused ? 'disabled' : '' } /></label>`
			).join( '' ) }
			${ MODES.map(
				( mode ) =>
					`<div class="corex-mode__plan${
						mode === proposed ? ' is-active' : ''
					}" data-mode="${ mode }">${
						mode === current ? '' : CONFIRMATIONS[ mode ] || ''
					}</div>`
			).join( '' ) }
			<button type="submit" data-corex-mode-apply>Apply mode</button>
			<p data-corex-mode-reason></p>
		</form>`;

	// eslint-disable-next-line no-eval
	window.eval( fs.readFileSync( SCRIPT, 'utf8' ) );

	return document.querySelector( 'form' );
}

function choose( form, mode ) {
	form.querySelector( `[value="${ mode }"][type="radio"]` ).click();
}

function type( form, text ) {
	const field = form.querySelector( '[data-phrase]' );
	field.value = text;
	field.dispatchEvent( new window.Event( 'input', { bubbles: true } ) );
}

/**
 * Submit the form as its button would.
 *
 * @param {HTMLFormElement} form The form.
 * @return {boolean} Whether the submission was let through.
 */
function submit( form ) {
	return form.dispatchEvent(
		new window.Event( 'submit', { bubbles: true, cancelable: true } )
	);
}

function state( form ) {
	const apply = form.querySelector( '[data-corex-mode-apply]' );

	return {
		active: [ ...form.querySelectorAll( '.is-active' ) ].map(
			( plan ) => plan.dataset.mode
		),
		selected: [ ...form.querySelectorAll( '.is-selected input' ) ].map(
			( radio ) => radio.value
		),
		submittable: [
			...form.querySelectorAll( '[data-mode] input:not([disabled])' ),
		].map( ( input ) => input.name ),
		canApply: apply.getAttribute( 'aria-disabled' ) !== 'true',
		reason: form.querySelector( '[data-corex-mode-reason]' ).textContent,
	};
}

describe( 'the mode panel', () => {
	it( 'asks for nothing and says why nothing can be applied on the current mode (US-OPS-01)', () => {
		const form = modeForm( { current: 'coming-soon' } );

		expect( state( form ) ).toEqual( {
			active: [ 'coming-soon' ],
			selected: [ 'coming-soon' ],
			submittable: [],
			canApply: false,
			reason: 'This is the mode the site is in.',
		} );
		expect( submit( form ) ).toBe( false );
	} );

	it( 'keeps the button reachable by keyboard while it cannot be used', () => {
		const form = modeForm( { current: 'staging' } );

		expect( form.querySelector( 'button' ).disabled ).toBe( false );
	} );

	it( 'shows the chosen mode and sends only its confirmation (FR-003)', () => {
		const form = modeForm( { current: 'staging' } );

		choose( form, 'maintenance' );

		expect( state( form ) ).toEqual( {
			active: [ 'maintenance' ],
			selected: [ 'maintenance' ],
			submittable: [ 'corex_confirm[]' ],
			canApply: false,
			reason: 'Tick the box to continue.',
		} );

		form.querySelector( '[data-mode="maintenance"] input' ).click();

		expect( state( form ) ).toMatchObject( { canApply: true, reason: '' } );
		expect( submit( form ) ).toBe( true );
	} );

	it( 'waits for the exact phrase before a launch can be applied (FR-005)', () => {
		const form = modeForm( { current: 'staging' } );
		choose( form, 'production' );

		type( form, 'PRODUCTION' );
		expect( state( form ) ).toMatchObject( {
			canApply: false,
			reason: 'Type GO LIVE ANYWAY to continue.',
		} );

		type( form, 'GO LIVE ANYWAY' );
		expect( state( form ).canApply ).toBe( true );
	} );

	it( 'keeps the mode the server proposes after a refusal (US-OPS-04)', () => {
		const form = modeForm( { current: 'staging', proposed: 'production' } );

		expect( state( form ).active ).toEqual( [ 'production' ] );
		expect( state( form ).submittable ).toEqual( [
			'corex_confirm_phrase',
			'corex_seen_blockers',
		] );
	} );

	it( 'lets an inherited mode be kept, and says what applying it does (US-OPS-01)', () => {
		const form = modeForm( { current: 'production', settled: false } );

		expect( state( form ) ).toMatchObject( {
			canApply: true,
			submittable: [],
			reason: 'Applying keeps this mode.',
		} );

		choose( form, 'staging' );
		expect( state( form ).reason ).toBe( '' );
	} );

	it( 'does not offer the inherited mode to a person the server would refuse (FR-004c)', () => {
		const form = modeForm( {
			current: 'production',
			settled: false,
			refused: true,
		} );

		expect( state( form ).canApply ).toBe( false );
		expect( submit( form ) ).toBe( false );
	} );

	it( 'takes over the hiding of the other modes only once it has run (FR-003)', () => {
		expect(
			modeForm( { current: 'staging' } ).classList.contains(
				'is-enhanced'
			)
		).toBe( true );
	} );

	it( 'moves the reader to why a change did not happen (US-OPS-04)', () => {
		modeForm( {
			current: 'staging',
			toast: '<div id="corex-mode-refusal" role="alert" tabindex="-1"></div>',
		} );

		expect( document.activeElement.id ).toBe( 'corex-mode-refusal' );
	} );

	it( 'says it is applying and refuses a second press (US-OPS-04)', () => {
		const form = modeForm( { current: 'coming-soon' } );
		const apply = form.querySelector( 'button' );
		choose( form, 'staging' );

		expect( submit( form ) ).toBe( true );
		expect( apply.textContent ).toBe( 'Applying…' );
		expect( apply.getAttribute( 'aria-busy' ) ).toBe( 'true' );
		expect( submit( form ) ).toBe( false );
	} );

	it( 'is usable again when the browser brings the page back from its cache', () => {
		const form = modeForm( { current: 'coming-soon' } );
		choose( form, 'staging' );
		submit( form );

		window.dispatchEvent( new window.Event( 'pageshow' ) );

		expect( form.querySelector( 'button' ).textContent ).toBe(
			'Apply mode'
		);
		expect( state( form ).canApply ).toBe( true );
	} );

	it( 'FR-007: takes the press back when the person stays for messages they have not saved', () => {
		jest.useFakeTimers();
		const form = modeForm( { current: 'coming-soon' } );
		choose( form, 'staging' );
		const stay = ( event ) => event.preventDefault();
		window.addEventListener( 'beforeunload', stay );

		submit( form );
		window.dispatchEvent(
			new window.Event( 'beforeunload', { cancelable: true } )
		);
		jest.runAllTimers();

		expect( form.querySelector( 'button' ).textContent ).toBe(
			'Apply mode'
		);
		window.removeEventListener( 'beforeunload', stay );
		jest.useRealTimers();
	} );

	it( 'FR-007: stays on its way when nothing holds the page', () => {
		jest.useFakeTimers();
		const form = modeForm( { current: 'coming-soon' } );
		choose( form, 'staging' );

		submit( form );
		window.dispatchEvent(
			new window.Event( 'beforeunload', { cancelable: true } )
		);
		jest.runAllTimers();

		expect( form.querySelector( 'button' ).textContent ).toBe(
			'Applying…'
		);
		jest.useRealTimers();
	} );
} );

describe( 'the toast above the panel', () => {
	const toast = ( attributes = '' ) =>
		`<div data-corex-toast ${ attributes }><button type="button" data-corex-toast-dismiss>x</button></div>`;

	beforeEach( () => {
		jest.useFakeTimers();
		window.matchMedia = () => ( { matches: false } );
	} );
	afterEach( () => jest.useRealTimers() );

	const isShown = () =>
		document.querySelector( '[data-corex-toast]' ) !== null;

	it( 'leaves by itself, or when it is dismissed', () => {
		modeForm( { current: 'staging', toast: toast() } );
		expect( isShown() ).toBe( true );
		jest.advanceTimersByTime( 5000 );
		expect( isShown() ).toBe( false );

		modeForm( { current: 'staging', toast: toast() } );
		document.querySelector( '[data-corex-toast-dismiss]' ).click();
		expect( isShown() ).toBe( false );
	} );

	it( 'stays when it carries something to act on (FR-004b)', () => {
		modeForm( {
			current: 'staging',
			toast: toast( 'data-corex-toast-stays' ),
		} );
		jest.advanceTimersByTime( 60000 );

		expect( isShown() ).toBe( true );
	} );
} );
