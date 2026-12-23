/**
 * Corex Settings screen behaviour (no build step; the page works without it):
 *
 *  - Media picker (spec 032): "Select/Change image" opens the WordPress media frame and writes
 *    the chosen address into the field and its preview; "Remove" clears it.
 *  - Save bar (spec 119, US-SET-01): every control carries its stored value in
 *    `data-corex-saved`. The bar reads "No changes", how many changes wait, or "All changes
 *    saved", Discard puts every control back without a reload, and leaving with unsaved changes
 *    asks first (spec 133, FR-034): in the page's own dialog for a link of the page, in the
 *    browser's for everything else. Discard is the form's reset button and Save its submit button, so both work without
 *    this script.
 *  - Remove a saved secret (US-SET-15): the box to tick becomes a "Remove" button that asks for
 *    confirmation, naming what stops working.
 *  - Test connection (US-SET-03): PageSpeed and Cloudflare keys are tested on the server; the
 *    answer is said in a live region and the "Last tested" line is brought up to date.
 *  - The phone's Section list opens a page as it is chosen (spec 133, FR-006).
 *  - Driver-aware rows, the accessible selects and the save toast, as before.
 */
( function () {
	const settings = window.corexSettings || {};
	const i18n = settings.i18n || {};

	function text( key, fallback ) {
		return i18n[ key ] || fallback;
	}

	/**
	 * What a control holds now, in the form `data-corex-saved` keeps: "1"/"0" for a box to tick.
	 *
	 * @param {HTMLElement} control a form control
	 * @return {string} its value
	 */
	function currentValue( control ) {
		// A set of choices drawn as buttons keeps its stored value on the set.
		if ( control.getAttribute( 'role' ) === 'radiogroup' ) {
			const chosen = control.querySelector( 'input:checked' );
			return chosen ? chosen.value : '';
		}
		return control.type === 'checkbox'
			? ( control.checked && '1' ) || '0'
			: control.value;
	}

	/**
	 * The controls whose changes count: drawn with a stored value and editable.
	 *
	 * @param {HTMLFormElement} form the page's form
	 * @return {HTMLElement[]} the controls
	 */
	function trackedControls( form ) {
		return Array.prototype.slice
			.call( form.querySelectorAll( '[data-corex-saved]' ) )
			.filter( function ( control ) {
				return (
					! control.disabled &&
					! control.readOnly &&
					! control.querySelector( 'input:disabled' )
				);
			} );
	}

	/**
	 * Puts a control back to the value that is stored.
	 *
	 * @param {HTMLElement} control a control with a stored value
	 */
	function restore( control ) {
		const saved = control.getAttribute( 'data-corex-saved' );
		if ( control.getAttribute( 'role' ) === 'radiogroup' ) {
			control.querySelectorAll( 'input' ).forEach( function ( choice ) {
				choice.checked = choice.value === saved;
			} );
		} else if ( control.type === 'checkbox' ) {
			control.checked = saved === '1';
		} else {
			control.value = saved;
		}
	}

	/**
	 * How many settings on the page differ from what is stored.
	 *
	 * @param {HTMLFormElement} form the page's form
	 * @return {number} the changes a save would write
	 */
	function countChanges( form ) {
		return trackedControls( form ).filter( function ( control ) {
			return (
				currentValue( control ) !==
				control.getAttribute( 'data-corex-saved' )
			);
		} ).length;
	}

	/**
	 * A question in the page's own dialog. The way that changes nothing has the focus, Escape is
	 * that answer too, and the browser puts the focus back where it was.
	 *
	 * @param {string}     key  the dialog's name
	 * @param {() => void} go   what to do when the answer is yes
	 * @param {string}     body the dialog's text, where it depends on what was asked
	 * @return {boolean} false where the page has no such dialog to ask with
	 */
	function ask( key, go, body ) {
		const dialog = document.getElementById( 'corex-settings-' + key );
		if ( ! dialog || typeof dialog.showModal !== 'function' ) {
			return false;
		}
		if ( body ) {
			dialog.querySelector( '#' + dialog.id + '-text' ).textContent =
				body;
		}
		dialog.querySelector( '[data-corex-dialog-stay]' ).onclick =
			function () {
				dialog.close();
			};
		dialog.querySelector( '[data-corex-dialog-go]' ).onclick = function () {
			dialog.close();
			go();
		};
		dialog.showModal();

		return true;
	}

	/**
	 * Whether a button does nothing for now. It is never `disabled`, which would drop the focus of
	 * whoever just pressed it: it stays where it is, says it is unavailable, and does nothing.
	 *
	 * @param {HTMLElement} button      a button of the page
	 * @param {boolean}     unavailable whether it does nothing for now
	 */
	function setUnavailable( button, unavailable ) {
		if ( unavailable ) {
			button.setAttribute( 'aria-disabled', 'true' );
		} else {
			button.removeAttribute( 'aria-disabled' );
		}
	}

	function isUnavailable( button ) {
		return button.getAttribute( 'aria-disabled' ) === 'true';
	}

	/**
	 * A line that is in a live region as the page arrives is not read out. It is taken out and put
	 * back a moment later, which is a change, and is.
	 *
	 * @param {HTMLElement} region the live region
	 * @param {() => void}  put    puts its line back
	 */
	function sayAgain( region, put ) {
		region.style.minBlockSize = region.offsetHeight + 'px';
		region.textContent = '';
		window.setTimeout( function () {
			put();
			region.style.minBlockSize = '';
		}, 150 );
	}

	function mediaContainer( el ) {
		return el ? el.closest( '.corex-media' ) : null;
	}

	function setPreview( input, url ) {
		const box = mediaContainer( input );
		if ( ! box ) {
			return;
		}
		const preview = box.querySelector( '.corex-media-preview' );
		if ( preview ) {
			preview.src = url || '';
		}
		showLogo( box, !! url );
	}

	/**
	 * What the logo's box shows with an image and without one: the image and its "Remove", or the
	 * empty frame's icon and "No logo set".
	 *
	 * @param {HTMLElement} box  the field's box
	 * @param {boolean}     held whether there is an image
	 */
	function showLogo( box, held ) {
		const show = {
			'.corex-media-preview': held,
			'.corex-media-remove': held,
			'.corex-media__icon': ! held,
			'.corex-media__placeholder': ! held,
		};
		const remove = box.querySelector( '.corex-media-remove' );
		// "Remove" goes with the image it removed: whoever pressed it is taken to the button beside.
		const pressed = remove && remove === remove.ownerDocument.activeElement;
		Object.keys( show ).forEach( function ( part ) {
			const node = box.querySelector( part );
			if ( node ) {
				node.hidden = ! show[ part ];
			}
		} );
		const select = box.querySelector( '.corex-media-select' );
		if ( pressed && ! held && select ) {
			select.focus();
		}
	}

	/**
	 * How each logo preview was drawn when the page arrived, so that Discard can put it back as it
	 * was, without reading an address out of the page to draw.
	 */
	const drawnPreviews = new Map();
	document.querySelectorAll( '.corex-media' ).forEach( function ( box ) {
		const preview = box.querySelector( '.corex-media-preview' );
		if ( preview ) {
			drawnPreviews.set( box, preview.cloneNode( false ) );
		}
	} );

	function restorePreview( input ) {
		const box = mediaContainer( input );
		const drawn = box && drawnPreviews.get( box );
		const preview = box && box.querySelector( '.corex-media-preview' );
		if ( ! drawn || ! preview ) {
			return;
		}
		const again = drawn.cloneNode( false );
		preview.replaceWith( again );
		showLogo( box, ! again.hidden );
	}

	/**
	 * A value set by this script is announced to the save bar as a person's edit would be.
	 *
	 * @param {HTMLElement} control the control whose value was set
	 */
	function changed( control ) {
		control.dispatchEvent( new Event( 'change', { bubbles: true } ) );
	}

	/**
	 * What was typed, where it is a web address, and nothing where it is anything else.
	 *
	 * @param {string} typed what a person wrote
	 * @return {string} the address, or an empty string
	 */
	function webAddress( typed ) {
		try {
			const address = new URL( typed.trim() );
			return [ 'http:', 'https:' ].includes( address.protocol )
				? address.href
				: '';
		} catch {
			return '';
		}
	}

	function initMedia() {
		document.addEventListener( 'click', function ( event ) {
			const selectBtn = event.target.closest( '.corex-media-select' );
			const removeBtn = event.target.closest( '.corex-media-remove' );

			if ( selectBtn && window.wp && window.wp.media ) {
				event.preventDefault();
				const input = document.getElementById(
					selectBtn.dataset.target
				);
				const frame = window.wp.media( {
					title: selectBtn.textContent,
					button: { text: selectBtn.textContent },
					multiple: false,
				} );
				frame.on( 'select', function () {
					const url = frame
						.state()
						.get( 'selection' )
						.first()
						.toJSON().url;
					if ( input ) {
						input.value = url;
						changed( input );
					}
					setPreview( input, url );
				} );
				frame.open();
			}

			if ( removeBtn ) {
				event.preventDefault();
				const target = document.getElementById(
					removeBtn.dataset.target
				);
				if ( target ) {
					target.value = '';
					changed( target );
				}
				setPreview( target, '' );
			}
		} );

		// An address written or cleared by hand: the frame shows that one, once it is whole.
		document.addEventListener( 'change', function ( event ) {
			if ( event.target.matches( '.corex-media__url' ) ) {
				setPreview( event.target, webAddress( event.target.value ) );
			}
		} );
	}

	/*
	 * A saved secret's "Remove": the box to tick is kept, and hidden behind a button that asks
	 * first. Ticked, it says the value goes when the page is saved, with a way to keep it.
	 */
	function initSecretRemoval( form ) {
		const remove = document.querySelector(
			'#corex-settings-remove [data-corex-dialog-go]'
		);
		const keep = document.querySelector(
			'#corex-settings-remove [data-corex-dialog-stay]'
		);
		if ( ! remove || ! keep ) {
			return;
		}
		form.querySelectorAll( '[data-corex-secret-remove]' ).forEach(
			function ( wrap ) {
				const box = wrap.querySelector( 'input[type="checkbox"]' );
				const label = wrap.querySelector( 'label' );
				if ( ! box || ! label ) {
					return;
				}
				const effect = document.getElementById( box.id + '-effect' );

				const button = document.createElement( 'button' );
				button.type = 'button';
				button.className = 'button corex-secret-remove__button';

				const note = document.createElement( 'span' );
				note.className = 'corex-secret-remove__note';
				note.setAttribute( 'role', 'status' );

				box.hidden = true;
				label.hidden = true;
				wrap.appendChild( button );
				wrap.appendChild( note );

				function show() {
					button.textContent = box.checked
						? keep.textContent
						: remove.textContent;
					note.textContent = box.checked
						? text( 'removing', 'Removed when you save.' )
						: '';
				}

				function toggle() {
					box.checked = ! box.checked;
					changed( box );
					show();
				}

				button.addEventListener( 'click', function () {
					if (
						box.checked ||
						! ask(
							'remove',
							toggle,
							effect ? effect.textContent : ''
						)
					) {
						toggle();
					}
				} );

				// Discard unticks the box; the button follows.
				box.addEventListener( 'change', show );
				show();
			}
		);
	}

	/**
	 * The save bar's state, its buttons, Discard and the question before leaving.
	 *
	 * @param {HTMLFormElement} form the page's form
	 */
	function initSaveBar( form ) {
		const bar = form.querySelector( '[data-corex-savebar]' );
		if ( ! bar ) {
			// Nothing here can be changed, so nothing is asked before another page opens.
			initChooser( null, function () {} );
			return;
		}

		const words = bar.querySelector( '[data-corex-savebar-text]' );
		const save = bar.querySelector( '[data-corex-save]' );
		const discard = bar.querySelector( '[data-corex-discard]' );
		const error = bar.querySelector( '[data-corex-savebar-error]' );
		const failed = bar.querySelector( '[data-corex-savebar-failed]' );
		let justSaved = bar.getAttribute( 'data-state' ) === 'saved';
		let changes = [];
		try {
			changes = JSON.parse( bar.getAttribute( 'data-text-dirty' ) );
		} catch {
			changes = [];
		}
		let submitting = false;
		// On its way: an edit made meanwhile must not open a second save.
		let saving = false;

		function update() {
			const count = countChanges( form );
			const dirty = count > 0;
			let state = justSaved ? 'saved' : 'clean';
			if ( dirty ) {
				state = 'dirty';
			}
			bar.setAttribute( 'data-state', state );
			if ( words ) {
				const said = dirty
					? changes[ Math.min( count, changes.length ) - 1 ]
					: bar.getAttribute( 'data-text-' + state );
				// Said once: typing on in one field changes nothing in the line.
				if ( said && words.textContent !== said ) {
					words.textContent = said;
				}
			}
			setUnavailable( save, saving || ! dirty );
			setUnavailable( discard, saving || ! dirty );
		}

		function hideError() {
			if ( error ) {
				error.hidden = true;
				error.textContent = '';
			}
		}

		function edited() {
			justSaved = false;
			update();
		}

		form.addEventListener( 'input', edited );
		form.addEventListener( 'change', edited );

		// Discard: every control back to what is stored, without a reload. The form's own reset
		// would go back to what the page was drawn with, which for a refused field is what was
		// typed.
		form.addEventListener( 'reset', function ( event ) {
			event.preventDefault();
			if ( saving ) {
				return;
			}
			hideError();
			trackedControls( form ).forEach( function ( control ) {
				restore( control );
				if ( control.classList.contains( 'corex-media__url' ) ) {
					restorePreview( control );
				}
				changed( control );
			} );
			update();
		} );

		// The save is sent from the page, so a save that does not go through (a server error, a
		// lost connection) says so and leaves every edit where it was. One that goes through is
		// answered with a redirect to the page, which is then opened as the browser would.
		form.addEventListener( 'submit', function ( event ) {
			if ( isUnavailable( save ) ) {
				event.preventDefault();
				return;
			}
			if ( ! window.fetch || ! window.FormData ) {
				submitting = true;
				return;
			}
			event.preventDefault();
			hideError();
			saving = true;
			update();
			save.setAttribute( 'data-corex-working', 'true' );

			window
				.fetch( form.action, {
					method: 'POST',
					body: new window.FormData( form ),
					credentials: 'same-origin',
					redirect: 'manual',
				} )
				.then( function ( response ) {
					if (
						response.type !== 'opaqueredirect' &&
						( response.status < 300 || response.status >= 400 )
					) {
						throw new Error( 'not saved' );
					}
					submitting = true;
					window.location.assign( form.action );
				} )
				.catch( function () {
					saving = false;
					save.removeAttribute( 'data-corex-working' );
					if ( error && failed ) {
						error.hidden = false;
						error.appendChild( failed.content.cloneNode( true ) );
					}
					update();
				} );
		} );

		window.addEventListener( 'beforeunload', function ( event ) {
			if ( submitting || ! form.isConnected || ! countChanges( form ) ) {
				return undefined;
			}
			event.preventDefault();
			event.returnValue = '';

			return event.returnValue;
		} );

		// A link of this page is asked about here, where the question can say what is lost. A link
		// that opens elsewhere, and one within the page, leave nothing.
		document.addEventListener( 'click', function ( event ) {
			const link = event.target.closest( 'a[href]' );
			if (
				! link ||
				event.defaultPrevented ||
				event.button !== 0 ||
				event.ctrlKey ||
				event.metaKey ||
				event.shiftKey ||
				event.altKey ||
				( link.target && link.target !== '_self' ) ||
				link.hasAttribute( 'download' ) ||
				! /^https?:$/.test( link.protocol ) ||
				link.href.split( '#' )[ 0 ] ===
					window.location.href.split( '#' )[ 0 ] ||
				! form.isConnected ||
				! countChanges( form )
			) {
				return;
			}
			const asked = ask( 'leave', function () {
				submitting = true;
				window.location.assign( link.href );
			} );
			if ( asked ) {
				event.preventDefault();
			}
		} );

		initChooser( form, function () {
			submitting = true;
		} );

		if ( justSaved && words && ! countChanges( form ) ) {
			setUnavailable( save, true );
			setUnavailable( discard, true );
			sayAgain( words, update );
		} else {
			update();
		}
	}

	/**
	 * The mark beside a provider's name follows the test that just ran.
	 *
	 * @param {HTMLElement}        panel the provider's part of the page
	 * @param {{worked: boolean}=} data  what the server found
	 */
	function markStanding( panel, data ) {
		const mark = panel.querySelector( '[data-corex-standing]' );
		if ( ! mark || ! data || typeof data.worked !== 'boolean' ) {
			return;
		}
		const standing = data.worked ? 'worked' : 'failed';
		mark.setAttribute( 'data-corex-standing', standing );
		mark.classList.remove( 'is-inapplicable', 'is-pending' );
		mark.classList.toggle( 'is-done', data.worked );
		mark.classList.toggle( 'is-blocked', ! data.worked );
		mark.lastElementChild.textContent = mark.getAttribute(
			'data-text-' + standing
		);
	}

	/**
	 * The phone's Section list: choosing a page opens it, and with unsaved changes asks first and
	 * goes back to the page shown when the answer is to stay.
	 *
	 * @param {HTMLFormElement=} form    the page's form, when it has one
	 * @param {() => void}       leaving called when the person chose to leave
	 */
	function initChooser( form, leaving ) {
		const chooser = document.querySelector(
			'[data-corex-settings-chooser]'
		);
		const select = chooser && chooser.querySelector( 'select' );
		if ( ! select ) {
			return;
		}
		chooser.setAttribute( 'data-corex-ready', '' );
		const shown = select.value;
		// Arrow keys change a closed list at once in some browsers, so the button stays for
		// whoever is on a keyboard, and only a choice made by pointer or touch opens the page.
		let pointed = false;
		select.addEventListener( 'pointerdown', function () {
			pointed = true;
		} );
		select.addEventListener( 'keydown', function () {
			pointed = false;
		} );
		select.addEventListener( 'change', function () {
			if ( pointed && select.value && select.value !== shown ) {
				chooser.requestSubmit();
			}
		} );
		chooser.addEventListener( 'submit', function ( event ) {
			// "Choose a page" is not one.
			if ( ! select.value ) {
				event.preventDefault();
				select.focus();
				return;
			}
			if ( ! form || ! countChanges( form ) ) {
				return;
			}
			const wanted = select.value;
			const asked = ask( 'leave', function () {
				leaving();
				select.value = wanted;
				chooser.submit();
			} );
			if ( asked ) {
				event.preventDefault();
				select.value = shown;
			}
		} );
	}

	/**
	 * "Test connection" for a provider's key: the server tests it and answers the line the page
	 * keeps for it.
	 *
	 * @param {HTMLFormElement} form the page's form
	 */
	function initProviderTests( form ) {
		form.querySelectorAll( '[data-corex-provider-test]' ).forEach(
			function ( panel ) {
				const button = panel.querySelector(
					'[data-corex-provider-test-button]'
				);
				if ( ! button || ! window.Corex || ! window.Corex.api ) {
					return;
				}
				const provider = panel.getAttribute(
					'data-corex-provider-test'
				);
				const result = panel.querySelector(
					'.corex-provider-test__result'
				);
				const status = panel.querySelector(
					'[data-corex-provider-status]'
				);

				button.addEventListener( 'click', function () {
					if ( isUnavailable( button ) ) {
						return;
					}
					setUnavailable( button, true );
					button.setAttribute( 'aria-busy', 'true' );
					button.setAttribute( 'data-corex-working', 'true' );
					result.textContent = text( 'testing', 'Testing…' );

					window.Corex.api
						.post(
							String( settings.restUrl ).replace( /\/$/, '' ) +
								'/settings/providers/' +
								provider +
								'/test',
							{},
							{ nonce: settings.nonce }
						)
						.then( function ( res ) {
							const envelope = ( res && res.envelope ) || {};
							markStanding( panel, envelope.data );
							// Said once: in the line the page keeps, or here when there is none.
							const kept =
								status && envelope.data && envelope.data.status;
							if ( kept ) {
								status.textContent = kept;
							}
							result.textContent = kept
								? ''
								: envelope.message || '';
						} )
						.catch( function () {
							result.textContent = text(
								'testFailed',
								'The test request failed.'
							);
						} )
						.then( function () {
							setUnavailable( button, false );
							button.removeAttribute( 'aria-busy' );
							button.removeAttribute( 'data-corex-working' );
						} );
				} );
			}
		);
	}

	// The accessible select lives in corex-core (assets/js/corex-select.js), shared with every
	// CoreX screen. The native <select> is still what submits.
	function initSelects() {
		const enhance = window.Corex && window.Corex.enhanceSelect;
		if ( ! enhance ) {
			return;
		}
		document
			.querySelectorAll( '.corex-settings-form select' )
			.forEach( enhance );
	}

	// Driver-aware fields: a row with data-corex-show-for is visible only when the controlling
	// field's current value is one of data-corex-show-values, re-evaluated on every change.
	function applyConditionalRows() {
		document
			.querySelectorAll( '[data-corex-show-for]' )
			.forEach( function ( row ) {
				const key = row.getAttribute( 'data-corex-show-for' );
				const allowed = (
					row.getAttribute( 'data-corex-show-values' ) || ''
				).split( ' ' );
				const control = document.getElementById(
					key.replace( /\./g, '_' )
				);
				const current = control ? control.value : '';
				row.hidden = allowed.indexOf( current ) === -1;
			} );
	}

	function initConditionalRows() {
		const form = document.querySelector( '.corex-settings-form' );
		if ( ! form ) {
			return;
		}
		applyConditionalRows();
		form.addEventListener( 'change', applyConditionalRows );
	}

	// Save toast: dismiss on the close button and auto-hide after a few seconds. Under reduced
	// motion the toast stays until dismissed. Without scripts it is a static banner.
	function initToast() {
		const toast = document.querySelector( '[data-corex-toast]' );
		if ( ! toast ) {
			return;
		}
		// A refused setting's line names the field: it is marked as not taken and described by it.
		const refused = Array.prototype.slice
			.call( toast.querySelectorAll( '[data-corex-refused]' ) )
			.map( function ( line ) {
				const field = document.getElementById(
					line.getAttribute( 'data-corex-refused' )
				);
				// The page draws its own line at the field (spec 133, FR-034); this one is for a
				// field drawn without.
				if (
					field &&
					field.getAttribute( 'aria-invalid' ) !== 'true'
				) {
					field.setAttribute( 'aria-invalid', 'true' );
					field.setAttribute(
						'aria-describedby',
						[ field.getAttribute( 'aria-describedby' ), line.id ]
							.filter( Boolean )
							.join( ' ' )
					);
				}

				return field;
			} )
			.filter( Boolean );

		function remove() {
			if ( ! toast.parentNode ) {
				return;
			}
			const held = toast.contains( toast.ownerDocument.activeElement );
			toast.parentNode.removeChild( toast );
			// The button that was pressed went with it. Focus goes to the first field to type
			// again, and to the way to save otherwise.
			if ( held ) {
				const next =
					refused.filter( function ( field ) {
						return field.offsetParent !== null;
					} )[ 0 ] ||
					document.querySelector( '[data-corex-save]' ) ||
					document.querySelector( '.corex-settings__save button' );
				if ( next ) {
					next.focus();
				}
			}
		}

		const dismiss = toast.querySelector( '[data-corex-toast-dismiss]' );
		if ( dismiss ) {
			dismiss.addEventListener( 'click', remove );
		}

		// An alert that is in the page as it arrives is not reliably read out: it is given focus.
		if ( toast.hasAttribute( 'data-corex-toast-stays' ) ) {
			toast.focus();
		}

		const reduce =
			window.matchMedia &&
			window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches;
		if ( ! reduce && ! toast.hasAttribute( 'data-corex-toast-stays' ) ) {
			window.setTimeout( remove, 5000 );
		}
	}

	/**
	 * What an action came to, in the page as it arrives: one that stopped something has the focus,
	 * as a refused setting has, and one that worked is read out.
	 */
	function initOutcome() {
		const outcome = document.querySelector( '[data-corex-arrived]' );
		if ( ! outcome ) {
			return;
		}
		if ( outcome.getAttribute( 'role' ) === 'alert' ) {
			outcome.focus();
			return;
		}
		const parts = Array.prototype.slice.call( outcome.childNodes );
		sayAgain( outcome, function () {
			parts.forEach( function ( part ) {
				outcome.appendChild( part );
			} );
		} );
	}

	function initPage() {
		const form = document.querySelector( '[data-corex-settings-page]' );
		if ( ! form ) {
			// A page with nothing to save, or one that is not available: its list still works.
			initChooser( null, function () {} );
			return;
		}
		initSecretRemoval( form );
		initProviderTests( form );
		initSaveBar( form );
	}

	initMedia();
	initSelects();
	initConditionalRows();
	initPage();
	initOutcome();
	initToast();

	// Exported for unit tests (no effect in the browser, where there is no CommonJS module).
	if ( typeof module !== 'undefined' && module.exports ) {
		module.exports = { currentValue, countChanges, trackedControls };
	}
} )();
