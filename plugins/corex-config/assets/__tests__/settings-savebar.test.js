/**
 * The Settings page's save bar and secret removal (spec 119, US-SET-01 and US-SET-15). jsdom drives
 * the script over markup shaped as the page draws it.
 */

const BAR =
	'<div class="corex-savebar" data-corex-savebar data-state="clean" data-text-clean="No changes"' +
	' data-text-saved="All changes saved"' +
	` data-text-dirty='["1 unsaved change","2 unsaved changes"]'>` +
	'<p><span data-corex-savebar-text>No changes</span></p>' +
	'<div role="alert" data-corex-savebar-error hidden></div>' +
	'<template data-corex-savebar-failed><p>The save did not go through.</p></template>' +
	'<button type="reset" data-corex-discard>Discard</button>' +
	'<button type="submit" data-corex-save>Save changes</button></div>' +
	[ 'leave', 'remove' ]
		.map(
			( key ) =>
				`<dialog id="corex-settings-${ key }"><p id="corex-settings-${ key }-text"></p>` +
				'<button type="button" data-corex-dialog-stay>Keep it</button>' +
				'<button type="button" data-corex-dialog-go>Remove</button></dialog>'
		)
		.join( '' );

// jsdom draws no dialogs: open and closed are all these tests need of one.
window.HTMLDialogElement.prototype.showModal = function () {
	this.open = true;
};
window.HTMLDialogElement.prototype.close = function () {
	this.open = false;
};

function answer( key, how ) {
	document
		.querySelector(
			`#corex-settings-${ key } [data-corex-dialog-${ how }]`
		)
		.click();
}

function page( fields, state = 'clean' ) {
	document.body.innerHTML =
		'<form data-corex-settings-page="general" class="corex-settings-form" action="http://site.test/settings">' +
		fields +
		BAR.replace( 'data-state="clean"', `data-state="${ state }"` ) +
		'</form>';
	jest.isolateModules( () => {
		require( '../media-field.js' );
		require( '../settings.js' );
	} );

	return {
		form: document.querySelector( 'form' ),
		words: document.querySelector( '[data-corex-savebar-text]' ),
		save: document.querySelector( '[data-corex-save]' ),
		discard: document.querySelector( '[data-corex-discard]' ),
	};
}

function type( input, value ) {
	input.value = value;
	input.dispatchEvent( new Event( 'input', { bubbles: true } ) );
}

afterEach( () => {
	document.body.innerHTML = '';
} );

