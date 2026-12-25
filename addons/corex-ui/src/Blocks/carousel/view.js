/**
 * corex/carousel front-end behavior. Progressive enhancement over a native scroll-snap row:
 * without JS the viewport is already swipeable and keyboard-scrollable and every slide is in the
 * DOM. This wires the prev/next arrows and dot buttons, which scroll the carousel's own row and never
 * the page, marks the slides in view, the current one and its dot, and advances one an editor asked it of (`./advance`).
 * A slide holds any blocks, a carousel among them, so each carousel wires its own slides and controls and leaves those of a
 * carousel inside it.
 *
 * A carousel with any option of spec 149 (`corex-carousel--kit`) goes from one place its row can stop to the next, with a
 * dot for each (FR-023), opens on the slide the editor chose (FR-022a), and at its ends goes round or says there is no
 * more (FR-025). It moves as the theme says (`./glide`), says at which ends slides are hidden, where it may fade (FR-026),
 * and brings what takes the focus clear of a fade and of an arrow. One whose slides all fit is marked `is-still`: it has no
 * control and does not move (FR-020). One saved before those options has a dot for each slide and arrows that stop at the
 * ends, as it had (FR-029).
 * Loaded only where the block renders (viewScript).
 */
import { advance } from './advance';
import { canGlide, glide } from './glide';

