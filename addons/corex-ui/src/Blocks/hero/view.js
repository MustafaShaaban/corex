/**
 * The hero's background video on the page (spec 136 slice 9b, User Story 7 criteria 13 and 14; FR-055; design D-3).
 * `HeroVideo` loads this script, and its style sheet `view.scss`, only where a hero has a video.
 *
 * The page is printed with the poster, a picture, and the video's addresses as data. The video is added over the
 * poster, silent and repeating, the first time every one of these holds: the page has loaded, the hero is in view,
 * the visitor asks for no less motion, and the connection is neither slow nor set to save data. It shows from its
 * first frame on, and its Pause button with it. Where it cannot play, the poster stays, with no button.
 *
 * It is held, the button still saying Pause, while nobody can see it: the hero scrolled out of view, in a dialog that
 * is closed or fading out, a hidden tab or a slide beside the one shown, or the page in the background. It is stopped,
 * the button saying Play, by a person, or by something else that paused it in sight; then only Play starts it.
 *
 * It has no `autoplay`, so a dialog that opens (`../shared/players.js`) leaves it to this script.
 */
import './view.scss';

import { __ } from '@wordpress/i18n';
import { playPauseButton } from '../shared/play-pause';

/** What the browser says of a connection too slow for a video (`navigator.connection.effectiveType`). */
const SLOW = [ 'slow-2g', '2g', '3g' ];

/** The share of the hero that is in view for it to count. A slide beside the one shown touches the edge, with none. */
const IN_VIEW = 0.01;

/** Marks a hero whose video this script answers for. */
const WIRED = 'data-corex-hero-video';

const isConnectionFit = () => {
	const { saveData, effectiveType } = window.navigator.connection ?? {};

	return ! saveData && ! SLOW.includes( effectiveType );
};

/**
 * @param {Array<[string, string]>} sources The type and the address of each format, the first choice first.
 * @return {HTMLVideoElement} The video. It asks for nothing until it is in the page.
 */
function silentVideo( sources ) {
	const video = document.createElement( 'video' );
	video.className = 'corex-hero__video';
	video.muted = true;
	video.loop = true;
	video.playsInline = true;
	video.setAttribute( 'aria-hidden', 'true' );
	sources.forEach( ( [ type, src ] ) =>
		video.append(
			Object.assign( document.createElement( 'source' ), { src, type } )
		)
	);

	return video;
}

/**
 * Waits until a frame of the video has been painted, which is later than the browser says that it plays. Until then
 * it is one pixel large (`view.scss`).
 *
 * @param {HTMLVideoElement} video A video that plays.
 * @param {() => void}       then  Called once a frame has been painted.
 */
function whenPainted( video, then ) {
	const afterPaint = () =>
		window.requestAnimationFrame( () =>
			window.requestAnimationFrame( then )
		);
	if ( 'requestVideoFrameCallback' in video ) {
		video.requestVideoFrameCallback( afterPaint );
	} else {
		afterPaint();
	}
}

/**
 * @param {HTMLElement} root A hero.
 * @return {HTMLDialogElement[]} The dialogs it is in, one inside another.
 */
function dialogsAround( root ) {
	const dialogs = [];
	for (
		let dialog = root.closest( 'dialog' );
		dialog;
		dialog = dialog.parentElement.closest( 'dialog' )
	) {
		dialogs.push( dialog );
	}

	return dialogs;
}

/**
 * Gives the hero the focus, so that it does not fall to the start of the page when the button that has it goes.
 *
 * @param {HTMLElement} root A hero.
 */
function takeFocus( root ) {
	root.tabIndex = -1;
	root.addEventListener( 'blur', () => root.removeAttribute( 'tabindex' ), {
		once: true,
	} );
	root.focus( { preventScroll: true } );
}

/**
 * @param {HTMLElement}             root    A hero.
 * @param {Array<[string, string]>} sources Its video.
 */
