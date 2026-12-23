/**
 * corex/carousel front-end behavior. Progressive enhancement over a native scroll-snap row:
 * without JS the viewport is already swipeable and keyboard-scrollable and every slide is in the
 * DOM. This wires the prev/next arrows and dot buttons, which scroll the carousel's own row and never
 * the page, marks the slides in view, the current one and its dot, and runs opt-in autoplay that pauses on hover /
 * focus / tab-blur and never runs under reduced motion. A slide holds any blocks, a carousel among
 * them, so each carousel wires its own slides and controls and leaves those of a carousel inside it.
 *
 * A carousel with any option of spec 149 (`corex-carousel--kit`) goes from one place its row can stop to the next, with a
 * dot for each (FR-023), opens on the slide the editor chose (FR-022a), and at its ends goes round or says there is no
 * more (FR-025). One whose slides all fit is marked `is-still`: it has no control and does not move (FR-020). One saved
 * before those options has a dot for each slide and arrows that stop at the ends, as it had (FR-029).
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
		const arrows = [
			own( '[data-corex-carousel-prev]' )[ 0 ],
			own( '[data-corex-carousel-next]' )[ 0 ],
		];
		const isNew = root.classList.contains( 'corex-carousel--kit' );
		const isCentred = root.classList.contains( 'corex-carousel--center' );
		const isLoop = root.hasAttribute( 'data-corex-carousel-loop' );
		const opening = Math.max(
			0,
			slides.findIndex( function ( slide ) {
				return slide.classList.contains( 'is-opening' );
			} )
		);
		// The slide gone to, by its place among the items.
		let current = opening;
		// Where the row can stop, from its start: at each slide, up to the one that takes it to its end.
		let stops = slides.map( function () {
			return 0;
		} );

		function behavior() {
			return reduceMotion.matches ? 'auto' : 'smooth';
		}

		// Whether each slide shows at least that share, by index, as the observer last reported them.
		const inView = [];
		// A slide gone to stays the current one until a person scrolls the row themselves: at the end
		// of the row the last slides can be gone to and yet never be the first in view.
		let held = opening > 0;

		// The stop of the current slide: near the end of a row several slides share the last.
		function stop() {
			return Math.min( current, stops.length - 1 );
		}

		function flag( element, name, isOn ) {
			if ( isOn ) {
				element.setAttribute( name, 'true' );
			} else {
				element.removeAttribute( name );
			}
		}

		function mark( index ) {
			current = index;
			slides.forEach( function ( slide, i ) {
				slide.classList.toggle( 'is-current', i === index );
				flag( slide, 'aria-current', i === index );
			} );
			dots.forEach( function ( dot, i ) {
				dot.hidden = i >= stops.length;
				flag( dot, 'aria-current', i === stop() );
			} );
			if ( isNew && ! isLoop && arrows[ 0 ] ) {
				// Never `disabled`, which would lose the focus.
				flag( arrows[ 0 ], 'aria-disabled', stop() === 0 );
				flag(
					arrows[ 1 ],
					'aria-disabled',
					stop() === stops.length - 1
				);
			}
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

		// How far the row has to scroll for a slide to stand where the current one does: its start at the
		// row's, or its middle at the row's.
		function distanceTo( index ) {
			const slide = slides[ index ].getBoundingClientRect();
			const row = frame();
			if ( isCentred ) {
				return ( slide.left + slide.right - row.left - row.right ) / 2;
			}

			return row.isRtl ? slide.right - row.right : slide.left - row.left;
		}

		// 1 where the row scrolls to the right, -1 where it scrolls to the left.
		function sign() {
			return frame().isRtl ? -1 : 1;
		}

		function isDrawn() {
			return viewport.getClientRects().length > 0;
		}

		function measure() {
			const end = viewport.scrollWidth - viewport.clientWidth;
			const way = sign();
			stops = [];
			slides.some( function ( _slide, index ) {
				const place =
					way * ( viewport.scrollLeft + distanceTo( index ) );
				stops.push( Math.max( 0, Math.min( end, place ) ) );

				return place >= end - 1;
			} );
		}

		// Marks the stop nearest to where the row stands.
		function settle() {
			const at = Math.abs( viewport.scrollLeft );
			mark(
				stops.reduce( function ( near, place, index ) {
					return Math.abs( place - at ) <
						Math.abs( stops[ near ] - at )
						? index
						: near;
				}, 0 )
			);
		}

		function scrollRow( distance, how ) {
			viewport.scrollTo( {
				left: viewport.scrollLeft + distance,
				behavior: how || behavior(),
			} );
		}

		// Whether all the slides fit, as last measured. A part of a pixel is not a slide, and the room a
		// centred row keeps at its ends is none.
		let isStill = false;

		function fits() {
			const first = slides[ 0 ].getBoundingClientRect();
			const last = slides[ slides.length - 1 ].getBoundingClientRect();
			const row = frame();

			return (
				viewport.scrollWidth - viewport.clientWidth <= 1 ||
				( isCentred &&
					Math.max( first.right, last.right ) -
						Math.min( first.left, last.left ) <=
						row.right - row.left + 1 )
			);
		}

		// The style sheet opens the row on its slide where the browser can (`scroll-initial-target`). Chromium
		// takes the left for the start of a row read from right to left, so there it is put right.
		let isOpen =
			opening === 0 ||
			( ( isCentred || ! frame().isRtl ) &&
				window.CSS &&
				window.CSS.supports( 'scroll-initial-target', 'nearest' ) );

		// One saved before its options keeps its controls, and a dot for each slide (FR-029).
		function read() {
			if ( ! isNew || ! isDrawn() ) {
				return;
			}
			measure();
			if ( ! isOpen ) {
				isOpen = true;
				scrollRow( distanceTo( opening ), 'instant' );
			}
			if ( held ) {
				mark( current );
			} else {
				settle();
			}
		}

		read();
		mark( current );
		if ( isNew ) {
			viewport.addEventListener(
				'scroll',
				function () {
					if ( ! held ) {
						settle();
					}
				},
				{ passive: true }
			);
		}
		// Read again whenever the row's size or a slide's changes, and when a tab or a dialog shows it.
		if ( isNew && 'ResizeObserver' in window ) {
			const sizes = new window.ResizeObserver( function () {
				if ( isDrawn() ) {
					isStill = fits();
					root.classList.toggle( 'is-still', isStill );
					read();
				}
			} );
			sizes.observe( viewport );
			sizes.observe( slides[ 0 ] );
		}

		// Only the row scrolls: scrollIntoView would scroll the page and an outer carousel too.
		function go( index ) {
			held = true;
			mark( Math.max( 0, Math.min( stops.length - 1, index ) ) );
			scrollRow( distanceTo( current ) );
		}

		// To the stop before or after. Past an end it goes round, or stays.
		function step( by ) {
			const index = stop() + by;
			if ( ! isNew || stops[ index ] !== undefined ) {
				go( index );
			} else if ( isLoop ) {
				go( by < 0 ? stops.length - 1 : 0 );
			}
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
			const index = slides.findIndex( function ( one ) {
				return one.contains( event.target );
			} );
			if ( index === -1 ) {
				return;
			}
			const box = slides[ index ].getBoundingClientRect();
			const row = frame();
			let distance =
				box.right > row.right
					? box.right - row.right
					: Math.min( 0, box.left - row.left );
			if ( Math.abs( distance ) < 1 ) {
				return;
			}
			// A row that stops between two stops snaps back, and the slide with it: on to the stop that shows it.
			if ( isNew && ( isCentred || sign() * distance < 0 ) ) {
				distance = distanceTo( index );
			} else if ( isNew ) {
				const at = Math.abs( viewport.scrollLeft );
				const place = stops.find( function ( one ) {
					return one >= at + Math.abs( distance ) - 1;
				} );
				distance = sign() * ( place - at );
			}
			scrollRow( distance );
		} );

		arrows.forEach( function ( arrow, index ) {
			if ( arrow ) {
				arrow.addEventListener( 'click', function () {
					pause();
					step( index ? 1 : -1 );
				} );
			}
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

		// Mark the slides in view, and, in one saved before its options, the dot of the first.
		if ( 'IntersectionObserver' in window ) {
			const observer = new window.IntersectionObserver(
				function ( entries ) {
					entries.forEach( function ( entry ) {
						const isSeen = entry.intersectionRatio >= SEEN;
						inView[ slides.indexOf( entry.target ) ] = isSeen;
						entry.target.classList.toggle( 'is-in-view', isSeen );
					} );
					const first = inView.indexOf( true );
					if ( ! isNew && ! held && first !== -1 ) {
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
			if ( isStill || ! isDrawn() ) {
				return;
			}
			const isLast =
				stop() === stops.length - 1 ||
				( ! isNew && inView[ slides.length - 1 ] );
			go( isLast ? 0 : stop() + 1 );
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