describe( 'the save bar', () => {
	it( 'reads "No changes" with both buttons off until something changes', () => {
		const { words, save, discard } = page(
			'<input id="brand_tagline" value="Old" data-corex-saved="Old" />'
		);

		expect( words.textContent ).toBe( 'No changes' );
		expect( save.getAttribute( 'aria-disabled' ) ).toBe( 'true' );
		expect( discard.getAttribute( 'aria-disabled' ) ).toBe( 'true' );
	} );

	it( 'counts what changed after an edit, and "No changes" when it is typed back', () => {
		const { words, save } = page(
			'<input id="brand_tagline" value="Old" data-corex-saved="Old" />'
		);
		const input = document.getElementById( 'brand_tagline' );

		type( input, 'New' );
		expect( words.textContent ).toBe( '1 unsaved change' );
		expect( save.hasAttribute( 'aria-disabled' ) ).toBe( false );

		type( input, 'Old' );
		expect( words.textContent ).toBe( 'No changes' );
	} );

	it( 'puts every field back as stored on Discard, a switch included', () => {
		const { form, words } = page(
			'<input id="brand_tagline" value="Old" data-corex-saved="Old" />' +
				'<input id="w" type="checkbox" value="1" data-corex-saved="0" />'
		);
		type( document.getElementById( 'brand_tagline' ), 'New' );
		const box = document.getElementById( 'w' );
		box.checked = true;
		box.dispatchEvent( new Event( 'change', { bubbles: true } ) );

		form.dispatchEvent( new Event( 'reset', { cancelable: true } ) );

		expect( document.getElementById( 'brand_tagline' ).value ).toBe(
			'Old'
		);
		expect( box.checked ).toBe( false );
		expect( words.textContent ).toBe( 'No changes' );
	} );

	it( 'opens unsaved when a refused value is drawn in its field', () => {
		const { words } = page(
			'<input id="brand_email" value="sales@" data-corex-saved="old@example.com" />',
			'saved'
		);

		expect( words.textContent ).toBe( '1 unsaved change' );
	} );

	it( 'reads "All changes saved" after a save, until the next edit', () => {
		jest.useFakeTimers();
		const { words } = page(
			'<input id="brand_tagline" value="Old" data-corex-saved="Old" />',
			'saved'
		);
		// Emptied, then filled: a line there from the start is not read out.
		expect( words.textContent ).toBe( '' );
		jest.runAllTimers();
		jest.useRealTimers();
		expect( words.textContent ).toBe( 'All changes saved' );

		type( document.getElementById( 'brand_tagline' ), 'New' );
		expect( words.textContent ).toBe( '1 unsaved change' );
	} );

	it( 'puts a logo removed from the field back on Discard, preview included', () => {
		const { form } = page(
			'<div class="corex-media"><div class="corex-media__frame">' +
				'<img class="corex-media-preview" src="https://site.test/logo.png" alt="" />' +
				'<span class="corex-media__placeholder" hidden>No logo set</span></div>' +
				'<button type="button" class="corex-media-remove" data-target="brand_logo_url">Remove</button>' +
				'<input id="brand_logo_url" class="corex-media__url" value="https://site.test/logo.png"' +
				' data-corex-saved="https://site.test/logo.png" /></div>'
		);
		document.querySelector( '.corex-media-remove' ).click();
		expect( document.querySelector( '.corex-media-preview' ).hidden ).toBe(
			true
		);

		form.dispatchEvent( new Event( 'reset', { cancelable: true } ) );

		const preview = document.querySelector( '.corex-media-preview' );
		expect( document.getElementById( 'brand_logo_url' ).value ).toBe(
			'https://site.test/logo.png'
		);
		expect( preview.hidden ).toBe( false );
		expect( preview.getAttribute( 'src' ) ).toBe(
			'https://site.test/logo.png'
		);
		expect(
			document.querySelector( '.corex-media__placeholder' ).hidden
		).toBe( true );
	} );

	it( 'puts a stored value with markup back as text, never as markup', () => {
		const markup = '"><img src=x onerror="window.__corexXss=1">';
		const { form } = page(
			'<div class="corex-media"><div class="corex-media__frame">' +
				'<img class="corex-media-preview" src="" alt="" hidden />' +
				'<span class="corex-media__placeholder">No logo set</span></div>' +
				'<input id="brand_logo_url" class="corex-media__url" value="" data-corex-saved="" /></div>'
		);
		const field = document.getElementById( 'brand_logo_url' );
		field.setAttribute( 'data-corex-saved', markup );

		form.dispatchEvent( new Event( 'reset', { cancelable: true } ) );

		expect( field.value ).toBe( markup );
		expect( document.querySelectorAll( 'img' ) ).toHaveLength( 1 );
		expect(
			document
				.querySelector( '.corex-media-preview' )
				.getAttribute( 'src' )
		).toBe( '' );
		expect( window.__corexXss ).toBeUndefined();
	} );

	it( 'ignores what cannot be edited: a field locked or of an add-on that is off', () => {
		const { words } = page(
			'<input id="brand_company_name" value="Acme" data-corex-saved="Old" readonly />'
		);

		expect( words.textContent ).toBe( 'No changes' );
	} );

	it( 'asks before leaving only with unsaved changes', () => {
		page(
			'<input id="brand_tagline" value="Old" data-corex-saved="Old" />'
		);
		const leave = () => {
			const event = new Event( 'beforeunload', { cancelable: true } );
			window.dispatchEvent( event );

			return event.defaultPrevented;
		};

		expect( leave() ).toBe( false );
		type( document.getElementById( 'brand_tagline' ), 'New' );
		expect( leave() ).toBe( true );
	} );

	it( 'counts each changed setting once, a choice of buttons included (spec 133, FR-034)', () => {
		const { form, words } = page(
			'<input id="a" value="Old" data-corex-saved="Old" />' +
				'<div id="look" role="radiogroup" data-corex-saved="dark">' +
				'<input type="radio" id="look-dark" name="look" value="dark" checked />' +
				'<input type="radio" id="look-light" name="look" value="light" /></div>'
		);
		type( document.getElementById( 'a' ), 'N' );
		type( document.getElementById( 'a' ), 'New' );
		expect( words.textContent ).toBe( '1 unsaved change' );

		document.getElementById( 'look-light' ).click();
		expect( words.textContent ).toBe( '2 unsaved changes' );

		form.dispatchEvent( new Event( 'reset', { cancelable: true } ) );
		expect( document.getElementById( 'look-dark' ).checked ).toBe( true );
		expect( words.textContent ).toBe( 'No changes' );
	} );

	it( 'asks in the page before a link leaves it, only with changes (spec 133, FR-034)', () => {
		page( '<input id="a" value="Old" data-corex-saved="Old" />' );
		document.body.insertAdjacentHTML(
			'beforeend',
			'<a id="away" href="http://site.test/other">Other</a>' +
				'<a id="tab" target="_blank" href="http://site.test/other">New tab</a>'
		);
		// Whether the script held the link; jsdom follows none.
		const held = ( id ) => {
			let was;
			window.addEventListener(
				'click',
				( event ) => {
					was = event.defaultPrevented;
					event.preventDefault();
				},
				{ once: true }
			);
			document.getElementById( id ).click();

			return was;
		};
		const dialog = document.getElementById( 'corex-settings-leave' );

		expect( held( 'away' ) ).toBe( false );
		type( document.getElementById( 'a' ), 'New' );
		expect( held( 'tab' ) ).toBe( false );
		expect( held( 'away' ) ).toBe( true );
		expect( dialog.open ).toBe( true );

		answer( 'leave', 'stay' );
		expect( dialog.open ).toBe( false );
		expect( document.getElementById( 'a' ).value ).toBe( 'New' );
	} );

	it( 'opens the page chosen in the Section list, and asks first with changes (spec 133, FR-006)', () => {
		document.body.innerHTML = '';
		const { form } = page(
			'<input id="a" value="Old" data-corex-saved="Old" />'
		);
		form.insertAdjacentHTML(
			'beforebegin',
			'<form data-corex-settings-chooser><select><option>general</option><option>media</option></select></form>'
		);
		// Drawn above the form on the real page, so it is there before the script runs.
		jest.isolateModules( () => {
			require( '../settings.js' );
		} );
		const chooser = document.querySelector(
			'[data-corex-settings-chooser]'
		);
		const select = chooser.querySelector( 'select' );
		chooser.submit = jest.fn();
		chooser.requestSubmit = () =>
			chooser.dispatchEvent(
				new Event( 'submit', { cancelable: true } )
			);
		type( document.getElementById( 'a' ), 'New' );

		// By keyboard the list only changes: the button opens the page.
		select.value = 'media';
		select.dispatchEvent( new Event( 'change' ) );
		expect(
			document.getElementById( 'corex-settings-leave' ).open
		).toBeFalsy();

		select.dispatchEvent( new Event( 'pointerdown' ) );
		select.dispatchEvent( new Event( 'change' ) );
		expect( select.value ).toBe( 'general' );
		expect( chooser.submit ).not.toHaveBeenCalled();

		answer( 'leave', 'go' );
		expect( select.value ).toBe( 'media' );
		expect( chooser.submit ).toHaveBeenCalled();
	} );

	it( 'opens the page chosen on a page with nothing to save (spec 133, FR-006)', () => {
		document.body.innerHTML =
			'<form data-corex-settings-chooser><select><option>advanced</option><option>media</option></select></form>' +
			'<form data-corex-settings-page="advanced"></form>';
		jest.isolateModules( () => {
			require( '../settings.js' );
		} );
		const chooser = document.querySelector(
			'[data-corex-settings-chooser]'
		);
		const select = chooser.querySelector( 'select' );
		chooser.requestSubmit = jest.fn();
		select.dispatchEvent( new Event( 'pointerdown' ) );
		select.value = 'media';
		select.dispatchEvent( new Event( 'change' ) );
		expect( chooser.requestSubmit ).toHaveBeenCalled();
	} );

	it( 'says a save that did not go through, and keeps the edit', async () => {
		const { form } = page(
			'<input id="brand_tagline" name="brand_tagline" value="Old" data-corex-saved="Old" />'
		);
		window.fetch = jest.fn( () =>
			Promise.resolve( { type: 'basic', status: 500 } )
		);
		type( document.getElementById( 'brand_tagline' ), 'Kept' );

		form.dispatchEvent( new Event( 'submit', { cancelable: true } ) );
		await new Promise( ( resolve ) => setTimeout( resolve, 0 ) );

		const error = document.querySelector( '[data-corex-savebar-error]' );
		expect( error.hidden ).toBe( false );
		expect( error.textContent ).toBe( 'The save did not go through.' );
		expect( document.getElementById( 'brand_tagline' ).value ).toBe(
			'Kept'
		);
		delete window.fetch;
	} );

	// Sends the page and has the server refuse the save.
	async function fail( form ) {
		window.fetch = jest.fn( () =>
			Promise.resolve( { type: 'basic', status: 500 } )
		);
		form.dispatchEvent( new Event( 'submit', { cancelable: true } ) );
		await new Promise( ( resolve ) => setTimeout( resolve, 0 ) );
	}

	it( 'leaves the focus on the button pressed, and Discard takes the failure with it', async () => {
		const { form, save, discard } = page(
			'<input id="a" name="a" value="Old" data-corex-saved="Old" />'
		);
		type( document.getElementById( 'a' ), 'New' );
		save.focus();
		await fail( form );
		const error = document.querySelector( '[data-corex-savebar-error]' );
		expect( document.activeElement ).toBe( save );
		expect( save.disabled ).toBe( false );
		expect( save.hasAttribute( 'aria-disabled' ) ).toBe( false );
		expect( error.hidden ).toBe( false );

		discard.focus();
		discard.click();
		expect( document.activeElement ).toBe( discard );
		expect( discard.disabled ).toBe( false );
		expect( discard.getAttribute( 'aria-disabled' ) ).toBe( 'true' );
		expect( error.hidden ).toBe( true );
		expect( error.textContent ).toBe( '' );
		delete window.fetch;
	} );

	it( 'sends nothing while there is nothing to save, and one save at a time', () => {
		const { form, save } = page(
			'<input id="a" name="a" value="Old" data-corex-saved="Old" />'
		);
		window.fetch = jest.fn( () => new Promise( () => {} ) );
		const submit = () => {
			const event = new Event( 'submit', { cancelable: true } );
			form.dispatchEvent( event );

			return event.defaultPrevented;
		};

		expect( submit() ).toBe( true );
		expect( window.fetch ).not.toHaveBeenCalled();

		type( document.getElementById( 'a' ), 'New' );
		submit();
		type( document.getElementById( 'a' ), 'Newer' );
		submit();
		expect( window.fetch ).toHaveBeenCalledTimes( 1 );
		expect( save.getAttribute( 'aria-disabled' ) ).toBe( 'true' );
		delete window.fetch;
	} );

	it( 'offers "Remove" for a logo only while there is one, and keeps the focus in the field', () => {
		page(
			'<div class="corex-media"><img class="corex-media-preview" src="https://site.test/logo.png" alt="" />' +
				'<span class="corex-media__icon" hidden></span>' +
				'<button type="button" class="corex-media-select" data-target="logo">Select image</button>' +
				'<button type="button" class="corex-media-remove" data-target="logo">Remove</button>' +
				'<span class="corex-media__placeholder" hidden>No logo set</span>' +
				'<input id="logo" class="corex-media__url" value="https://site.test/logo.png" data-corex-saved="https://site.test/logo.png" /></div>'
		);
		const remove = document.querySelector( '.corex-media-remove' );
		remove.focus();
		remove.click();

		expect( remove.hidden ).toBe( true );
		expect( document.querySelector( '.corex-media__icon' ).hidden ).toBe(
			false
		);
		expect( document.activeElement ).toBe(
			document.querySelector( '.corex-media-select' )
		);
	} );

	it( 'follows a logo address written or cleared by hand', () => {
		page(
			'<div class="corex-media"><img class="corex-media-preview" src="" alt="" hidden />' +
				'<button type="button" class="corex-media-remove" data-target="logo" hidden>Remove</button>' +
				'<span class="corex-media__placeholder">No logo set</span>' +
				'<input id="logo" class="corex-media__url" value="" data-corex-saved="" /></div>'
		);
		const address = document.getElementById( 'logo' );
		const write = ( value ) => {
			address.value = value;
			address.dispatchEvent( new Event( 'change', { bubbles: true } ) );
		};
		const hidden = ( part ) =>
			document.querySelector( '.corex-media' + part ).hidden;

		write( 'https://site.test/logo.png' );
		expect( document.querySelector( '.corex-media-preview' ).src ).toBe(
			'https://site.test/logo.png'
		);
		expect( hidden( '__placeholder' ) ).toBe( true );
		expect( hidden( '-remove' ) ).toBe( false );

		write( '' );
		expect( hidden( '-preview' ) ).toBe( true );
		expect( hidden( '__placeholder' ) ).toBe( false );
		expect( hidden( '-remove' ) ).toBe( true );
	} );

	it( 'opens nothing for "Choose a page", which is not a page', () => {
		document.body.innerHTML =
			'<form data-corex-settings-chooser><select><option value="">Choose a page</option><option>media</option></select></form>' +
			'<form data-corex-settings-page="gone"></form>';
		jest.isolateModules( () => {
			require( '../settings.js' );
		} );
		const event = new Event( 'submit', { cancelable: true } );
		document
			.querySelector( '[data-corex-settings-chooser]' )
			.dispatchEvent( event );

		expect( event.defaultPrevented ).toBe( true );
		expect( document.activeElement ).toBe(
			document.querySelector( 'select' )
		);
	} );
} );

