/**
 * Jest: the hero's background video (spec 136 slice 9b, User Story 7 criteria 13 and 14; FR-055; design D-3), over
 * jsdom, one test per condition. The view script is loaded as the page loads it. The test says what the browser
 * would: the settings, the connection, what is in view, and what becomes of the video. jsdom plays nothing, so
 * `play()` and `pause()` keep `paused` and say `pause` as a browser does. The same rules run on a real video in
 * `tests/e2e/hero.spec.js`.
 */
const WEBM = 'https://example.test/a.webm';
const MP4 = 'https://example.test/a.mp4';

/**
 * @param {Object}  [options]
 * @param {boolean} [options.isSplit] Whether the picture is beside the text.
 * @param {string}  [options.data]    The video's addresses, as `HeroVideo` prints them.
 * @return {string} The markup `HeroRenderer` prints.
 */
function heroHtml( {
	isSplit = false,
	data = `data-corex-hero-webm="${ WEBM }" data-corex-hero-mp4="${ MP4 }"`,
} = {} ) {
	const inner =
		'<div class="corex-hero__inner"><h1>Title</h1><a href="/">Start</a></div>';

	return isSplit
		? `<section class="corex-hero" ${ data }><div class="corex-hero__split">${ inner }<div class="corex-hero__media"><img class="corex-hero__image" alt=""></div></div></section>`
		: `<section class="corex-hero" ${ data }><picture><img class="corex-hero__bg" alt=""></picture><div class="corex-hero__scrim"></div>${ inner }</section>`;
}

let reduced;
let motionChanges;
let hidden;
let state;
let observers;
let observed;
let paused;
let refusal;
let frames;

const root = ( index = 0 ) =>
	document.querySelectorAll( '.corex-hero' )[ index ];
const video = ( hero = root() ) => hero.querySelector( 'video' );
const button = ( hero = root() ) => hero.querySelector( 'button' );
const say = ( type, target = video() ) =>
	target.dispatchEvent( new window.Event( type ) );
const settled = () => new Promise( ( resolve ) => setTimeout( resolve ) );

/**
 * Runs the script on a page that is still loading.
 *
 * @param {string} [html] The page's body.
 */
function run( html = heroHtml() ) {
	document.body.innerHTML = html;
	jest.isolateModules( () => {
		require( './view.js' );
	} );
}

const pageLoaded = () => {
	state = 'complete';
	window.dispatchEvent( new window.Event( 'load' ) );
};

/**
 * The share of a hero, or of its frame, that is in the window.
 *
 * @param {number} intersectionRatio From 0 to 1.
 * @param {number} [index]           Which hero.
 */
const see = ( intersectionRatio, index = 0 ) =>
	observers[ index ]?.( [ { intersectionRatio } ] );

/**
 * A page with its hero in view, its video playing.
 *
 * @param {string} [html] The page's body.
 */
function playing( html ) {
	run( html );
	pageLoaded();
	see( 1 );
	say( 'playing' );
}

function setMotion( isReduced ) {
	reduced = isReduced;
	motionChanges.forEach( ( listener ) => listener() );
}

function setHidden( isHidden ) {
	hidden = isHidden;
	document.dispatchEvent( new window.Event( 'visibilitychange' ) );
}

beforeEach( () => {
	reduced = false;
	motionChanges = [];
	hidden = false;
	state = 'interactive';
	observers = [];
	observed = [];
	paused = new WeakMap();
	refusal = null;
	frames = null;
	window.requestAnimationFrame = ( callback ) =>
		frames ? frames.push( callback ) : callback();
	window.matchMedia = () => ( {
		get matches() {
			return reduced;
		},
		addEventListener: ( _type, listener ) => motionChanges.push( listener ),
	} );
	window.IntersectionObserver = class {
		constructor( callback ) {
			observers.push( callback );
		}
		observe( element ) {
			observed.push( element );
		}
	};
	jest.spyOn( window.Element.prototype, 'getClientRects' ).mockImplementation(
		function () {
			return this.closest( '[hidden]' ) ? [] : [ {} ];
		}
	);
	jest.spyOn( document, 'hidden', 'get' ).mockImplementation( () => hidden );
	jest.spyOn( document, 'readyState', 'get' ).mockImplementation(
		() => state
	);
	const media = window.HTMLMediaElement.prototype;
	jest.spyOn( media, 'paused', 'get' ).mockImplementation( function () {
		return paused.get( this ) ?? true;
	} );
	jest.spyOn( media, 'load' ).mockImplementation( () => {} );
	jest.spyOn( media, 'play' ).mockImplementation( function () {
		if ( refusal ) {
			return Promise.reject( refusal );
		}
		paused.set( this, false );
		return Promise.resolve();
	} );
	jest.spyOn( media, 'pause' ).mockImplementation( function () {
		if ( ! this.paused ) {
			paused.set( this, true );
			say( 'pause', this );
		}
	} );
} );