function playBehind( root, sources ) {
	const frame = root.querySelector(
		':scope > .corex-hero__split > .corex-hero__media'
	);
	const place = frame ?? root;
	const dialogs = dialogsAround( root );
	const lessMotion = window.matchMedia( '(prefers-reduced-motion: reduce)' );
	const button = playPauseButton( {
		names: {
			pause: __( 'Pause background video', 'corex' ),
			play: __( 'Play background video', 'corex' ),
		},
		onPress: () => setStopped( ! isStopped ),
	} );
	button.element.classList.add( 'corex-hero__toggle' );

	let video = null;
	let isInView = false;
	let isStopped = false;
	let hasPlayed = false;
	let isPainted = false;
	let hasFailed = false;

	const isWanted = () =>
		isInView &&
		! isStopped &&
		! hasFailed &&
		! document.hidden &&
		dialogs.every( ( dialog ) => dialog.hasAttribute( 'open' ) ) &&
		! lessMotion.matches;

	function add() {
		video = silentVideo( sources );
		video.addEventListener( 'playing', show );
		video.addEventListener( 'pause', () => {
			// Not held and not stopped here: the browser did, or a script of the site's. One that hides what holds
			// the hero can pause it too, before the observer says so.
			const isDrawn = place.getClientRects().length > 0;
			if ( hasPlayed && video.paused && isDrawn && isWanted() ) {
				setStopped( true );
			}
		} );
		video.addEventListener( 'error', giveUp );
		// The browser tries each in turn, and says so of each that fails.
		video.lastElementChild.addEventListener( 'error', giveUp );
		if ( frame ) {
			frame.append( video );
		} else {
			root.querySelector(
				':scope > :is(.corex-hero__scrim, .corex-hero__inner)'
			).before( video );
		}
	}

	function follow() {
		if ( ! isWanted() ) {
			video?.pause();
			return;
		}
		if ( ! video && isConnectionFit() ) {
			add();
		}
		if ( video?.paused ) {
			video.play().catch( ( { name } ) => {
				// Held before it began: it is asked again when it may play.
				if ( name === 'AbortError' ) {
					return;
				}
				if ( hasPlayed ) {
					setStopped( true );
				} else {
					giveUp();
				}
			} );
		}
	}

	function show() {
		if ( ! hasPlayed ) {
			hasPlayed = true;
			whenPainted( video, () => {
				isPainted = true;
				draw();
			} );
		}
		follow();
	}

	/** The video and its button, or, under reduced motion, the poster alone. */
	function draw() {
		const isShown = isPainted && ! hasFailed && ! lessMotion.matches;
		video?.classList.toggle( 'is-shown', isShown );
		if ( isShown ) {
			place.append( button.element );
			return;
		}
		if ( button.element === root.ownerDocument.activeElement ) {
			takeFocus( root );
		}
		button.element.remove();
	}

	function setStopped( value ) {
		isStopped = value;
		button.show( ! isStopped );
		follow();
	}

	function giveUp() {
		hasFailed = true;
		video.remove();
		draw();
	}

	button.show( true );
	document.addEventListener( 'visibilitychange', follow );
	lessMotion.addEventListener( 'change', () => {
		draw();
		follow();
	} );
	// The observer says nothing of a dialog that fades out, or opens again before the fade ends.
	const dialogState = new window.MutationObserver( follow );
	dialogs.forEach( ( dialog ) =>
		dialogState.observe( dialog, { attributeFilter: [ 'open' ] } )
	);
	new window.IntersectionObserver(
		( entries ) => {
			isInView = entries.at( -1 ).intersectionRatio >= IN_VIEW;
			follow();
		},
		{ threshold: IN_VIEW }
	).observe( place );
}

function init() {
	document.querySelectorAll( '.corex-hero' ).forEach( ( root ) => {
		const { corexHeroWebm: webm, corexHeroMp4: mp4 } = root.dataset;
		const sources = [
			[ 'video/webm', webm ],
			[ 'video/mp4', mp4 ],
		].filter( ( [ , address ] ) => address );
		// A page can load the script twice.
		if ( sources.length > 0 && ! root.hasAttribute( WIRED ) ) {
			root.setAttribute( WIRED, '' );
			playBehind( root, sources );
		}
	} );
}

if ( document.readyState === 'complete' ) {
	init();
} else {
	window.addEventListener( 'load', init, { once: true } );
}
