/**
 * corex/tabs on the page (spec 136 slices 6a, 6b, 11a and 11b, User Story 5 criteria 2 to 7 and
 * 9 to 11; FR-033 to FR-035, FR-045, FR-046). Loaded only where the block is (`viewScript`).
 *
 * The page prints every tab as its title, then its panel, so with scripts off every panel is shown
 * under its title, in order. This script makes them tabs, the WAI-ARIA tabs pattern, at and above
 * the breakpoint, and an accordion with one section open below it; crossing the breakpoint keeps the
 * chosen section open. The breakpoint is the theme's for tabs (the `tabs.breakpoint` token), or, when
 * it sets none, its navigation breakpoint (`nav.breakpoint`, 782px in the CoreX theme).
 *
 * - A tab list before the panels, one tab per title: `aria-selected`, `aria-controls`, a roving
 *   `tabindex`. Left and Right move between tabs (reversed right to left), Home and End go to the
 *   first and the last, and selection follows focus. A panel is a `tabpanel` named by its tab, and
 *   a stop of its own when it holds nothing to focus, so Tab moves from the tab into it.
 * - The address: a fragment that is a panel's `id`, or the `id` of something inside a panel, opens
 *   that tab on load and when a link to it is followed. Choosing a tab replaces the address, adding
 *   no history step.
 * - A tab set to open when the page loads says so on its section (`data-corex-tabs-open`): the first that
 *   does is chosen from the start, in place of the first tab. The address wins over it.
 * - Below the breakpoint each title holds a button that opens and closes its panel, drawn with the
 *   accordion block's classes (its item, its summary, its chevron), so the rows take its look.
 * - Tabs an editor kept as tabs on a phone (`data-corex-tabs-phone`) are the same tab list there too,
 *   on a line inside a box that scrolls: `./phone` keeps the box in step with its line.
 * - Tabs set to "Advance by itself" carry their seconds in `data-corex-tabs-advance`: `./advance`
 *   moves them, and puts a Pause button in a row with the tab list.
 *
 * The panels are never moved, so what they hold (a video, a form) is not reloaded. Each tabs block
 * works on its own: a second one, or one inside a tab, has its own state. Tabs saved in the old shape
 * (radio inputs) hold no titles, and are left as they are.
 */
import { strokeIcon } from '../shared/stroke-icon';
import { advance } from './advance';
import { phoneLine } from './phone';
// Built as `view.css`, for the time before this script runs (FR-034a): `TabsWaiting` loads it.
import './waiting.scss';

