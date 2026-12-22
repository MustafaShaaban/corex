/**
 * CoreX navigation behavior (Spec 058 / M3) — buildless, framework-free, jQuery-free.
 *
 * Adds only the increments the WordPress core navigation block does not provide:
 *
 *   - Mega-menu panels: each is a native `<details class="corex-mega"><summary>…` block,
 *     so it is keyboard-operable and fully usable with no JS (summary toggles the panel,
 *     all links reachable). The script only adds the conveniences `<details>` lacks:
 *     opening one panel closes its siblings, and Escape or an outside click closes the
 *     open panel and returns focus to its summary. On narrow viewports the same markup
 *     is an accordion (no hover dependency).
 *
 *   - Transparent/sticky header state: a `.corex-header--transparent` or
 *     `.corex-header--sticky` element gets `data-corex-header-state="top|scrolled"`
 *     toggled on a passive, rAF-throttled scroll listener so CSS can resolve a
 *     transparent header to a solid one and give a solid sticky header its scrolled
 *     elevation, once the page has scrolled past the theme's scroll distance token
 *     (`--wp--custom--header--scroll-distance`, 8px by default). The JS only flips
 *     state; the visual transition (and its reduced-motion gating) lives in CSS, so
 *     the module is inherently reduced-motion-safe.
 *
 *   - Phone menu groups (spec 137, FR-025): inside an opened phone menu (WordPress's, or
 *     the theme's phone menu part) one group is open at a time. WordPress opens and closes
 *     its own sub-menus and the mega item's script its panel; when a sub-menu is about to
 *     open, this closes the other open group of either kind through its own toggle, so each
 *     script keeps its state and it works with the CoreX UI add-on off.
 *
 *   - Search overlay: a `[data-corex-search-toggle]` button reveals its
 *     `[data-corex-search-panel]` (referenced by `aria-controls`). Opening moves focus
 *     to the first field, sets `aria-expanded`, and unhides the panel; Escape or an
 *     outside click closes it and returns focus to the toggle. Purely progressive — with
 *     no JS the panel is a normal (visible) search form and the toggle a no-op link/anchor.
 *
 *   - The bar's Search block (spec 137 FR-039): its button-only field opens toward the inline
 *     start, over the end of the menu. Where that would leave the window (the button starts a
 *     wrapped row), the form gets `corex-header__search--flip` and the field opens toward the
 *     inline end instead. WordPress's own script opens and closes it.
 *
 * Exposed as `window.Corex.navigation = { init, destroy }` for testing; auto-inits on
 * DOMContentLoaded. Loaded only where a CoreX header/navigation renders (Principle VI).
 *
 * @param {Window}   window   The browser window the header lives in.
 * @param {Document} document That window's document.
 */
