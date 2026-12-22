/**
 * Jest: what stops when a dialog closes (spec 136 slice 8a, User Story 6 criterion 6; FR-038): every video
 * and sound is paused, and the frame of an embedded player is taken out, to be put back when the dialog
 * opens. No other frame is touched. A real browser's history and sound are in `tests/e2e/dialogs.spec.js`.
 */
import { startPlayers, stopPlayers } from './players';

const EMBED = ( type, src ) =>
	`<figure class="wp-block-embed is-type-${ type }"><div class="wp-block-embed__wrapper"><iframe src="${ src }"></iframe></div></figure>`;

/** Frames that play. */
const PLAYERS = {
	'a YouTube embed': EMBED( 'video', 'https://www.youtube.com/embed/x' ),
	'a player of a provider not on the list, embedded by WordPress as a video':
		EMBED( 'video', 'https://player.example.test/x' ),
	'a Spotify embed, which WordPress calls rich': EMBED(
		'rich',
		'https://open.spotify.com/embed/track/x'
	),
	'a SoundCloud frame in Custom HTML':
		'<iframe src="//w.soundcloud.com/player/?url=x" allow="autoplay"></iframe>',
	'a player on a host of its own that asks for protected media':
		'<iframe src="https://media.example.test/x" allow="accelerometer; encrypted-media *"></iframe>',
	'a player on a host of its own that asks for picture in picture':
		'<iframe src="https://media.example.test/x" allow="autoplay;picture-in-picture"></iframe>',
};

/** Frames that hold something a person made, or paid for, or that play nothing. */
const OTHERS = {
	reCAPTCHA:
		'<iframe src="https://www.google.com/recaptcha/api2/anchor?k=x" allow="private-token"></iframe>',
	'Turnstile, which asks for autoplay':
		'<iframe src="https://challenges.cloudflare.com/x" allow="cross-origin-isolated; fullscreen; autoplay"></iframe>',
	'a map':
		'<iframe src="https://www.google.com/maps/embed?pb=youtube.com" allowfullscreen></iframe>',
	'a payment':
		'<iframe src="https://js.stripe.com/v3/elements" allow="payment *; publickey-credentials-get *"></iframe>',
	'a booking': '<iframe src="https://calendly.com/x"></iframe>',
	'a call':
		'<iframe src="https://meet.example.test/x" allow="camera; microphone; autoplay"></iframe>',
	'a call that asks for what a player asks for':
		'<iframe src="https://meet.example.test/x" allow="camera; encrypted-media; picture-in-picture"></iframe>',
	'a call on a player’s host':
		'<iframe src="https://www.twitch.tv/x" allow="microphone *; autoplay"></iframe>',
	'a call WordPress embedded as a video': EMBED(
		'is-type-video',
		'https://meet.example.test/x" allow="microphone'
	),
	'a host whose name only ends like a player’s':
		'<iframe src="https://notyoutube.com/embed/x"></iframe>',
	'a post embedded by WordPress': EMBED(
		'wp-embed',
		'https://blog.example.test/post/embed/'
	),
	'a frame with no address': '<iframe></iframe>',
};

let pause;
let play;

function dialogWith( body ) {
	document.body.innerHTML = `<dialog class="corex-modal"><div class="corex-modal__body">${ body }</div></dialog>`;

	return document.querySelector( 'dialog' );
}

beforeEach( () => {
	pause = jest
		.spyOn( window.HTMLMediaElement.prototype, 'pause' )
		.mockImplementation( () => {} );
	play = jest
		.spyOn( window.HTMLMediaElement.prototype, 'play' )
		.mockImplementation( () => Promise.resolve() );
} );

afterEach( () => {
	jest.restoreAllMocks();
} );

describe( 'FR-038: closing a dialog', () => {
	it( 'pauses every video and every sound in it', () => {
		const dialog = dialogWith(
			'<video src="/a.mp4"></video><details><audio src="/a.mp3"></audio></details>'
		);

		stopPlayers( dialog );

		expect( pause.mock.contexts ).toEqual( [
			dialog.querySelector( 'video' ),
			dialog.querySelector( 'audio' ),
		] );
	} );

	it.each( Object.entries( PLAYERS ) )(
		'takes out %s, and puts the same frame back where it was when the dialog opens',
		( _name, markup ) => {
			const dialog = dialogWith( `<p>Before</p>${ markup }<p>After</p>` );
			const frame = dialog.querySelector( 'iframe' );
			const before = dialog.innerHTML;

			stopPlayers( dialog );
			expect( dialog.querySelector( 'iframe' ) ).toBeNull();

			startPlayers( dialog );
			expect( dialog.querySelector( 'iframe' ) ).toBe( frame );
			expect( dialog.innerHTML ).toBe( before );
		}
	);

	it.each( Object.entries( OTHERS ) )(
		'leaves %s as it is',
		( _name, markup ) => {
			const dialog = dialogWith( markup );
			const before = dialog.innerHTML;

			stopPlayers( dialog );

			expect( dialog.innerHTML ).toBe( before );
		}
	);
} );

describe( 'FR-038: opening it again', () => {
	it( 'plays a silent video that plays by itself, and nothing with a sound or a person’s to play', () => {
		const dialog = dialogWith(
			'<video id="loop" autoplay muted loop></video><video autoplay></video><video muted></video><audio autoplay></audio>'
		);
		// jsdom reads the `muted` attribute into nothing; a browser reads it into this.
		dialog.querySelectorAll( '[muted]' ).forEach( ( video ) => {
			video.muted = true;
		} );

		stopPlayers( dialog );
		startPlayers( dialog );

		expect( play.mock.contexts ).toEqual( [
			dialog.querySelector( '#loop' ),
		] );
	} );

	it( 'starts nothing in a dialog inside it that is still closed', () => {
		const dialog = dialogWith(
			`<dialog class="corex-drawer"><video autoplay></video>${ PLAYERS[ 'a YouTube embed' ] }</dialog>`
		);
		const inner = dialog.querySelector( 'dialog' );
		inner.querySelector( 'video' ).muted = true;
		stopPlayers( dialog );

		startPlayers( dialog );
		expect( play ).not.toHaveBeenCalled();
		expect( inner.querySelector( 'iframe' ) ).toBeNull();

		startPlayers( inner );
		expect( play ).toHaveBeenCalledTimes( 1 );
		expect( inner.querySelector( 'iframe' ) ).not.toBeNull();
	} );

	it( 'plays no silent video again under reduced motion', () => {
		window.matchMedia = jest.fn( () => ( { matches: true } ) );
		const dialog = dialogWith( '<video autoplay></video>' );
		dialog.querySelector( 'video' ).muted = true;

		startPlayers( dialog );
		delete window.matchMedia;

		expect( play ).not.toHaveBeenCalled();
	} );
} );
