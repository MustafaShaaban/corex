/**
 * What plays inside a dialog, stopped when it closes (spec 136, FR-038): a closed `<dialog>` is not drawn,
 * and what plays in it plays on.
 *
 * A video or a sound is paused. An embedded player is in a frame of another site, which nothing here can
 * tell to stop, so its frame is taken out of the page, which ends it, and put back when the dialog opens
 * again: it then starts from its beginning, as it was first shown. Giving the frame its address again would
 * leave a step in the browser's history for each closing, and one whose address asks to play at once would
 * start again behind the closed dialog.
 *
 * Only a frame known for a player is reset. A captcha, a payment, a booking or a call holds what a person
 * did in it, and a reset would lose that; a map or a page plays nothing. So the question is "is it a
 * player", and a frame nothing is known of is left alone. One that asks for the camera or the microphone is a
 * call, whatever else it asks for and wherever it is. Any other is a player when one of these says so:
 *
 * - WordPress embedded it as a video (`is-type-video`, from the provider's own answer);
 * - it asks for protected media or picture in picture, which only what plays asks for. Asking for
 *   `autoplay` is not enough: Turnstile's captcha does, and so do calls;
 * - its address is on one of the hosts below: WordPress's own video and sound providers, whose sound embeds
 *   say `rich`, and the players people paste most.
 */
const HOSTS = [
	'youtube.com',
	'youtube-nocookie.com',
	'vimeo.com',
	'dailymotion.com',
	'ted.com',
	'videopress.com',
	'video.wordpress.com',
	'wordpress.tv',
	'tiktok.com',
	'spotify.com',
	'soundcloud.com',
	'mixcloud.com',
	'reverbnation.com',
	'pca.st',
	'wistia.com',
	'wistia.net',
	'loom.com',
	'twitch.tv',
];

const PLAYER_PERMISSIONS = [ 'encrypted-media', 'picture-in-picture' ];
const CALL_PERMISSIONS = [ 'camera', 'microphone' ];

/** Where a player's frame was: it holds the frame, which loads nothing in it, until the dialog opens. */
const PLACE = 'template[data-corex-player]';

/** The dialogs of these blocks. One can hold another, which stays closed when the outer one opens. */
const DIALOG = '.corex-modal, .corex-drawer';

/**
 * @param {HTMLIFrameElement} frame A frame.
 * @return {boolean} Whether its address is on one of the hosts, or on a host under one.
 */
function isOnPlayerHost( frame ) {
	let host;
	try {
		( { host } = new URL( frame.src, document.baseURI ) );
	} catch {
		return false;
	}

	return HOSTS.some(
		( player ) => host === player || host.endsWith( `.${ player }` )
	);
}

/**
 * @param {HTMLIFrameElement} frame A frame.
 * @return {boolean} Whether it is a player.
 */
function isPlayer( frame ) {
	const permissions = ( frame.getAttribute( 'allow' ) ?? '' )
		.split( ';' )
		.map( ( permission ) => permission.trim().split( /\s/ )[ 0 ] );

	if ( permissions.some( ( one ) => CALL_PERMISSIONS.includes( one ) ) ) {
		return false;
	}

	return (
		frame.closest( '.wp-block-embed.is-type-video' ) !== null ||
		permissions.some( ( one ) => PLAYER_PERMISSIONS.includes( one ) ) ||
		isOnPlayerHost( frame )
	);
}

/**
 * Stop everything that plays in a dialog, and in the dialogs inside it.
 *
 * @param {HTMLDialogElement} dialog A dialog that closed.
 */
export function stopPlayers( dialog ) {
	dialog
		.querySelectorAll( 'video, audio' )
		.forEach( ( media ) => media.pause() );

	Array.from( dialog.querySelectorAll( 'iframe' ) )
		.filter( isPlayer )
		.forEach( ( frame ) => {
			const place = document.createElement( 'template' );
			place.setAttribute( 'data-corex-player', '' );
			frame.replaceWith( place );
			place.content.append( frame );
		} );
}

/**
 * Put back what `stopPlayers` took out of a dialog, and play again the silent videos that play by
 * themselves: many show no controls, so a visitor could not. Not under reduced motion. What a dialog inside
 * this one holds waits for that one to open.
 *
 * @param {HTMLDialogElement} dialog A dialog that opened.
 */
export function startPlayers( dialog ) {
	const own = ( selector ) =>
		Array.from( dialog.querySelectorAll( selector ) ).filter(
			( element ) => element.closest( DIALOG ) === dialog
		);

	own( PLACE ).forEach( ( place ) =>
		place.replaceWith( ...place.content.childNodes )
	);

	const lessMotion = window.matchMedia?.(
		'(prefers-reduced-motion: reduce)'
	);
	if ( lessMotion?.matches ) {
		return;
	}
	own( 'video[autoplay]' )
		.filter( ( video ) => video.muted && video.paused )
		.forEach( ( video ) => video.play().catch( () => {} ) );
}