( function () {
	const reduceMotion = window.matchMedia
		? window.matchMedia( '(prefers-reduced-motion: reduce)' )
		: { matches: false };

	// The seconds each slide stays in a carousel saved before it could set them.
	const SECONDS = 5;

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
		const hasSideArrows = root.classList.contains(
			'corex-carousel--sides'
		);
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
		// Whether the row moves next by a person's own hand, wheel or key.
		let isByHand = false;
		// The row's movement to a slide, while there is one.
		let movement = null;
		// The carousel's advancing by itself, where it does.
		let advancing = null;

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

		// The edges the slides stand between, and how much a fade covers at the row's start and at its end. The row
		// keeps room at both ends for a focus ring.
		function frame() {
			const box = viewport.getBoundingClientRect();
			const style = window.getComputedStyle( viewport );
			const px = function ( name ) {
				return parseFloat( style.getPropertyValue( name ) ) || 0;
			};

			return {
				left: box.left + px( 'padding-left' ),
				right: box.right - px( 'padding-right' ),
				isRtl: style.direction === 'rtl',
				// `style.scss` says them there, where a length can be read and nothing scrolls by it.
				before: px( 'scroll-padding-top' ),
				after: px( 'scroll-padding-bottom' ),
			};
		}

		// How far the row has to scroll for a slide to stand where the current one does: its start at the
		// row's, clear of a fade, or its middle at the row's.
		function distanceTo( index ) {
			const slide = slides[ index ].getBoundingClientRect();
			const row = frame();
			if ( isCentred ) {
				return ( slide.left + slide.right - row.left - row.right ) / 2;
			}

			// One as wide as the row has no room to be clear of it.
			const clear = Math.max(
				0,
				Math.min(
					row.before,
					row.right - row.left - ( slide.right - slide.left )
				)
			);

			return row.isRtl
				? slide.right - row.right + clear
				: slide.left - row.left - clear;
		}

		// 1 where the row scrolls to the right, -1 where it scrolls to the left.
		function sign() {
			return frame().isRtl ? -1 : 1;
		}

		function isDrawn() {
			return viewport.getClientRects().length > 0;
		}

		// How far the row can scroll.
		function length() {
			return viewport.scrollWidth - viewport.clientWidth;
		}

		// Says at which ends slides are hidden, for the fade. A part of a pixel is none.
		function showMore() {
			const at = Math.abs( viewport.scrollLeft );
			root.classList.toggle( 'has-more-before', at > 1 );
			root.classList.toggle( 'has-more-after', at < length() - 1 );
		}

		function measure() {
			const end = length();
			const way = sign();
			stops = [];
			slides.some( function ( _slide, index ) {
				const place =
					way * ( viewport.scrollLeft + distanceTo( index ) );
				stops.push( Math.max( 0, Math.min( end, place ) ) );

				return place >= end - 1;
			} );
		}

		// The stop nearest to where the row stands.
		function nearest() {
			const at = Math.abs( viewport.scrollLeft );

			return stops.reduce( function ( near, place, index ) {
				return Math.abs( place - at ) < Math.abs( stops[ near ] - at )
					? index
					: near;
			}, 0 );
		}

		function settle() {
			mark( nearest() );
		}

		// Whether the row stands at the stop of the current slide. Right to left, Chromium rests a whole pixel off
		// the last one where the widths have parts of a pixel.
		function isAtStop() {
			return (
				Math.abs( Math.abs( viewport.scrollLeft ) - stops[ stop() ] ) <
				2
			);
		}

		function scrollRow( distance, how ) {
			viewport.scrollTo( {
				left: viewport.scrollLeft + distance,
				behavior: how || behavior(),
			} );
		}

		// Moves the row by the theme's time and curve. From where it stands, if it is on its way elsewhere.
		function moveRow( distance ) {
			if ( ! isNew || reduceMotion.matches || ! canGlide() ) {
				scrollRow( distance );
				return;
			}
			if ( movement ) {
				movement.leave();
			}
			movement = glide( root, viewport, distance );
		}

		// Whether all the slides fit, as last measured. A part of a pixel is not a slide, and the room a
		// centred row keeps at its ends is none.
		let isStill = false;

		function fits() {
			const first = slides[ 0 ].getBoundingClientRect();
			const last = slides[ slides.length - 1 ].getBoundingClientRect();
			const row = frame();

			return (
				length() <= 1 ||
				( isCentred &&
					Math.max( first.right, last.right ) -
						Math.min( first.left, last.left ) <=
						row.right - row.left + 1 )
			);
		}

		function isMoving() {
			return movement !== null && movement.isOn();
		}

		// Puts the row where the slide gone to stands, if it is not there: not every browser opens a row on its
		// slide (`scroll-initial-target`), or keeps it there as the width changes. A movement on its way there
		// goes on.
		function hold( hasMoved ) {
			if ( isMoving() && ! hasMoved ) {
				return;
			}
			if ( movement ) {
				movement.finish();
			}
			if ( ! isAtStop() ) {
				scrollRow( distanceTo( current ), 'instant' );
			}
		}

		// One saved before its options keeps its controls, and a dot for each slide (FR-029).
		function read() {
			if ( ! isNew || ! isDrawn() ) {
				return;
			}
			const before = stops[ stop() ];
			measure();
			// The dots the page left out are now the ones this leaves out.
			dots.forEach( function ( dot ) {
				dot.removeAttribute( 'data-corex-carousel-past' );
			} );
			if ( held ) {
				hold( stops[ stop() ] !== before );
				mark( current );
			} else {
				settle();
			}
			showMore();
		}

		read();
		mark( current );
		if ( isNew ) {
			viewport.addEventListener(
				'scroll',
				function () {
					// A tap ends a movement where it was going, and that is no wish to move the row.
					if ( isByHand && advancing && ! isAtStop() ) {
						advancing.stop();
					}
					// The browser itself moves the row to a slide that a link names, and it stays there. A few pixels are no
					// other slide: Chromium may place the opening one so, right to left.
					if ( held && canGlide() && ! isMoving() ) {
						measure();
						held = nearest() === stop();
					}
					if ( ! held ) {
						settle();
					}
					showMore();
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
			isByHand = false;
			mark( Math.max( 0, Math.min( stops.length - 1, index ) ) );
			moveRow( distanceTo( current ) );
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
						// The focus moves the row too, and is no wish to move it.
						isByHand = type !== 'focusin';
						if ( movement ) {
							movement.finish();
						}
					},
					{ passive: true }
				);
			}
		);

		// How much an arrow that a theme lays over the slides covers at the row's start and at its end (FR-023a).
		function underArrows( row ) {
			return arrows.map( function ( arrow, index ) {
				const box =
					arrow && hasSideArrows && arrow.getBoundingClientRect();
				if ( ! box || ! box.width ) {
					return 0;
				}

				return Math.max(
					0,
					( index === 0 ) === row.isRtl
						? row.right - box.left
						: box.right - row.left
				);
			} );
		}

		// Brings a slide that takes the focus to the nearest stop where it stands whole, clear of a fade and of an arrow
		// (WCAG 2.4.11). At its two ends the row fades nothing on that side, and can go no further from an arrow. A slide
		// that is whole nowhere goes to its own stop, and what it holds is not faded.
		function showFocused( index ) {
			const box = slides[ index ].getBoundingClientRect();
			const row = frame();
			const at = Math.abs( viewport.scrollLeft );
			const end = length();
			const [ first, last ] = underArrows( row );
			const start =
				at +
				( row.isRtl ? row.right - box.right : box.left - row.left );
			const isWhole = function ( place ) {
				const before = place > 1 ? Math.max( row.before, first ) : 0;
				const after = place < end - 1 ? Math.max( row.after, last ) : 0;

				return (
					start - place >= before - 1 &&
					start + box.right - box.left - place <=
						row.right - row.left - after + 1
				);
			};
			if ( isWhole( at ) ) {
				return;
			}
			const ownPlace = Math.max(
				0,
				Math.min( end, at + sign() * distanceTo( index ) )
			);
			const place = ( isCentred ? [] : stops )
				.filter( isWhole )
				.reduce( function ( near, one ) {
					return near === undefined ||
						Math.abs( one - at ) < Math.abs( near - at )
						? one
						: near;
				}, undefined );
			const to = place === undefined ? ownPlace : place;
			root.classList.toggle( 'is-unfaded', ! isWhole( to ) );
			if ( Math.abs( to - at ) >= 1 ) {
				// Not the browser's smooth scroll, which WebKit ends as it gives the focus.
				moveRow( sign() * ( to - at ) );
			}
		}

		let isPressed = false;
		viewport.addEventListener( 'pointerdown', function () {
			isPressed = true;
		} );
		[ 'pointerup', 'pointercancel' ].forEach( function ( type ) {
			document.addEventListener( type, function () {
				isPressed = false;
			} );
		} );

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
			if ( isNew ) {
				// A press gives the focus too, and would miss what it is on if the row moved from under it.
				if ( ! isPressed ) {
					showFocused( index );
				}
				return;
			}
			const box = slides[ index ].getBoundingClientRect();
			const row = frame();
			const distance =
				box.right > row.right
					? box.right - row.right
					: Math.min( 0, box.left - row.left );
			if ( Math.abs( distance ) >= 1 ) {
				scrollRow( distance );
			}
		} );
		viewport.addEventListener( 'focusout', function () {
			root.classList.remove( 'is-unfaded' );
		} );

		// A person chose a slide: the carousel leaves them there. One saved before its options goes on, as it did.
		function choose() {
			if ( isNew && advancing ) {
				advancing.stop();
			}
		}

		arrows.forEach( function ( arrow, index ) {
			if ( arrow ) {
				arrow.addEventListener( 'click', function () {
					choose();
					step( index ? 1 : -1 );
				} );
			}
		} );
		dots.forEach( function ( dot ) {
			dot.addEventListener( 'click', function () {
				choose();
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

		// With every slide in view there is nothing to go to.
		function next() {
			if ( isStill ) {
				return;
			}
			const isLast =
				stop() === stops.length - 1 ||
				( ! isNew && inView[ slides.length - 1 ] );
			go( isLast ? 0 : stop() + 1 );
		}

		if ( root.hasAttribute( 'data-corex-carousel-autoplay' ) ) {
			advancing = advance( {
				root,
				// One saved before its options was held by the pointer and the focus on its controls too.
				area: isNew ? viewport : root,
				reduceMotion,
				seconds:
					Number(
						root.getAttribute( 'data-corex-carousel-autoplay' )
					) || SECONDS,
				isDrawn,
				next,
			} );
			// In the place of the button the page printed, so nothing moves.
			const printed = own( '.corex-carousel__pause' )[ 0 ];
			const controls = own( '.corex-carousel__controls' )[ 0 ];
			if ( printed ) {
				printed.replaceWith( advancing.element );
			} else if ( controls ) {
				controls.append( advancing.element );
			}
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