describe( "a provider's test", () => {
	const PANEL =
		'<div data-corex-provider-test="pagespeed"><span class="corex-state is-pending" data-corex-standing="untested"' +
		' data-text-worked="Working" data-text-failed="Not working"><span>Not tested yet</span></span>' +
		'<p data-corex-provider-status="pagespeed"></p><p class="corex-provider-test__result"></p>' +
		'<button type="button" data-corex-provider-test-button>Test connection</button></div>';

	afterEach( () => {
		delete window.Corex;
	} );

	it( 'says how it went once, and leaves the focus on the button', async () => {
		let answered;
		window.Corex = {
			api: {
				post: jest.fn(
					() => new Promise( ( resolve ) => ( answered = resolve ) )
				),
			},
		};
		page( PANEL );
		const button = document.querySelector(
			'[data-corex-provider-test-button]'
		);
		button.focus();
		button.click();
		button.click();
		expect( window.Corex.api.post ).toHaveBeenCalledTimes( 1 );
		expect( button.disabled ).toBe( false );
		expect( button.getAttribute( 'aria-disabled' ) ).toBe( 'true' );

		const line = 'Last test failed: Google did not accept the key.';
		answered( {
			envelope: {
				message: line,
				data: { worked: false, status: line },
			},
		} );
		await new Promise( ( resolve ) => setTimeout( resolve, 0 ) );

		expect( document.body.textContent.split( line ) ).toHaveLength( 2 );
		expect(
			document.querySelector( '[data-corex-standing]' ).textContent
		).toBe( 'Not working' );
		expect( document.activeElement ).toBe( button );
		expect( button.hasAttribute( 'aria-disabled' ) ).toBe( false );
	} );
} );

