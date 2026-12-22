/**
 * The mode panel's form (spec 124, User Stories 2 to 4).
 *
 * The server renders every mode's part of the panel, with the one it proposes marked. This shows the
 * part of the mode being considered, sends only that mode's confirmation, and says why Apply cannot
 * be used yet.
 *
 * It is an enhancement, not the mechanism. With this file absent or broken every part stays in
 * view and the server refuses a change whose confirmation did not arrive with it.
 *
 * Buildless and jQuery-free, like the other admin enhancements loaded beside the shell.
 */
( function () {
	'use strict';

	const TOAST_TIME = 5000;

	/**
	 * Whether the selection is the mode the site has already declared.
	 *
	 * Declared, not merely current. A site that inherits its mode from the WordPress environment
	 * type has stated none, and choosing that same mode states it: a change the server records.
	 *
	 * @param {HTMLFormElement} form     The mode form.
	 * @param {string}          selected The mode now chosen.
	 * @return {boolean} True when applying the selection would change nothing.
	 */
	function proposesNothing( form, selected ) {
		return (
			form.getAttribute( 'data-mode-declared' ) === '1' &&
			selected === form.getAttribute( 'data-current-mode' )
		);
	}

	/**
	 * The mode chosen in the form.
	 *
	 * @param {HTMLFormElement} form The mode form.
	 * @return {string} The mode, or '' when no card is chosen.
	 */
	function chosen( form ) {
		const radio = form.querySelector( '[name="corex_mode"]:checked' );

		return radio ? radio.value : '';
	}

	/**
	 * Show one mode's part and retire the rest.
	 *
	 * Their inputs are disabled as well as hidden: a hidden input is still submitted, so the server
	 * could otherwise receive a confirmation of a mode the operator did not choose.
	 *
	 * @param {HTMLFormElement} form     The mode form.
	 * @param {string}          selected The mode now chosen.
	 */
	function show( form, selected ) {
		form.querySelectorAll( '[data-mode]' ).forEach( function ( plan ) {
			const isActive = plan.getAttribute( 'data-mode' ) === selected;

			plan.classList.toggle( 'is-active', isActive );
			plan.querySelectorAll( 'input' ).forEach( function ( field ) {
				field.disabled = ! isActive;
			} );
		} );
		form.querySelectorAll( '[name="corex_mode"]' ).forEach(
			function ( radio ) {
				radio
					.closest( 'label' )
					.classList.toggle( 'is-selected', radio.checked );
			}
		);
	}

	/**
	 * Why the change cannot be applied yet.
	 *
	 * @param {HTMLFormElement} form The mode form.
	 * @return {string} The reason, or '' when it can.
	 */
	function reasonNotReady( form ) {
		if ( proposesNothing( form, chosen( form ) ) ) {
			return form.getAttribute( 'data-reason-current' ) || '';
		}

		const open = Array.from(
			form.querySelectorAll( '.is-active [data-reason]' )
		).find( function ( field ) {
			return field.type === 'checkbox'
				? ! field.checked
				: field.value.trim() !== field.getAttribute( 'data-phrase' );
		} );

		return open ? open.getAttribute( 'data-reason' ) : '';
	}

	function bind( form ) {
		const apply = form.querySelector( '[data-corex-mode-apply]' );
		const reason = form.querySelector( '[data-corex-mode-reason]' );

		if ( ! apply || ! reason ) {
			return;
		}

		const label = apply.textContent;
		let isSending = false;

		const sync = function () {
			const why = reasonNotReady( form );

			reason.textContent = why;
			apply.textContent = isSending
				? form.getAttribute( 'data-label-busy' )
				: label;
			// `aria-disabled`, not `disabled`: the button stays reachable, with its reason.
			apply.setAttribute(
				'aria-disabled',
				String( isSending || why !== '' )
			);
			apply.setAttribute( 'aria-busy', String( isSending ) );
		};

		form.addEventListener( 'change', function () {
			show( form, chosen( form ) );
			sync();
		} );
		form.addEventListener( 'input', sync );
		form.addEventListener( 'submit', function ( event ) {
			if ( isSending || reasonNotReady( form ) !== '' ) {
				event.preventDefault();
				return;
			}
			isSending = true;
			sync();
		} );
		// Back from the browser's own cache: nothing is on its way any more.
		window.addEventListener( 'pageshow', function () {
			isSending = false;
			show( form, chosen( form ) );
			sync();
		} );

		show( form, chosen( form ) );
		sync();
	}

	function bindToast( toast ) {
		const dismiss = toast.querySelector( '[data-corex-toast-dismiss]' );
		const remove = function () {
			toast.remove();
		};

		if ( dismiss ) {
			dismiss.addEventListener( 'click', remove );
		}

		const wantsStill =
			typeof window.matchMedia === 'function' &&
			window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches;

		if (
			! toast.hasAttribute( 'data-corex-toast-stays' ) &&
			! wantsStill
		) {
			window.setTimeout( remove, TOAST_TIME );
		}
	}

	function init() {
		document.querySelectorAll( '[data-corex-mode-form]' ).forEach( bind );
		document.querySelectorAll( '[data-corex-toast]' ).forEach( bindToast );
	}

	if ( document.readyState === 'loading' ) {
		document.addEventListener( 'DOMContentLoaded', init );
	} else {
		init();
	}
} )();