afterEach( () => {
	jest.restoreAllMocks();
	delete window.matchMedia;
	delete window.IntersectionObserver;
	delete window.navigator.connection;
	document.body.innerHTML = '';
} );

const connect = ( connection ) =>
	Object.defineProperty( window.navigator, 'connection', {
		configurable: true,
		value: connection,
	} );

describe( 'FR-055: when the video is asked for', () => {
	test( 'not before the page has loaded, and not before the hero is in view', () => {
		run();
		see( 1 );
		expect( video() ).toBeNull();

		pageLoaded();
		expect( video() ).toBeNull();

		see( 0 );
		expect( video() ).toBeNull();

		see( 0.5 );
		expect( video() ).not.toBeNull();
	} );

	test( 'at once, on a page that had loaded before the script', () => {
		state = 'complete';
		run();
		see( 1 );

		expect( video() ).not.toBeNull();
	} );

	test( 'it is silent, repeats, plays inline, is nothing to a screen reader, and has both formats, WebM first', () => {
		run();
		pageLoaded();
		see( 1 );

		expect( video().muted ).toBe( true );
		expect( video().loop ).toBe( true );
		expect( video().playsInline ).toBe( true );
		expect( video().getAttribute( 'aria-hidden' ) ).toBe( 'true' );
		expect(
			[ ...video().children ].map( ( { src, type } ) => [ src, type ] )
		).toEqual( [
			[ WEBM, 'video/webm' ],
			[ MP4, 'video/mp4' ],
		] );
		// `players.js` plays again what plays by itself in a dialog: this one is the hero's to play.
		expect( video().autoplay ).toBe( false );
	} );

	test.each( [
		[ 'reduced motion', () => setMotion( true ) ],
		[ 'Save-Data', () => connect( { saveData: true } ) ],
		[
			'a slow-2g connection',
			() => connect( { effectiveType: 'slow-2g' } ),
		],
		[ 'a 2g connection', () => connect( { effectiveType: '2g' } ) ],
		[ 'a 3g connection', () => connect( { effectiveType: '3g' } ) ],
		[ 'a page in the background', () => setHidden( true ) ],
	] )( 'never under %s: the poster stays, with no button', ( _name, set ) => {
		set();
		run();
		pageLoaded();
		see( 1 );

		expect( video() ).toBeNull();
		expect( button() ).toBeNull();
	} );

	test.each( [
		[ 'a fast connection', { saveData: false, effectiveType: '4g' } ],
		[ 'a connection the browser says nothing of', undefined ],
	] )( 'on %s it is', ( _name, connection ) => {
		connect( connection );
		run();
		pageLoaded();
		see( 1 );

		expect( video() ).not.toBeNull();
	} );

	test( 'once, on a page that loads the script twice', () => {
		run();
		jest.isolateModules( () => {
			require( './view.js' );
		} );
		pageLoaded();
		observers.forEach( ( _callback, index ) => see( 1, index ) );

		expect( document.querySelectorAll( 'video' ) ).toHaveLength( 1 );
	} );

	test( 'a hero with no video is left as it is', () => {
		run( heroHtml( { data: '' } ) );
		const before = document.body.innerHTML;
		pageLoaded();
		see( 1 );

		expect( observers ).toHaveLength( 0 );
		expect( document.body.innerHTML ).toBe( before );
	} );
} );

describe( 'FR-055, D-3: where it stands', () => {
	test( 'behind the text: over the poster and under the scrim, its button last in the hero', () => {
		playing();

		expect(
			[ ...root().children ].map( ( { tagName } ) => tagName )
		).toEqual( [ 'PICTURE', 'VIDEO', 'DIV', 'DIV', 'BUTTON' ] );
	} );

	test( 'in Split: over the poster in its frame, its button there', () => {
		playing( heroHtml( { isSplit: true } ) );

		expect(
			[ ...root().querySelector( '.corex-hero__media' ).children ].map(
				( { tagName } ) => tagName
			)
		).toEqual( [ 'IMG', 'VIDEO', 'BUTTON' ] );
	} );

	test( 'the poster is what shows, with no button, until the video plays', () => {
		run();
		pageLoaded();
		see( 1 );
		expect( video().className ).toBe( 'corex-hero__video' );
		expect( button() ).toBeNull();

		say( 'playing' );
		expect( video().className ).toBe( 'corex-hero__video is-shown' );
		expect( button() ).not.toBeNull();
	} );
} );

