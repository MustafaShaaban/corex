/**
 * How a carousel's row goes to a slide (spec 149, FR-080 to FR-082; design 149-D1): over the time and by the curve a theme
 * sets, which the browser's own smooth scroll does not take.
 *
 * The row itself scrolls, a step for each frame, so whatever reads where it stands reads the truth on the way too: the
 * slides in view, the dots, a press before it is there, a finger. It does not snap until it is there.
 */
import { millisecondsOf, settingsOf } from '../shared/motion';

/** CoreX's own values, where a theme sets none, or one that cannot be read. */
const DURATION = 320;
const EASING = 'cubic-bezier(0.2, 0, 0, 1)';

/** Whether the browser can read a curve. One that cannot scrolls smoothly in its own way. */
export const canGlide = () => 'KeyframeEffect' in window;

/**
 * The browser's own reading of a CSS easing. The animation it is read from plays nothing.
 *
 * @param {string} easing   A CSS easing. One the browser cannot read is CoreX's own.
 * @param {number} duration The movement's milliseconds.
 * @return {(elapsed: number) => number} The share of the way at a time.
 */
function shareOver( easing, duration ) {
	const effectOf = ( curve ) =>
		new window.KeyframeEffect( null, null, {
			duration,
			easing: curve,
			fill: 'both',
		} );
	let effect;
	try {
		effect = effectOf( easing || EASING );
	} catch {
		effect = effectOf( EASING );
	}
	const clock = new window.Animation( effect );

	return ( elapsed ) => {
		clock.currentTime = elapsed;

		return effect.getComputedTiming().progress;
	};
}

/**
 * @param {Element} root     The carousel, whose properties say how it moves.
 * @param {Element} row      What scrolls.
 * @param {number}  distance How far, in the pixels of `scrollLeft`.
 * @return {{isOn: () => boolean, leave: () => void, finish: () => void}} Whether it is still on its way, a way to end it
 *         where it stands, for a movement that takes its place, and one to end it where it was going.
 */
export function glide( root, row, distance ) {
	const setting = settingsOf( window.getComputedStyle( root ), 'carousel' );
	const duration = millisecondsOf( setting( 'slide-duration' ), DURATION );
	const shareAt = shareOver( setting( 'slide-easing' ), duration );
	const from = row.scrollLeft;
	const start = window.performance.now();
	let frame = null;

	const goTo = ( share ) =>
		row.scrollTo( { left: from + distance * share, behavior: 'instant' } );

	function leave() {
		window.cancelAnimationFrame( frame );
		frame = null;
		row.style.scrollSnapType = '';
	}

	function finish() {
		if ( frame !== null ) {
			goTo( 1 );
			leave();
		}
	}

	function step() {
		const elapsed = window.performance.now() - start;
		if ( elapsed >= duration ) {
			finish();
		} else {
			goTo( shareAt( elapsed ) );
			frame = window.requestAnimationFrame( step );
		}
	}

	row.style.scrollSnapType = 'none';
	frame = window.requestAnimationFrame( step );

	return { isOn: () => frame !== null, leave, finish };
}
