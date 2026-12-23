/**
 * The form filter of the Overview's Submissions card (spec 133, FR-033).
 *
 * The filter is a plain form and the server draws every number. This asks for the same page when a
 * form is chosen, puts only the new card in place of the old one, and says the new total. When the
 * request fails it goes back to the form whose numbers are still on the screen, and says so. With
 * this file absent the page still filters: a "Show" button is there for that, and goes when this runs.
 *
 * Buildless and jQuery-free, like the other admin enhancements loaded beside the shell.
 */
( function () {
	'use strict';

	const words = window.corexOverview || {};
	const status = document.querySelector( '[data-overview-status]' );
	let request = null;

	const cardOf = ( page ) =>
		page.querySelector( '[data-card="submissions"]' );
	const filterOf = ( card ) =>
		card && card.querySelector( '[data-overview-filter]' );

	/**
	 * The page's address with this filter, the one the plain form would open.
	 *
	 * @param {HTMLFormElement} form The filter.
	 * @return {string} The address.
	 */
	function addressOf( form ) {
		return (
			form.getAttribute( 'action' ) +
			'?' +
			new URLSearchParams( new window.FormData( form ) ).toString()
		);
	}

	/**
	 * The period links carry the form, so they follow it.
	 *
	 * @param {Document} page The page just loaded.
	 */
	function followForm( page ) {
		const fresh = page.querySelectorAll( '.corex-overview-period a' );

		document
			.querySelectorAll( '.corex-overview-period a' )
			.forEach( ( link, i ) => {
				if ( fresh[ i ] ) {
					link.setAttribute(
						'href',
						fresh[ i ].getAttribute( 'href' )
					);
				}
			} );
	}

	/**
	 * Say that the numbers did not load, and mark the ones on the screen as the old form's.
	 *
	 * @param {HTMLElement}       card   The card as it stays.
	 * @param {HTMLSelectElement} select Its filter.
	 * @param {string}            shown  The form its numbers are of.
	 */
	function sayFailed( card, select, shown ) {
		const problem = card.querySelector( '[data-overview-problem]' );

		select.value = shown;
		problem.textContent = ( words.failed || '' ).replace(
			'%s',
			select.options[ select.selectedIndex ].text.trim()
		);
		problem.hidden = false;
		status.textContent = problem.textContent;
	}

	/**
	 * Load the card for the form just chosen.
	 *
	 * @param {HTMLElement}       card   The card on the screen.
	 * @param {HTMLSelectElement} select Its filter.
	 * @param {string}            shown  The form its numbers are of.
	 */
	async function load( card, select, shown ) {
		const address = addressOf( select.form );
		// Only the last choice counts: an answer to an earlier one is dropped.
		if ( request ) {
			request.abort();
		}
		const mine = new window.AbortController();
		request = mine;
		card.setAttribute( 'aria-busy', 'true' );

		try {
			const answer = await window.fetch( address, {
				credentials: 'same-origin',
				signal: mine.signal,
			} );
			const page = new window.DOMParser().parseFromString(
				answer.ok ? await answer.text() : '',
				'text/html'
			);
			const fresh = cardOf( page );
			// A sign-in page, or a card that could not be drawn, is no answer either.
			if ( ! filterOf( fresh ) ) {
				throw new Error( 'No card in the answer.' );
			}
			if ( request !== mine ) {
				return;
			}
			const focused = card.ownerDocument.activeElement === select;

			card.replaceWith( fresh );
			bind( fresh );
			followForm( page );
			window.history.replaceState( null, '', address );
			if ( focused ) {
				fresh.querySelector( 'select' ).focus();
			}
			status.textContent = fresh
				.querySelector( '[data-overview-said]' )
				.getAttribute( 'data-overview-said' );
		} catch {
			if ( request === mine ) {
				card.removeAttribute( 'aria-busy' );
				sayFailed( card, select, shown );
			}
		}
	}

	/** @param {HTMLElement|null} card The card to filter in place. */
	function bind( card ) {
		const form = filterOf( card );
		if ( ! form || ! status ) {
			return;
		}

		const show = form.querySelector( '[data-overview-show]' );
		if ( show ) {
			show.remove();
		}

		const select = form.querySelector( 'select' );
		// What the server marked, not what the browser put back after Reload.
		const marked = select.querySelector( 'option[selected]' );
		const shown = marked ? marked.value : select.options[ 0 ].value;

		select.value = shown;
		select.addEventListener( 'change', () => load( card, select, shown ) );
	}

	bind( cardOf( document ) );
} )();