describe( 'what an action came to', () => {
	const arrive = ( role ) => {
		document.body.innerHTML = `<div role="${ role }" tabindex="-1" data-corex-arrived><p>Twelve</p></div>`;
		jest.isolateModules( () => {
			require( '../settings.js' );
		} );

		return document.querySelector( '[data-corex-arrived]' );
	};

	it( 'has the focus when it stopped something', () => {
		const outcome = arrive( 'alert' );
		expect( document.activeElement ).toBe( outcome );
	} );

	it( 'is read out when it worked', () => {
		jest.useFakeTimers();
		const outcome = arrive( 'status' );
		expect( outcome.textContent ).toBe( '' );
		jest.runAllTimers();
		jest.useRealTimers();
		expect( outcome.textContent ).toBe( 'Twelve' );
	} );
} );

describe( 'removing a saved secret', () => {
	const SECRET =
		'<input id="captcha_secret" type="password" value="" data-corex-saved="" />' +
		'<span data-corex-secret-remove="captcha_secret">' +
		'<input type="checkbox" id="captcha_secret-remove" name="corex_remove_secret[]" value="captcha.secret" data-corex-saved="0" />' +
		'<label for="captcha_secret-remove">Remove the saved value when I save</label></span>' +
		'<p id="captcha_secret-remove-effect">The captcha check stops.</p>';

	it( 'asks first, naming what stops, and marks the page unsaved once confirmed', () => {
		const { words } = page( SECRET );
		const button = document.querySelector( '.corex-secret-remove__button' );

		expect( button.textContent ).toBe( 'Remove' );
		button.click();
		expect(
			document.getElementById( 'corex-settings-remove-text' ).textContent
		).toBe( 'The captcha check stops.' );
		answer( 'remove', 'go' );

		expect(
			document.getElementById( 'captcha_secret-remove' ).checked
		).toBe( true );
		expect( words.textContent ).toBe( '1 unsaved change' );
		expect( button.textContent ).toBe( 'Keep it' );
	} );

	it( 'removes nothing when the question is answered no', () => {
		const { words } = page( SECRET );

		document.querySelector( '.corex-secret-remove__button' ).click();
		answer( 'remove', 'stay' );

		expect(
			document.getElementById( 'captcha_secret-remove' ).checked
		).toBe( false );
		expect( words.textContent ).toBe( 'No changes' );
	} );
} );
