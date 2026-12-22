/**
 * Tabs that advance by themselves (spec 136 slice 6b, User Story 5 criterion 9; FR-035; design D-1).
 *
 * After the set seconds the next tab is chosen, the first after the last. The movement is:
 *
 * - held, the button still saying Pause, while the pointer or the focus is inside the block, the page is
 *   hidden, or the block is not drawn (in a tab not chosen, or a closed answer). Released, a full
 *   interval starts again. The focus on the button itself holds nothing, or Play would never play for a
 *   keyboard;
 * - stopped, the button saying Play, by Pause and by a person choosing a tab, until Play is pressed;
 * - not there at all, with no button and no timer, below the breakpoint and under reduced motion. Both
 *   are followed while the page is open, and what a person had stopped stays stopped.
 */
import { __ } from '@wordpress/i18n';
import { playPauseButton } from '../shared/play-pause';

/**
 * @param {Object}         options
 * @param {Element}        options.root    The tabs block.
 * @param {Element}        options.bar     Its row of tabs, where the button goes, first.
 * @param {MediaQueryList} options.media   At and above the breakpoint.
 * @param {number}         options.seconds How long each tab stays.
 * @param {() => void}     options.next    Chooses the next tab.
 * @return {{stop: () => void}} A way to stop it for a person who chose a tab.
 */
export function advance( { root, bar, media, seconds, next } ) {
	const lessMotion = window.matchMedia( '(prefers-reduced-motion: reduce)' );
	const button = playPauseButton( {
		names: {
			pause: __( 'Pause the tabs', 'corex' ),
			play: __( 'Play the tabs', 'corex' ),
		},
		onPress: () => setStopped( ! stopped ),
	} );
	let stopped = false;
	let pointerInside = false;
	let holding = false;
	let timer;

	const isDrawn = () =>
		root.checkVisibility
			? root.checkVisibility()
			: root.getClientRects().length > 0;

	function isHeld() {
		const focused = root.ownerDocument.activeElement;

		return (
			pointerInside ||
			document.hidden ||
			( focused !== button.element && root.contains( focused ) ) ||
			! isDrawn()
		);
	}

	const isAble = () => media.matches && ! lessMotion.matches;

	function startInterval() {
		window.clearTimeout( timer );
		holding = isHeld();
		if ( isAble() && ! stopped && ! holding ) {
			// Asked again when the time is up: the focus can enter a frame and no event say so.
			timer = window.setTimeout( () => {
				if ( ! isHeld() ) {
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

	function draw() {
		if ( ! isAble() ) {
			button.element.remove();
		} else if ( ! button.element.isConnected ) {
			bar.prepend( button.element );
		}
		startInterval();
	}

	function setStopped( value ) {
		stopped = value;
		button.show( ! stopped );
		startInterval();
	}

	// A finger enters and leaves with each touch, so a tap on Play does not hold what it started.
	[ 'pointerenter', 'pointerleave' ].forEach( ( type ) =>
		root.addEventListener( type, () => {
			pointerInside = type === 'pointerenter';
			followHold();
		} )
	);
	root.addEventListener( 'focusout', followHold );
	document.addEventListener( 'focusin', followHold );
	document.addEventListener( 'visibilitychange', followHold );
	// The focus going into an embedded frame, and out of it, is the window losing it and taking it back.
	window.addEventListener( 'blur', followHold );
	window.addEventListener( 'focus', followHold );
	// A closed <details> keeps the size of what it holds. The event does not bubble.
	document.addEventListener( 'toggle', followHold, true );
	if ( 'ResizeObserver' in window ) {
		new window.ResizeObserver( followHold ).observe( root );
	}
	media.addEventListener( 'change', draw );
	lessMotion.addEventListener( 'change', draw );

	button.show( true );
	draw();

	return { stop: () => setStopped( true ) };
}