( function () {
	const BREAKPOINT_TOKENS = [
		'--wp--custom--tabs--breakpoint',
		'--wp--custom--nav--breakpoint',
	];
	const DEFAULT_WIDTH = 782;
	const MIN_WIDTH = 600;

	let blocks = 0;

	/**
	 * The breakpoint's width: the first token that is a width in px, the tabs' own before the menu's,
	 * never below WordPress's own 600px; otherwise the CoreX theme's 782px (each token is read as
	 * `NavigationBreakpoint` reads the menu's).
	 *
	 * @return {string} The media condition at and above the breakpoint.
	 */
	function wideQuery() {
		const style = window.getComputedStyle( document.documentElement );
		const width = BREAKPOINT_TOKENS.map( ( token ) =>
			/^(\d+(?:\.\d+)?)px$/.exec( style.getPropertyValue( token ).trim() )
		)
			.map( ( match ) => ( match ? Number( match[ 1 ] ) : NaN ) )
			.find( Number.isFinite );

		return `(min-width: ${ Math.max( width ?? DEFAULT_WIDTH, MIN_WIDTH ) }px)`;
	}

	/**
	 * @param {Element} element An element.
	 * @return {boolean} Whether it is drawn right to left.
	 */
	function isRtl( element ) {
		if ( window.getComputedStyle( element ).direction === 'rtl' ) {
			return true;
		}
		const scope = element.closest( '[dir]' ) || document.documentElement;

		return scope.getAttribute( 'dir' ) === 'rtl';
	}

	/**
	 * @param {Element} panel A panel.
	 * @return {boolean} Whether it holds something the keyboard can reach.
	 */
	function holdsFocusable( panel ) {
		return (
			panel.querySelector(
				'a[href], button, input, select, textarea, iframe, audio[controls], video[controls], [contenteditable], [tabindex]:not([tabindex="-1"])'
			) !== null
		);
	}

	/**
	 * @return {Element} The accordion's chevron, as `AccordionItemMarkup::CHEVRON` draws it.
	 */
	const chevron = () => strokeIcon( 'corex-accordion__icon', 'm6 9 6 6 6-6' );

	/**
	 * @param {string} tag       The element.
	 * @param {Object} attrs     Its attributes.
	 * @param {string} [content] Its markup: the label of a title, already on the page.
	 * @return {Element} The element.
	 */
	function make( tag, attrs, content ) {
		const element = document.createElement( tag );
		Object.entries( attrs ).forEach( ( [ name, value ] ) =>
			element.setAttribute( name, value )
		);
		if ( content !== undefined ) {
			element.innerHTML = content;
		}

		return element;
	}

	/**
	 * @return {Element|null} The element the address's fragment names, if any.
	 */
	function target() {
		const fragment = window.location.hash.slice( 1 );
		if ( fragment === '' ) {
			return null;
		}
		try {
			return document.getElementById( decodeURIComponent( fragment ) );
		} catch {
			return document.getElementById( fragment );
		}
	}

	/**
	 * @param {Element}        root  A tabs block that holds tabs.
	 * @param {MediaQueryList} media At and above the breakpoint.
	 */
	function enhance( root, media ) {
		const parts = Array.from( root.children )
			.filter( ( section ) =>
				section.classList.contains( 'corex-tabs__section' )
			)
			.map( ( section ) => ( {
				section,
				title: section.querySelector( ':scope > .corex-tabs__title' ),
				panel: section.querySelector( ':scope > .corex-tabs__panel' ),
			} ) )
			.filter( ( part ) => part.title && part.panel && part.panel.id );

		if ( parts.length === 0 ) {
			return;
		}

		const block = ++blocks;
		const list = make( 'div', {
			class: 'corex-tabs__list',
			role: 'tablist',
		} );
		const seconds = Number( root.dataset.corexTabsAdvance );
		const advances = seconds > 0 && parts.length > 1;
		const staysTabs = root.dataset.corexTabsPhone === 'tabs';
		// What scrolls on a phone, around the list. On the wide page it has no box of its own.
		const box = staysTabs
			? make( 'div', { class: 'corex-tabs__scroll' } )
			: null;
		// What stands above the panels: the tab list, in a row with the Pause button when they advance.
		const strip = box ?? list;
		const row = advances
			? make( 'div', { class: 'corex-tabs__bar' } )
			: strip;
		const state = {
			// The first tab set to open with the page, or else the first of all.
			selected: Math.max(
				0,
				parts.findIndex( ( { section } ) =>
					section.hasAttribute( 'data-corex-tabs-open' )
				)
			),
			expanded: true,
			asTabs: staysTabs || media.matches,
		};
		const inList = keepInView( list );
		const inBox = box && keepInView( box );
		let movement = null;

		parts.forEach( ( part, index ) => {
			const label = part.title.innerHTML;
			part.tab = make(
				'button',
				{
					type: 'button',
					class: 'corex-tabs__label',
					role: 'tab',
					id: `corex-tabs-${ block }-tab-${ index }`,
					'aria-controls': part.panel.id,
				},
				label
			);
			part.toggle = make( 'button', {
				type: 'button',
				class: 'corex-tabs__toggle corex-accordion__summary',
				'aria-controls': part.panel.id,
			} );
			part.toggle.appendChild(
				make( 'span', { class: 'corex-accordion__question' }, label )
			);
			part.toggle.appendChild( chevron() );
			part.title.replaceChildren( part.toggle );
			list.appendChild( part.tab );

			part.tab.addEventListener( 'click', () => choose( index ) );
			part.toggle.addEventListener( 'click', () => {
				if ( index === state.selected && state.expanded ) {
					state.expanded = false;
					draw();
				} else {
					choose( index );
				}
			} );
		} );

		box?.appendChild( list );
		if ( row !== strip ) {
			row.appendChild( strip );
		}
		root.insertBefore( row, root.firstChild );
		list.addEventListener( 'keydown', move );
		const phone =
			box &&
			phoneLine( {
				box,
				line: list,
				chosen: () => parts[ state.selected ].tab,
				onPhone: () => ! media.matches,
				reveal: inBox.reveal,
				revealAgain: inBox.revealAgain,
			} );

		function draw() {
			root.classList.toggle( 'is-tabs', state.asTabs );
			root.classList.toggle( 'is-accordion', ! state.asTabs );
			root.classList.toggle(
				'is-phone-tabs',
				staysTabs && ! media.matches
			);
			list.hidden = ! state.asTabs;
			row.hidden = ! state.asTabs;

			parts.forEach( ( part, index ) => {
				const chosen = index === state.selected;
				part.section.classList.toggle(
					'corex-accordion__item',
					! state.asTabs
				);
				part.panel.classList.toggle(
					'corex-accordion__content',
					! state.asTabs
				);
				part.tab.setAttribute( 'aria-selected', String( chosen ) );
				part.tab.tabIndex = chosen ? 0 : -1;
				part.toggle.setAttribute(
					'aria-expanded',
					String( chosen && state.expanded )
				);

				part.title.hidden = state.asTabs;
				if ( state.asTabs ) {
					part.section.hidden = ! chosen;
					part.panel.hidden = false;
					part.panel.setAttribute( 'role', 'tabpanel' );
					part.panel.setAttribute( 'aria-labelledby', part.tab.id );
					if ( holdsFocusable( part.panel ) ) {
						part.panel.removeAttribute( 'tabindex' );
					} else {
						part.panel.tabIndex = 0;
					}
				} else {
					part.section.hidden = false;
					part.panel.hidden = ! ( chosen && state.expanded );
					part.panel.removeAttribute( 'role' );
					part.panel.removeAttribute( 'aria-labelledby' );
					part.panel.removeAttribute( 'tabindex' );
				}
			} );

			if ( media.matches ) {
				inList.reveal();
			}
			phone?.draw();
		}

		/**
		 * When the list holds more tabs than fit, it scrolls to the chosen one, with the room its style
		 * asks for (`scroll-padding`), so a part of the tab beside it shows and can be pressed. A tab
		 * wider than the list shows its start. Only the list scrolls, never the page.
		 *
		 * @param {Element} scroller What scrolls: the list, or the box around it on a phone.
		 */
		function revealChosen( scroller ) {
			const style = window.getComputedStyle( scroller );
			const tab = parts[ state.selected ].tab.getBoundingClientRect();
			const view = scroller.getBoundingClientRect();
			const spare = view.right - view.left - ( tab.right - tab.left );
			if ( spare < 0 ) {
				const ring = parseFloat( style.paddingInlineStart ) || 0;
				scroller.scrollLeft += isRtl( root )
					? tab.right - view.right + ring
					: tab.left - view.left - ring;
				return;
			}

			const room = Math.min(
				parseFloat( style.scrollPaddingInlineStart ) || 0,
				spare / 2
			);
			const before = view.left + room - tab.left;
			const after = tab.right - ( view.right - room );
			if ( before > 0 ) {
				scroller.scrollLeft -= before;
			} else if ( after > 0 ) {
				scroller.scrollLeft += after;
			}
		}

		/**
		 * Brings the chosen tab into view, and again when a size has changed, unless a person has scrolled
		 * since. When its tabs become narrower the browser itself pulls a scroller in to its new end: that
		 * is no person.
		 *
		 * @param {Element} scroller What scrolls: the list, or the box around it on a phone.
		 * @return {{reveal: () => void, revealAgain: () => void}} The two.
		 */
		function keepInView( scroller ) {
			let placed = 0;

			function reveal() {
				revealChosen( scroller );
				placed = scroller.scrollLeft;
			}

			function revealAgain() {
				const at = Math.abs( scroller.scrollLeft );
				const end = scroller.scrollWidth - scroller.clientWidth;
				const isPulledIn = at < Math.abs( placed ) && at > end - 1;
				if ( scroller.scrollLeft === placed || isPulledIn ) {
					reveal();
				}
			}

			return { reveal, revealAgain };
		}

		/**
		 * @param {number} index The tab to show.
		 */
		function show( index ) {
			state.selected = index;
			state.expanded = true;
			draw();
		}

		/**
		 * A person chose a tab: it is shown, its fragment is the address, and nothing moves on.
		 *
		 * @param {number} index The tab.
		 */
		function choose( index ) {
			movement?.stop();
			show( index );
			const url = new URL( window.location.href );
			url.hash = parts[ index ].panel.id;
			window.history.replaceState( window.history.state, '', url.href );
		}

		/**
		 * Opens the tab that holds what the address names, if this block has it, and brings what it
		 * names into view: on load too, since the browser scrolled to it while every panel was shown.
		 */
		function follow() {
			const named = target();
			const index = named
				? parts.findIndex( ( part ) => part.panel.contains( named ) )
				: -1;
			if ( index === -1 ) {
				return;
			}
			movement?.stop();
			show( index );
			named.scrollIntoView();
		}

		/**
		 * Advancing leaves the address as it was, so a link may name the fragment the address already
		 * has while another tab is shown. Following it changes no address, and the browser says nothing.
		 *
		 * @param {MouseEvent} event A click anywhere on the page.
		 */
		function followSame( event ) {
			const link = event.target.closest?.( 'a[href]' );
			if ( ! link?.hash || link.href !== window.location.href ) {
				return;
			}
			const elsewhere =
				event.ctrlKey ||
				event.metaKey ||
				event.shiftKey ||
				event.altKey ||
				! [ '', '_self' ].includes( link.target ) ||
				link.hasAttribute( 'download' );
			if ( ! elsewhere && ! event.defaultPrevented ) {
				follow();
			}
		}

		/**
		 * The keys of a tab list: Left and Right (reversed right to left), Home and End.
		 *
		 * @param {KeyboardEvent} event A key pressed on a tab.
		 */
		function move( event ) {
			const current = parts.findIndex(
				( part ) => part.tab === event.target
			);
			if ( current === -1 ) {
				return;
			}
			const forward = isRtl( root ) ? 'ArrowLeft' : 'ArrowRight';
			const back = isRtl( root ) ? 'ArrowRight' : 'ArrowLeft';
			const last = parts.length - 1;
			const next = {
				[ forward ]: current === last ? 0 : current + 1,
				[ back ]: current === 0 ? last : current - 1,
				Home: 0,
				End: last,
			}[ event.key ];
			if ( next === undefined ) {
				return;
			}
			event.preventDefault();
			choose( next );
			parts[ next ].tab.focus();
		}

		media.addEventListener( 'change', ( event ) => {
			state.asTabs = staysTabs || event.matches;
			state.expanded = true;
			draw();
		} );
		window.addEventListener( 'hashchange', follow );

		draw();
		// A tab set to open can stand past the end of a list that does not fit. A list in a closed place
		// has no size to scroll by, and a late font moves its tabs: both are a tab changing its size. A
		// list that a person has scrolled stays where they left it.
		if ( state.selected > 0 && 'ResizeObserver' in window ) {
			const observer = new window.ResizeObserver( () => {
				if ( media.matches ) {
					inList.revealAgain();
				}
			} );
			parts.forEach( ( { tab } ) => observer.observe( tab ) );
		}
		if ( advances ) {
			movement = advance( {
				root,
				bar: row,
				media,
				seconds,
				next: () => show( ( state.selected + 1 ) % parts.length ),
			} );
			document.addEventListener( 'click', followSame );
		}
		follow();
	}

	function init() {
		const media = window.matchMedia( wideQuery() );
		document
			.querySelectorAll( '.corex-tabs' )
			.forEach( ( root ) => enhance( root, media ) );
		// Nothing waits for this script now (`waiting.scss`).
		document.documentElement
			.getAnimations()
			.filter(
				( { animationName } ) => animationName === 'corex-wait'
			)
			.forEach( ( wait ) => wait.cancel() );
	}

	if ( document.readyState !== 'loading' ) {
		init();
	} else {
		document.addEventListener( 'DOMContentLoaded', init );
	}
} )();