describe( 'SC-007: the poster stays the largest paint', () => {
	const nextFrame = () =>
		frames.splice( 0 ).forEach( ( callback ) => callback() );

	test( 'the video shows, with its button, once a frame of it has been painted unseen', () => {
		frames = [];
		playing();
		expect( video().className ).toBe( 'corex-hero__video' );
		nextFrame();
		expect( video().className ).toBe( 'corex-hero__video' );
		expect( button() ).toBeNull();

		nextFrame();
		expect( video().className ).toBe( 'corex-hero__video is-shown' );
		expect( button() ).not.toBeNull();
	} );

	test( 'a video that breaks before that does not show, and has no button', () => {
		frames = [];
		playing();
		say( 'error' );
		nextFrame();
		nextFrame();

		expect( video() ).toBeNull();
		expect( button() ).toBeNull();
	} );
} );

describe( 'criterion 14: Pause and Play', () => {
	test( 'Pause stops it and becomes Play, which plays it on; the focus stays', () => {
		playing();
		const pressed = button();
		pressed.focus();
		expect( pressed.getAttribute( 'aria-label' ) ).toBe(
			'Pause background video'
		);

		pressed.click();
		expect( video().paused ).toBe( true );
		expect( pressed.textContent ).toBe( 'Play' );
		expect( pressed.getAttribute( 'aria-label' ) ).toBe(
			'Play background video'
		);

		pressed.click();
		expect( video().paused ).toBe( false );
		expect( pressed.textContent ).toBe( 'Pause' );
		expect( document.activeElement ).toBe( pressed );
		expect( root().querySelectorAll( 'video, button' ) ).toHaveLength( 2 );
	} );

	test( 'two heroes: each has its own', () => {
		run( heroHtml() + heroHtml( { isSplit: true } ) );
		pageLoaded();
		[ 0, 1 ].forEach( ( index ) => {
			see( 1, index );
			say( 'playing', video( root( index ) ) );
		} );
		button( root( 1 ) ).click();

		expect( video( root( 0 ) ).paused ).toBe( false );
		expect( button( root( 0 ) ).textContent ).toBe( 'Pause' );
		expect( video( root( 1 ) ).paused ).toBe( true );
	} );
} );

describe( 'it is held while nobody can see it', () => {
	const HOLDS = [
		[ 'scrolled out of view', () => see( 0 ), () => see( 1 ) ],
		[
			'in a hidden page',
			() => setHidden( true ),
			() => setHidden( false ),
		],
	];

	test.each( HOLDS )(
		'%s: it stops, the button still says Pause, and it plays on after',
		( _name, hold, release ) => {
			playing();
			hold();
			expect( video().paused ).toBe( true );
			expect( button().textContent ).toBe( 'Pause' );

			release();
			expect( video().paused ).toBe( false );
		}
	);

	test.each( HOLDS )(
		'%s after a person’s Pause: it does not play on',
		( _name, hold, release ) => {
			playing();
			button().click();
			hold();
			release();

			expect( video().paused ).toBe( true );
			expect( button().textContent ).toBe( 'Play' );
		}
	);

	test( 'what holds it is hidden and pauses it: it is held, and plays on when it is shown again', () => {
		playing();
		root().hidden = true;
		video().pause();
		expect( button().textContent ).toBe( 'Pause' );

		see( 0 );
		root().hidden = false;
		see( 1 );
		expect( video().paused ).toBe( false );
	} );

	// A site's style can fade a dialog out, so the hero is drawn and in view until the fade ends.
	describe( 'in a dialog that closes while it is still drawn', () => {
		const inDialogs = `<dialog open id="outer"><dialog open id="inner">${ heroHtml() }</dialog></dialog>`;
		const setOpen = async ( id, isOpen ) => {
			document.getElementById( id ).toggleAttribute( 'open', isOpen );
			await settled();
		};

		test.each( [ 'inner', 'outer' ] )(
			'%s: it is held, and plays on when the dialog opens, though it never left the view',
			async ( id ) => {
				playing( inDialogs );
				await setOpen( id, false );
				// As `players.js` does when the dialog says it has closed.
				video().pause();
				expect( video().paused ).toBe( true );
				expect( button().textContent ).toBe( 'Pause' );

				await setOpen( id, true );
				expect( video().paused ).toBe( false );
			}
		);

		test( 'after a person’s Pause it does not play on', async () => {
			playing( inDialogs );
			button().click();
			await setOpen( 'inner', false );
			await setOpen( 'inner', true );

			expect( video().paused ).toBe( true );
			expect( button().textContent ).toBe( 'Play' );
		} );
	} );

	test( 'the last thing the browser says of the view is what counts', () => {
		playing();
		observers[ 0 ]( [
			{ intersectionRatio: 1 },
			{ intersectionRatio: 0 },
		] );

		expect( video().paused ).toBe( true );
	} );

	test( 'in Split the frame is what must be in view, and behind the text the hero', () => {
		run( heroHtml() + heroHtml( { isSplit: true } ) );
		pageLoaded();

		expect( observed ).toEqual( [
			root( 0 ),
			root( 1 ).querySelector( '.corex-hero__media' ),
		] );
	} );
} );