( function ( window, document ) {
	'use strict';

	// Spec 137 FR-046, FR-047: how far the page scrolls before a transparent or sticky header
	// takes its scrolled state, from the theme's `custom.header.scrollDistance` token.
	const SCROLL_DISTANCE_PROPERTY = '--wp--custom--header--scroll-distance';
	const SCROLL_DISTANCE_DEFAULT = 8;
	const PIXELS = /^\d+(?:\.\d+)?px$/;
	const PHONE_MENU =
		'.wp-block-navigation__responsive-container.is-menu-open, .corex-mobile-menu';
	const SUBMENU_TOGGLE = '.wp-block-navigation-submenu__toggle';
	const OPEN_GROUP_TOGGLES =
		'.wp-block-navigation-submenu__toggle[aria-expanded="true"], [data-corex-mega-menu] > button[aria-expanded="true"]';

	function megas( root ) {
		return Array.prototype.slice.call(
			root.querySelectorAll( 'details.corex-mega' )
		);
	}

	function summaryOf( details ) {
		return details.querySelector( 'summary' );
	}

	let bound = [];

	function init( root ) {
		root = root || document;

		const all = megas( root );

		all.forEach( function ( details ) {
			function onToggle() {
				// Opening one mega panel closes its siblings (single-open behavior).
				if ( details.open ) {
					all.forEach( function ( other ) {
						if ( other !== details ) {
							other.open = false;
						}
					} );
				}
			}

			function onKeydown( event ) {
				if ( event.key === 'Escape' && details.open ) {
					details.open = false;
					const summary = summaryOf( details );
					if ( summary ) {
						summary.focus();
					}
				}
			}

			details.addEventListener( 'toggle', onToggle );
			details.addEventListener( 'keydown', onKeydown );
			bound.push( {
				details,
				onToggle,
				onKeydown,
			} );
		} );

		function onOutside( event ) {
			all.forEach( function ( details ) {
				if ( details.open && ! details.contains( event.target ) ) {
					details.open = false;
				}
			} );
		}
		document.addEventListener( 'click', onOutside );
		bound.push( { document: true, onOutside } );

		document.addEventListener( 'click', onGroupClick, true );
		bound.push( { group: true } );

		document.addEventListener( 'focusin', onSearchFocus );
		bound.push( { searchBlock: true } );

		initHeaderState( root );
		initSearch( root );
	}

	/**
	 * When WordPress has opened the bar's search field and moved focus into it, keeps the field
	 * in the window.
	 *
	 * @param {FocusEvent} event The focus.
	 */
	function onSearchFocus( event ) {
		const input =
			event.target && event.target.closest
				? event.target.closest(
						'.corex-header__search.wp-block-search__button-only .wp-block-search__input'
					)
				: null;
		if ( input ) {
			// WordPress focuses the field before it shows it: measure once it is drawn.
			keepSearchInWindow( input.closest( '.corex-header__search' ), 10 );
		}
	}

	/**
	 * Opens the bar's search field toward the inline end when, opened toward the inline start,
	 * it would leave the window (spec 137 FR-039).
	 *
	 * @param {HTMLElement} form   The Search block's form.
	 * @param {number}      frames How many more frames to wait for the field to show.
	 */
	function keepSearchInWindow( form, frames ) {
		const input = form.querySelector( '.wp-block-search__input' );
		if ( ! input ) {
			return;
		}
		if (
			form.classList.contains( 'wp-block-search__searchfield-hidden' )
		) {
			if ( frames > 0 ) {
				window.requestAnimationFrame( function () {
					keepSearchInWindow( form, frames - 1 );
				} );
			}
			return;
		}
		form.classList.remove( 'corex-header__search--flip' );
		const box = input.getBoundingClientRect();
		if (
			box.left < 0 ||
			box.right > document.documentElement.clientWidth
		) {
			form.classList.add( 'corex-header__search--flip' );
		}
	}

	/**
	 * Before WordPress opens a sub-menu of a phone menu, closes the other open groups there that
	 * are not its own parents. Runs in the capture phase, while the toggle still says closed.
	 *
	 * @param {MouseEvent} event The click.
	 */
	function onGroupClick( event ) {
		const toggle =
			event.target.closest && event.target.closest( SUBMENU_TOGGLE );
		const phoneMenu = toggle && toggle.closest( PHONE_MENU );
		if (
			! phoneMenu ||
			toggle.getAttribute( 'aria-expanded' ) === 'true'
		) {
			return;
		}
		phoneMenu
			.querySelectorAll( OPEN_GROUP_TOGGLES )
			.forEach( function ( other ) {
				if ( ! other.parentElement.contains( toggle ) ) {
					other.click();
				}
			} );
	}

	let headerCleanup = null;

	/**
	 * The theme's scroll distance in pixels. Pixels only: a missing value, another unit, a
	 * negative number or anything that is not a number reads as the default (FR-043).
	 *
	 * @return {number} The distance, in pixels.
	 */
	function scrollDistance() {
		const value = window
			.getComputedStyle( document.documentElement )
			.getPropertyValue( SCROLL_DISTANCE_PROPERTY )
			.trim();

		return PIXELS.test( value )
			? parseFloat( value )
			: SCROLL_DISTANCE_DEFAULT;
	}

	function initHeaderState( root ) {
		const headers = root.querySelectorAll
			? Array.prototype.slice.call(
					root.querySelectorAll(
						'.corex-header--transparent, .corex-header--sticky'
					)
				)
			: [];
		if ( ! headers.length ) {
			return;
		}

		const distance = scrollDistance();
		let ticking = false;
		function apply() {
			const state = window.scrollY > distance ? 'scrolled' : 'top';
			headers.forEach( function ( header ) {
				header.setAttribute( 'data-corex-header-state', state );
			} );
			ticking = false;
		}
		function onScroll() {
			if ( ! ticking ) {
				ticking = true;
				window.requestAnimationFrame( apply );
			}
		}

		apply();
		window.addEventListener( 'scroll', onScroll, { passive: true } );
		headerCleanup = function () {
			window.removeEventListener( 'scroll', onScroll );
		};
	}

	function panelFor( toggle, root ) {
		const id = toggle.getAttribute( 'aria-controls' );
		if ( id ) {
			const byId = document.getElementById( id );
			if ( byId ) {
				return byId;
			}
		}
		const header = toggle.closest
			? toggle.closest( '.corex-header' )
			: root;
		return ( header || root ).querySelector( '[data-corex-search-panel]' );
	}

	function initSearch( root ) {
		const toggles = root.querySelectorAll
			? Array.prototype.slice.call(
					root.querySelectorAll( '[data-corex-search-toggle]' )
				)
			: [];

		toggles.forEach( function ( toggle ) {
			const panel = panelFor( toggle, root );
			if ( ! panel ) {
				return;
			}

			function setOpen( open ) {
				toggle.setAttribute( 'aria-expanded', open ? 'true' : 'false' );
				if ( open ) {
					panel.removeAttribute( 'hidden' );
					const field = panel.querySelector(
						'input, [href], button, select, textarea'
					);
					if ( field ) {
						field.focus();
					}
				} else {
					panel.setAttribute( 'hidden', '' );
				}
			}

			function onToggleClick( event ) {
				event.preventDefault();
				setOpen( toggle.getAttribute( 'aria-expanded' ) !== 'true' );
			}

			function onKeydown( event ) {
				if (
					event.key === 'Escape' &&
					toggle.getAttribute( 'aria-expanded' ) === 'true'
				) {
					setOpen( false );
					toggle.focus();
				}
			}

			function onOutsideSearch( event ) {
				if (
					toggle.getAttribute( 'aria-expanded' ) === 'true' &&
					! panel.contains( event.target ) &&
					! toggle.contains( event.target )
				) {
					setOpen( false );
				}
			}

			// Progressive enhancement: reveal the toggle (hidden in markup so no-JS
			// users never see a dead control) and collapse the panel (visible in
			// markup so no-JS users get a normal inline search form).
			toggle.removeAttribute( 'hidden' );
			setOpen( false );

			toggle.addEventListener( 'click', onToggleClick );
			panel.addEventListener( 'keydown', onKeydown );
			document.addEventListener( 'click', onOutsideSearch );
			bound.push( {
				search: true,
				toggle,
				panel,
				onToggleClick,
				onKeydown,
				onOutsideSearch,
			} );
		} );
	}

	function destroy() {
		bound.forEach( function ( entry ) {
			if ( entry.searchBlock ) {
				document.removeEventListener( 'focusin', onSearchFocus );
				return;
			}
			if ( entry.group ) {
				document.removeEventListener( 'click', onGroupClick, true );
				return;
			}
			if ( entry.document ) {
				document.removeEventListener( 'click', entry.onOutside );
				return;
			}
			if ( entry.search ) {
				entry.toggle.removeEventListener(
					'click',
					entry.onToggleClick
				);
				entry.panel.removeEventListener( 'keydown', entry.onKeydown );
				document.removeEventListener( 'click', entry.onOutsideSearch );
				return;
			}
			entry.details.removeEventListener( 'toggle', entry.onToggle );
			entry.details.removeEventListener( 'keydown', entry.onKeydown );
		} );
		bound = [];
		if ( headerCleanup ) {
			headerCleanup();
			headerCleanup = null;
		}
	}

	window.Corex = window.Corex || {};
	window.Corex.navigation = { init, destroy };

	if ( document.readyState === 'loading' ) {
		document.addEventListener( 'DOMContentLoaded', function () {
			init( document );
		} );
	} else {
		init( document );
	}
} )( window, document );
