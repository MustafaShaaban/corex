/**
 * A carousel that advances by itself, and its Pause button (spec 149, FR-024, FR-029; design 149-D1).
 *
 * After the set seconds the next slide is shown. The movement is:
 *
 * - held, the button still saying Pause, while the pointer or the focus is on what `area` holds, a video or a sound in it
 *   is heard (on a phone a tap on its controls gives it no focus), a dialog lies over the page (WordPress's larger view of
 *   an image, say), the page is hidden or the carousel is not drawn. Released, a full interval starts again. The button
 *   itself holds nothing, or Play would look broken to whoever pressed it;
 * - stopped, the button saying Play, by Pause and by whatever calls `stop()`, until Play is pressed;
 * - never there under reduced motion, where the style sheet leaves the button out.
 */
import { __ } from '@wordpress/i18n';
import { playPauseButton } from '../shared/play-pause';

const PLAYERS = 'video, audio';
const DIALOGS = 'dialog[open], [role="dialog"][aria-modal="true"]';

/**
 * @param {Object}         options
 * @param {Element}        options.root         The carousel.
 * @param {Element}        options.area         What the pointer and the focus hold it on.
 * @param {MediaQueryList} options.reduceMotion Whether the visitor asked for less motion.
 * @param {number}         options.seconds      How long each slide stays.
 * @param {() => boolean}  options.isDrawn      Whether the row is drawn: in a tab not chosen it is not.
 * @param {() => void}     options.next         Shows the next slide.
 * @return {{element: HTMLButtonElement, stop: () => void}} The Pause button, to be put in the page, and a way to stop the
 *         movement for a person who chose a slide.
 */
export function advance( {
	root,
	area,
	reduceMotion,
	seconds,
	isDrawn,
	next,
} ) {
	const button = playPauseButton( {
		names: {
			pause: __( 'Pause the slides', 'corex' ),
			play: __( 'Play the slides', 'corex' ),
		},
		onPress: () => setStopped( ! stopped ),
	} );
	let stopped = false;
	let pointed = null;
	let holding = false;
	let timer;

	const holds = ( element ) =>
		area.contains( element ) && ! button.element.contains( element );
	// A tap or a click gives the focus too, with no ring, and leaves it there. In
	// a player it means that someone watches.
	const holdsFocus = ( element ) =>
		holds( element ) &&
		( element.matches( ':focus-visible' ) ||
			element.matches( 'iframe, video, audio' ) );
	// A video without sound is a background, and holds nothing.
	const isHeard = ( player ) =>
		! player.paused && ! player.ended && ! player.muted;
	// Closed, a dialog may keep its box.
	const isShown = ( element ) =>
		element.checkVisibility
			? element.checkVisibility( {
					visibilityProperty: true,
					opacityProperty: true,
				} )
			: element.getClientRects().length > 0;

	const isHeld = () =>
		holds( pointed ) ||
		holdsFocus( root.ownerDocument.activeElement ) ||
		Array.from( area.querySelectorAll( PLAYERS ) ).some( isHeard ) ||
		document.hidden ||
		! isDrawn() ||
		Array.from( document.querySelectorAll( DIALOGS ) ).some(
			( dialog ) => isShown( dialog ) && ! dialog.contains( root )
		);

	function startInterval() {
		window.clearTimeout( timer );
		holding = isHeld();
		if ( ! stopped ) {
			// Asked again when the time is up: not all that holds it says when it begins or ends.
			timer = window.setTimeout( () => {
				if ( ! reduceMotion.matches && ! isHeld() ) {
					next();
				}
				startInterval();
			}, seconds * 1000 );
		}
	}

	function followHold() {
		if ( isHeld() !== holding ) {
			startInterval();
		}
	}

	function setStopped( value ) {
		stopped = value;
		button.show( ! stopped );
		// The style sheet keeps room for the word it does not show, so a press moves nothing.
		button.element.dataset.corexCarouselWord = stopped
			? __( 'Pause', 'corex' )
			: __( 'Play', 'corex' );
		startInterval();
	}

	// A finger leaves after each touch, so a tap holds nothing for good.
	root.addEventListener( 'pointerover', ( event ) => {
		pointed = event.target;
		followHold();
	} );
	root.addEventListener( 'pointerleave', () => {
		pointed = null;
		followHold();
	} );
	root.addEventListener( 'focusout', followHold );
	document.addEventListener( 'focusin', followHold );
	// A player's events do not bubble.
	[ 'play', 'pause', 'ended', 'volumechange' ].forEach( ( type ) =>
		area.addEventListener( type, followHold, true )
	);
	document.addEventListener( 'visibilitychange', followHold );

	button.element.classList.add( 'corex-carousel__pause' );
	setStopped( false );

	return { element: button.element, stop: () => setStopped( true ) };
}