describe( 'what else can start or stop it', () => {
	test( 'something else pauses it in sight: the button says Play, and it stays still', () => {
		playing();
		video().pause();

		expect( button().textContent ).toBe( 'Play' );
		see( 0 );
		see( 1 );
		expect( video().paused ).toBe( true );
	} );

	test( 'a pause the browser reports after it plays again is an old one: it is not stopped', () => {
		playing();
		say( 'pause' );

		expect( video().paused ).toBe( false );
		expect( button().textContent ).toBe( 'Pause' );
	} );

	test( 'something else pauses it before its first frame: it is not stopped, and starts when next in view', () => {
		run();
		pageLoaded();
		see( 1 );
		video().pause();
		see( 0 );
		see( 1 );

		expect( video().paused ).toBe( false );
	} );

	test( 'something else plays it after a person’s Pause: it is stopped', () => {
		playing();
		button().click();
		video().play();
		say( 'playing' );

		expect( video().paused ).toBe( true );
		expect( button().textContent ).toBe( 'Play' );
	} );
} );

describe( 'reduced motion while the page is open', () => {
	test( 'switched on: the poster shows alone; switched off: it plays on, its button back', () => {
		playing();
		setMotion( true );
		expect( video().paused ).toBe( true );
		expect( video().className ).toBe( 'corex-hero__video' );
		expect( button() ).toBeNull();

		setMotion( false );
		expect( video().className ).toBe( 'corex-hero__video is-shown' );
		expect( video().paused ).toBe( false );
		expect( button().textContent ).toBe( 'Pause' );
	} );

	test.each( [
		[ 'motion is switched off', () => setMotion( true ) ],
		[ 'the video breaks', () => say( 'error' ) ],
	] )(
		'the button has the focus when %s: the hero takes it, for as long as it stays',
		( _name, end ) => {
			playing();
			button().focus();
			end();
			expect( button() ).toBeNull();
			expect( document.activeElement ).toBe( root() );

			root().querySelector( 'a' ).focus();
			expect( root().hasAttribute( 'tabindex' ) ).toBe( false );
		}
	);

	test( 'the focus elsewhere is left there', () => {
		playing();
		root().querySelector( 'a' ).focus();
		setMotion( true );

		expect( document.activeElement ).toBe( root().querySelector( 'a' ) );
	} );

	test( 'what a person had paused stays paused', () => {
		playing();
		button().click();
		setMotion( true );
		setMotion( false );

		expect( video().paused ).toBe( true );
		expect( button().textContent ).toBe( 'Play' );
	} );

	test( 'switched off on a page opened under it: the video is asked for', () => {
		reduced = true;
		run();
		pageLoaded();
		see( 1 );
		setMotion( false );

		expect( video() ).not.toBeNull();
	} );

	test( 'switched on before it played: no button when it is switched off, until it plays', () => {
		run();
		pageLoaded();
		see( 1 );
		setMotion( true );
		setMotion( false );

		expect( button() ).toBeNull();
	} );
} );

describe( 'a video that cannot play: the poster stays, with no button, and it is not asked for again', () => {
	const isGone = () => {
		const asked = window.HTMLMediaElement.prototype.play.mock.calls.length;
		see( 0 );
		see( 1 );

		return (
			! video() &&
			! button() &&
			window.HTMLMediaElement.prototype.play.mock.calls.length === asked
		);
	};

	test( 'no address answers', () => {
		run();
		pageLoaded();
		see( 1 );
		say( 'error', video().firstElementChild );
		expect( video() ).not.toBeNull();

		say( 'error', video().lastElementChild );
		expect( isGone() ).toBe( true );
	} );

	test( 'it breaks while it plays', () => {
		playing();
		say( 'error' );

		expect( isGone() ).toBe( true );
	} );

	test( 'the browser refuses to play it', async () => {
		refusal = new window.DOMException( '', 'NotAllowedError' );
		run();
		pageLoaded();
		see( 1 );
		await settled();

		expect( isGone() ).toBe( true );
	} );

	test( 'held before it began is not a refusal', async () => {
		refusal = new window.DOMException( '', 'AbortError' );
		run();
		pageLoaded();
		see( 1 );
		await settled();

		expect( video() ).not.toBeNull();
	} );

	test( 'refused when it would play on: its last frame stays, and the button says Play', async () => {
		playing();
		see( 0 );
		refusal = new window.DOMException( '', 'NotAllowedError' );
		see( 1 );
		await settled();

		expect( button().textContent ).toBe( 'Play' );
	} );
} );
