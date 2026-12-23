/**
 * corex/carousel front-end behavior. Progressive enhancement over a native scroll-snap row:
 * without JS the viewport is already swipeable and keyboard-scrollable and every slide is in the
 * DOM. This wires the prev/next arrows and dot buttons, which scroll the carousel's own row and never
 * the page, marks the dot of the first slide in view, and runs opt-in autoplay that pauses on hover /
 * focus / tab-blur and never runs under reduced motion. A carousel with sizes whose slides all fit is
 * marked `is-still`: it has no control and does not move (spec 149, FR-020). A slide holds any blocks, a carousel among
 * them, so each carousel wires its own slides and controls and leaves those of a carousel inside it.
 * Loaded only where the block renders (viewScript).
 */
( function () {
	const reduceMotion = window.matchMedia
		? window.matchMedia( '(prefers-reduced-motion: reduce)' )
		: { matches: false };

	// The share of a slide that must show for it to count as in view.
	const SEEN = 0.6;

	function wire( root ) {
		// The elements of this carousel, not those of a carousel inside one of its slides.
		function own( selector ) {
			return Array.from( root.querySelectorAll( selector ) ).filter(
				function ( element ) {
					return element.closest( '[data-corex-carousel]' ) === root;
				}
			);
		}

		const viewport = own( '.corex-carousel__viewport' )[ 0 ];
		const slides = own( '.corex-carousel__slide' );
		if ( ! viewport || ! slides.length ) {
			return;
		}

		const dots = own( '.corex-carousel__dot' );
		let current = 0;

		function behavior() {
			return reduceMotion.matches ? 'auto' : 'smooth';
		}

		// Whether each slide shows at least that share, by index, as the observer last reported them.
		const inView = [];
		// A slide gone to stays the current one until a person scrolls the row themselves: at the end
		// of the row the last slides can be gone to and yet never be the first in view.
		let held = false;

		function mark( index ) {
			current = index;
			dots.forEach( function ( dot, i ) {
				if ( i === index ) {
					dot.setAttribute( 'aria-current', 'true' );
				} else {
					dot.removeAttribute( 'aria-current' );
				}
			} );
		}

		// The edges the slides stand between. The row keeps room at both ends for a focus ring.
		function frame() {
			const box = viewport.getBoundingClientRect();
			const style = window.getComputedStyle( viewport );

			return {
				left: box.left + ( parseFloat( style.paddingLeft ) || 0 ),
				right: box.right - ( parseFloat( style.paddingRight ) || 0 ),
				isRtl: style.direction === 'rtl',
			};
		}

		// Whether all the slides fit, as last measured.
		let isStill = false;

		// Measured whenever the row's size changes, and when a tab or a dialog shows it. A part of a pixel is
		// not a slide. One saved before its sizes keeps its controls (FR-029).
		if (
			root.classList.contains( 'corex-carousel--kit' ) &&
			'ResizeObserver' in window
		) {
			new window.ResizeObserver( function () {
				if ( viewport.getClientRects().length ) {
					isStill = viewport.scrollWidth - viewport.clientWidth <= 1;
					root.classList.toggle( 'is-still', isStill );
				}
			} ).observe( viewport );
		}

		// How far the slide's start edge is from the row's. Only the row scrolls: scrollIntoView would
		// scroll the page and an outer carousel too.
		function go( index ) {
			held = true;
			mark( Math.max( 0, Math.min( slides.length - 1, index ) ) );
			const slide = slides[ current ].getBoundingClientRect();
			const row = frame();
			const distance = row.isRtl
				? slide.right - row.right
				: slide.left - row.left;
			viewport.scrollTo( {
				left: viewport.scrollLeft + distance,
				behavior: behavior(),
			} );
		}

		[ 'wheel', 'touchstart', 'pointerdown', 'keydown', 'focusin' ].forEach(
			function ( type ) {
				viewport.addEventListener(
					type,
					function () {
						held = false;
					},
					{ passive: true }
				);
			}
		);

		// Bring a slide that takes the focus into view, by the shortest way. A browser does so itself, but
		// WordPress's larger view of an image hands the focus back and asks it not to, and the row may have
		// moved, or the visitor gone on to another image, since it opened (spec 149, FR-012).
		viewport.addEventListener( 'focusin', function ( event ) {
			const slide = slides.find( function ( one ) {
				return one.contains( event.target );
			} );
			if ( ! slide ) {
				return;
			}
			const box = slide.getBoundingClientRect();
			const row = frame();
			const distance =
				box.right > row.right
					? box.right - row.right
					: Math.min( 0, box.left - row.left );
			if ( Math.abs( distance ) >= 1 ) {
				viewport.scrollTo( {
					left: viewport.scrollLeft + distance,
					behavior: behavior(),
				} );
			}
		} );

		own( '[data-corex-carousel-prev]' ).forEach( function ( btn ) {
			btn.addEventListener( 'click', function () {
				pause();
				go( current - 1 );
			} );
		} );
		own( '[data-corex-carousel-next]' ).forEach( function ( btn ) {
			btn.addEventListener( 'click', function () {
				pause();
				go( current + 1 );
			} );
		} );
		dots.forEach( function ( dot ) {
			dot.addEventListener( 'click', function () {
				pause();
				go(
					parseInt(
						dot.getAttribute( 'data-corex-carousel-goto' ),
						10
					) || 0
				);
			} );
		} );

		// Mark the dot of the first slide in view.
		if ( 'IntersectionObserver' in window ) {
			const observer = new window.IntersectionObserver(
				function ( entries ) {
					entries.forEach( function ( entry ) {
						inView[ slides.indexOf( entry.target ) ] =
							entry.intersectionRatio >= SEEN;
					} );
					const first = inView.indexOf( true );
					if ( ! held && first !== -1 ) {
						mark( first );
					}
				},
				{ root: viewport, threshold: SEEN }
			);
			slides.forEach( function ( slide ) {
				observer.observe( slide );
			} );
		}

		// Opt-in autoplay — never under reduced motion; pauses on interaction and tab-blur.
		let timer = null;
		const autoplay =
			root.hasAttribute( 'data-corex-carousel-autoplay' ) &&
			! reduceMotion.matches;

		function tick() {
			// Not drawn, in a tab not chosen for one, or with every slide in view: there is no row to scroll.
			if ( isStill || ! viewport.getClientRects().length ) {
				return;
			}
			const last = slides.length - 1;
			go( current >= last || inView[ last ] ? 0 : current + 1 );
		}
		function start() {
			if ( autoplay && ! timer ) {
				timer = window.setInterval( tick, 5000 );
			}
		}
		function pause() {
			if ( timer ) {
				window.clearInterval( timer );
				timer = null;
			}
		}

		if ( autoplay ) {
			root.addEventListener( 'mouseenter', pause );
			root.addEventListener( 'mouseleave', start );
			root.addEventListener( 'focusin', pause );
			root.addEventListener( 'focusout', start );
			document.addEventListener( 'visibilitychange', function () {
				if ( document.hidden ) {
					pause();
				} else {
					start();
				}
			} );
			start();
		}
	}

	function init() {
		document
			.querySelectorAll( '[data-corex-carousel]' )
			.forEach( function ( root ) {
				wire( root );
			} );
	}

	if ( document.readyState !== 'loading' ) {
		init();
	} else {
		document.addEventListener( 'DOMContentLoaded', init );
	}
} )();
