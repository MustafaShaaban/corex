/**
 * The Login Protection tab (spec 124, slice 10: User Stories 6 to 8, FR-013, FR-015 to FR-017).
 */
import { createRoot } from '@wordpress/element';
// eslint-disable-next-line import/no-extraneous-dependencies
import { act } from 'react';
import SecurityCenter from '../SecurityCenter.js';

const DATE_CONFIG = {
	timezone: { name: 'UTC', offsetMinutes: 0 },
	locale: 'en_US',
	isRtl: false,
	months: [
		'January',
		'February',
		'March',
		'April',
		'May',
		'June',
		'July',
		'August',
		'September',
		'October',
		'November',
		'December',
	],
	monthsShort: [],
	meridiem: { am: 'am', pm: 'pm', AM: 'AM', PM: 'PM' },
	patterns: { date: 'j F Y', time: 'H:i', connector: '%1$s at %2$s' },
};

const settings = ( changes = {} ) => ( {
	hide_wp_login: false,
	hide_admin: false,
	limit_attempts: true,
	custom_slug: 'team-entrance',
	login_url: 'https://example.test/team-entrance/',
	login_url_base: 'https://example.test/',
	slug_substituted: false,
	stored_slug: 'team-entrance',
	max_attempts: 5,
	window_minutes: 5,
	window_seconds: 300,
	lockout_minutes: 15,
	lockout_seconds: 900,
	trusted_proxies: [],
	retention_days: 30,
	successful_login_logging: true,
	...changes,
} );

const lockout = ( id, changes = {} ) => ( {
	id: String( id ),
	identity: `identity${ id }`,
	network: `network${ id }`,
	account: '',
	reason: 'threshold_exceeded',
	active: true,
	released: false,
	locked_until: '2026-12-22T11:42:00Z',
	...changes,
} );

const list = ( ...rows ) => ( {
	lockouts: rows,
	lockouts_active: rows.filter( ( row ) => row.active ).length,
	lockouts_more: false,
} );

const saved = ( changes ) => ( {
	ok: true,
	status: 200,
	envelope: {
		message: '',
		data: {
			login_protection: settings( changes ),
			message: 'Login protection settings saved.',
		},
	},
} );

const refused = ( errors, code = 'invalid_login_settings' ) => ( {
	ok: false,
	status: code === 'login_settings_busy' ? 409 : 422,
	envelope: { code, message: 'Nothing was saved.', errors, details: {} },
} );

const NO_ANSWER = {
	ok: false,
	status: 0,
	envelope: { message: 'The server did not answer.', details: {} },
};

const HIDE_LOGIN = 'Hide wp-login.php: sign in only at your own address';
const HIDE_ADMIN = 'Hide the admin from visitors who are not signed in';
const LIMIT = 'Limit failed sign-ins';

let container;
let root;
let post;

beforeEach( () => {
	global.IS_REACT_ACT_ENVIRONMENT = true;
	window.corexDateTime = DATE_CONFIG;
	post = jest.fn();
	window.Corex = { api: { post } };
	container = document.createElement( 'div' );
	document.body.appendChild( container );
	root = createRoot( container );
} );

afterEach( () => {
	act( () => root.unmount() );
	container.remove();
	delete window.Corex;
	delete window.corexDateTime;
} );

function render( policy = {}, config = {} ) {
	act( () => {
		root.render(
			<SecurityCenter
				section="login"
				config={ {
					restUrl: 'https://example.test/wp-json/corex/v1/security',
					nonce: 'n',
					loginPolicy: settings( policy ),
					...list(),
					...config,
				} }
			/>
		);
	} );
}

const panel = ( heading ) =>
	[ ...container.querySelectorAll( 'section' ) ].find(
		( section ) => section.querySelector( 'h2' )?.textContent === heading
	);

const statusText = () => panel( 'How sign-in is protected now' ).textContent;

const control = ( name ) => {
	const label = [ ...container.querySelectorAll( 'label' ) ].find(
		( candidate ) => candidate.textContent === name
	);

	return document.getElementById( label.htmlFor );
};

const switchNamed = ( name ) =>
	[ ...container.querySelectorAll( '[role="switch"]' ) ].find(
		( input ) =>
			document.getElementById( input.getAttribute( 'aria-labelledby' ) )
				.textContent === name
	);

const button = ( name, within = container ) =>
	[ ...within.querySelectorAll( 'button' ) ].find(
		( candidate ) =>
			( candidate.getAttribute( 'aria-label' ) ||
				candidate.textContent ) === name
	);

const alertText = () =>
	container.querySelector( '[role="alert"]' )?.textContent;

const toast = () => container.querySelector( '.corex-toast' );

// Types into a field the way React hears it: through the element's own value setter.
function type( input, value ) {
	const { set } = Object.getOwnPropertyDescriptor(
		window.HTMLInputElement.prototype,
		'value'
	);
	act( () => {
		set.call( input, value );
		input.dispatchEvent( new window.Event( 'input', { bubbles: true } ) );
	} );
}

const flip = ( name ) => act( () => switchNamed( name ).click() );

// Presses a button the way a person does: it has the focus when it is pressed.
const press = ( element ) =>
	act( async () => {
		element.focus();
		element.click();
	} );

const save = () => press( button( 'Save login protection' ) );

const describedBy = ( input ) =>
	input
		.getAttribute( 'aria-describedby' )
		.split( ' ' )
		.map( ( id ) => document.getElementById( id )?.textContent )
		.join( ' ' );

describe( 'the status card (FR-015)', () => {
	it( 'says what each of the three switches does while they are all on', () => {
		render(
			{ hide_wp_login: true, hide_admin: true },
			list( lockout( 1 ), lockout( 2 ) )
		);
		const lines = [ ...container.querySelectorAll( 'dl > div' ) ].map(
			( line ) => line.textContent
		);

		expect( lines ).toEqual( [
			'wp-login.phpHidden',
			'Admin, when signed outHidden',
			'Failed sign-insLimited2 active lockouts',
		] );
		expect( container.querySelector( 'dl a' ).getAttribute( 'href' ) ).toBe(
			'#lockouts'
		);
		expect( statusText() ).toContain(
			'Sign in at: https://example.test/team-entrance/'
		);
	} );

	it( 'says what is open while they are all off', () => {
		render( { limit_attempts: false } );

		expect( statusText() ).toContain( 'Open to everyone' );
		expect( statusText() ).toContain( 'Sends visitors to sign in' );
		expect( statusText() ).toContain(
			'Not limitedPasswords can be guessed without end'
		);
	} );

	it( 'says the address is public while the admin still sends visitors to it', () => {
		render( { hide_wp_login: true } );

		expect( statusText() ).toContain(
			'HiddenYour address is still public'
		);
	} );

	it( 'says recovery has opened a hidden login', () => {
		render( { hide_wp_login: true }, { recoveryActive: true } );

		expect( statusText() ).toContain( 'Open: recovery is on' );
	} );

	it.each( [
		[ 'open, whatever it was set to', true, 'Open: recovery is on' ],
		[ 'as it was, when it was never hidden', false, 'Sends visitors' ],
	] )( 'with recovery on, says the admin is %s', ( _, hidden, words ) => {
		render( { hide_admin: hidden }, { recoveryActive: true } );

		expect( statusText() ).toContain( `Admin, when signed out${ words }` );
	} );

	it( 'keeps telling the owner that a stored address was unusable', () => {
		render( {
			slug_substituted: true,
			stored_slug: 'ab',
			custom_slug: 'corex-login',
		} );

		expect( statusText() ).toContain(
			'The saved login address (ab) cannot be used, so CoreX is serving the login at corex-login instead. Type another address, or save any change to keep the one in use.'
		);
	} );

	it( 'does not follow the form before it is saved', () => {
		render();
		const before = statusText();
		flip( LIMIT );
		flip( HIDE_ADMIN );

		expect( statusText() ).toBe( before );
	} );
} );

describe( 'the switches (User Story 6)', () => {
	it( 'warns before saving that wp-login.php is about to go', () => {
		render();
		expect( container.textContent ).not.toContain(
			'Bookmark your address'
		);
		flip( HIDE_LOGIN );

		expect( container.textContent ).toContain(
			'Bookmark your address before you save. After that wp-login.php answers “not found” for everyone.'
		);
	} );

	it( 'warns that the address is not private until the admin is hidden too', () => {
		render( { hide_wp_login: true } );
		expect( container.textContent ).toContain(
			'Your address is not private yet.'
		);
		flip( HIDE_ADMIN );

		expect( container.textContent ).not.toContain(
			'Your address is not private yet.'
		);
	} );

	it( 'says the numbers wait while failed sign-ins are not limited', () => {
		render();
		flip( LIMIT );

		expect( panel( 'Sign-in limits' ).textContent ).toContain(
			'Failed sign-ins are not limited. These numbers are kept'
		);
	} );
} );

it( 'leaves a length that is not whole minutes empty and says what it is (FR-015)', () => {
	render( { lockout_minutes: null, lockout_seconds: 30 } );
	const field = control( 'Locked for, minutes' );

	expect( field.value ).toBe( '' );
	expect( describedBy( field ) ).toBe(
		'Now 30 seconds, set from the command line. Leave this empty to keep it.'
	);
} );

describe( 'saving (FR-013)', () => {
	it( 'sends only what changed, then shows what the route stored', async () => {
		post.mockResolvedValue(
			saved( { max_attempts: 8, hide_admin: true } )
		);
		render();
		expect( container.textContent ).not.toContain( 'unsaved changes' );
		type( control( 'Failed attempts' ), '8' );
		flip( HIDE_ADMIN );
		expect( container.textContent ).toContain(
			'You have unsaved changes.'
		);
		await save();

		expect( post ).toHaveBeenCalledWith(
			'https://example.test/wp-json/corex/v1/security/login-protection',
			{ hide_admin: true, max_attempts: '8' },
			{ nonce: 'n' }
		);
		expect( toast().textContent ).toContain(
			'Login protection settings saved.'
		);
		expect( statusText() ).toContain( 'Admin, when signed outHidden' );
		expect( container.textContent ).not.toContain( 'unsaved changes' );
	} );

	it( 'is busy, keeps the focus and ignores a second press while it saves', async () => {
		post.mockReturnValue( new Promise( () => {} ) );
		render();
		type( control( 'Failed attempts' ), '8' );
		await save();
		const working = button( 'Saving…' );
		await press( working );

		expect( working.getAttribute( 'aria-busy' ) ).toBe( 'true' );
		expect( working.getAttribute( 'aria-disabled' ) ).toBe( 'true' );
		expect( document.activeElement ).toBe( working );
		expect( post ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'keeps a change made while a save was on its way', async () => {
		let answer;
		post.mockReturnValue(
			new Promise( ( resolve ) => {
				answer = resolve;
			} )
		);
		render();
		type( control( 'Failed attempts' ), '8' );
		await save();
		flip( HIDE_ADMIN );
		await act( async () => answer( saved( { max_attempts: 8 } ) ) );

		expect( switchNamed( HIDE_ADMIN ).checked ).toBe( true );
		expect( control( 'Failed attempts' ).value ).toBe( '8' );
		expect( container.textContent ).toContain(
			'You have unsaved changes.'
		);
	} );

	it( 'says there is nothing to save, and sends nothing', async () => {
		render();
		await save();

		expect( post ).not.toHaveBeenCalled();
		expect( toast().textContent ).toContain(
			'Nothing to save. No setting has changed.'
		);
		expect( toast().className ).toContain( 'corex-toast--info' );
		expect( alertText() ).toBeUndefined();
	} );

	it( 'takes a refusal back as each refused field is edited', async () => {
		post.mockResolvedValue(
			refused( {
				max_attempts: 'Too many.',
				retention_days: 'Too long.',
			} )
		);
		render();
		type( control( 'Failed attempts' ), '99' );
		type( control( 'Keep records, days' ), '999' );
		await save();

		type( control( 'Failed attempts' ), '5' );
		expect( container.textContent ).not.toContain( 'Too many.' );
		expect( container.textContent ).toContain( 'Too long.' );

		type( control( 'Keep records, days' ), '30' );
		expect( container.querySelector( '[role="alert"]' ) ).toBeNull();
	} );

	it( 'names each refused field, links to it and keeps what was typed', async () => {
		post.mockResolvedValue(
			refused( {
				max_attempts: 'Attempts must be 1 to 50.',
				custom_slug: 'A page already uses this address.',
			} )
		);
		render();
		type( control( 'Failed attempts' ), '99' );
		type( control( 'Your login address' ), 'about' );
		await save();
		const field = control( 'Failed attempts' );
		const links = [ ...container.querySelectorAll( '[role="alert"] a' ) ];

		expect( alertText() ).toContain( 'Nothing was saved.' );
		expect( links.map( ( link ) => link.textContent ) ).toEqual( [
			'Your login address',
			'Failed attempts',
		] );
		expect( field.value ).toBe( '99' );
		expect( field.getAttribute( 'aria-invalid' ) ).toBe( 'true' );
		expect( describedBy( field ) ).toContain( 'Attempts must be 1 to 50.' );
		act( () => links[ 1 ].click() );
		expect( document.activeElement ).toBe( field );
	} );

	it( 'says somebody else is saving, with no field to correct', async () => {
		post.mockResolvedValue(
			refused( { request: 'Busy.' }, 'login_settings_busy' )
		);
		render();
		flip( HIDE_ADMIN );
		await save();

		expect(
			container.querySelector( '[role="alert"]' ).className
		).toContain( 'is-warning' );
		expect( container.querySelector( '[role="alert"] a' ) ).toBeNull();
		expect( container.textContent ).toContain( 'unsaved changes' );
	} );

	it( 'says so when the server does not answer', async () => {
		post.mockResolvedValue( NO_ANSWER );
		render();
		flip( HIDE_ADMIN );
		await save();

		expect( alertText() ).toBe( 'The server did not answer.' );
	} );
} );

describe( 'the lockouts (User Story 8, FR-017)', () => {
	const sara = lockout( 1, { account: 'sara' } );
	const stranger = lockout( 2 );

	const released = ( ...rows ) => ( {
		ok: true,
		status: 200,
		envelope: {
			message: 'Released, says the route.',
			data: { released: 1, ...list( ...rows ) },
		},
	} );

	const rows = () =>
		[ ...container.querySelectorAll( 'tbody tr' ) ].map(
			( row ) => row.textContent
		);

	it( 'lists who, from where, until when and in what state', () => {
		render(
			{},
			list(
				sara,
				stranger,
				lockout( 3, { active: false, released: true } ),
				lockout( 4, { active: false } )
			)
		);

		expect( rows() ).toEqual( [
			'saranetwork122 December 2026 at 11:42Locked outRelease',
			'Unknown username identity2network222 December 2026 at 11:42Locked outRelease',
			'Unknown username identity3network322 December 2026 at 11:42Released',
			'Unknown username identity4network422 December 2026 at 11:42Ended',
		] );
		expect( panel( 'Lockouts' ).textContent ).toContain( '2 active' );
		expect( button( 'Release: sara' ) ).toBeTruthy();
		expect( button( 'Release: identity2' ) ).toBeTruthy();
	} );

	it( 'releases one at once and moves the focus to its state', async () => {
		post.mockResolvedValue(
			released( { ...sara, active: false, released: true }, stranger )
		);
		render( {}, list( sara, stranger ) );
		await press( button( 'Release: sara' ) );

		expect( post.mock.calls[ 0 ][ 0 ] ).toBe(
			'https://example.test/wp-json/corex/v1/security/lockouts/1/release'
		);
		expect( toast().textContent ).toContain( 'Released, says the route.' );
		expect( rows()[ 0 ] ).toContain( 'Released' );
		expect( document.activeElement.textContent ).toBe( 'Released' );
		expect( statusText() ).toContain( '1 active lockout' );
	} );

	it( 'shows a lockout that had already ended as ended, not as a failure', async () => {
		post.mockResolvedValue( {
			ok: false,
			status: 409,
			envelope: {
				code: 'lockout_already_ended',
				message: 'Already ended, says the route.',
				details: list( { ...sara, active: false } ),
			},
		} );
		render( {}, list( sara ) );
		await press( button( 'Release: sara' ) );

		expect( toast().className ).toContain( 'corex-toast--warning' );
		expect( toast().textContent ).toContain(
			'Already ended, says the route.'
		);
		expect( rows()[ 0 ] ).toContain( 'Ended' );
		expect( alertText() ).toBeUndefined();
	} );

	it( 'claims nothing about the lockout when no answer came', async () => {
		post.mockResolvedValue( NO_ANSWER );
		render( {}, list( sara ) );
		await press( button( 'Release: sara' ) );

		expect( alertText() ).toBe(
			'The site did not answer, so it is not known whether the lockout was released. Reload the page to see.'
		);
		expect( document.activeElement ).toBe( button( 'Release: sara' ) );
	} );

	it( 'says why the route refused a release, in its own words', async () => {
		post.mockResolvedValue( {
			ok: false,
			status: 403,
			envelope: {
				code: 'rest_cookie_invalid_nonce',
				message: 'Cookie check failed',
				details: { status: 403 },
			},
		} );
		render( {}, list( sara ) );
		await press( button( 'Release: sara' ) );

		expect( alertText() ).toBe( 'Cookie check failed' );
		expect( document.activeElement ).toBe( button( 'Release: sara' ) );
	} );

	it( 'asks before releasing them all, and Cancel changes nothing', async () => {
		render( {}, list( sara, stranger ) );
		await press( button( 'Release all active lockouts' ) );
		const dialog = container.querySelector( 'dialog' );
		expect( dialog.textContent ).toContain(
			'Release all 2 active lockouts?'
		);
		await press( button( 'Cancel', dialog ) );

		expect( container.querySelector( 'dialog' ) ).toBeNull();
		expect( post ).not.toHaveBeenCalled();
	} );

	it( 'releases them all and moves the focus to the heading', async () => {
		post.mockResolvedValue(
			released(
				{ ...sara, active: false, released: true },
				{ ...stranger, active: false, released: true }
			)
		);
		render( {}, list( sara, stranger ) );
		await press( button( 'Release all active lockouts' ) );
		await press(
			button( 'Release all', container.querySelector( 'dialog' ) )
		);

		expect( post.mock.calls[ 0 ][ 0 ] ).toMatch(
			/\/security\/lockouts\/release-all$/
		);
		expect( panel( 'Lockouts' ).textContent ).toContain( 'None active' );
		expect( document.activeElement.textContent ).toBe( 'Lockouts' );
		expect( button( 'Release all active lockouts' ) ).toBeUndefined();
	} );

	it( 'says nobody is locked out while the limits are on', () => {
		render();

		expect( panel( 'Lockouts' ).textContent ).toContain(
			'Nobody is locked outNo lockout is on record.'
		);
	} );

	it( 'says why nobody will be locked out while nothing is limited', () => {
		render( { limit_attempts: false } );

		expect( panel( 'Lockouts' ).textContent ).toContain(
			'Failed sign-ins are not limited, so nobody will be locked out.'
		);
	} );

	it( 'says the lockouts are not applied while nothing is limited', () => {
		render(
			{ limit_attempts: false },
			list( sara, stranger, lockout( 3, { active: false } ) )
		);
		const text = panel( 'Lockouts' ).textContent;

		expect( text ).toContain( 'None applied' );
		expect( text ).toContain(
			'Failed sign-ins are not limited, so these lockouts are not applied. Those that have not ended apply again if you turn the limit on.'
		);
		expect( rows()[ 0 ] ).toContain( 'Not applied' );
		expect( rows()[ 2 ] ).toContain( 'Ended' );
		expect( text ).not.toContain( 'Locked out' );
		expect( button( 'Release: sara' ) ).toBeTruthy();
		expect( button( 'Release all active lockouts' ) ).toBeUndefined();
	} );

	it( 'says there are older lockouts than the ones listed', () => {
		render( {}, { ...list( sara ), lockouts_more: true } );

		expect( panel( 'Lockouts' ).textContent ).toContain(
			'The 20 most recent lockouts are shown.'
		);
	} );
} );

describe( 'the toast (FR-013)', () => {
	const sara = lockout( 1, { account: 'sara' } );

	const pass = ( milliseconds ) =>
		act( () => jest.advanceTimersByTime( milliseconds ) );

	const point = ( kind ) =>
		act( () =>
			toast().dispatchEvent(
				new window.MouseEvent( kind, { bubbles: true } )
			)
		);

	const dismissButton = () => button( 'Dismiss' );

	beforeEach( () => jest.useFakeTimers() );
	afterEach( () => jest.useRealTimers() );

	it( 'leaves by itself, but not while it has the focus', async () => {
		render();
		await save();
		act( () => dismissButton().focus() );
		pass( 20000 );
		expect( toast() ).not.toBeNull();

		act( () => button( 'Save login protection' ).focus() );
		pass( 5000 );
		expect( toast() ).toBeNull();
	} );

	it( 'does not leave while the pointer is on it', async () => {
		render();
		await save();
		point( 'pointerover' );
		pass( 20000 );
		expect( toast() ).not.toBeNull();

		point( 'pointerout' );
		pass( 5000 );
		expect( toast() ).toBeNull();
	} );

	it( 'gives the focus back where it was when it is dismissed', async () => {
		render();
		await save();
		act( () => dismissButton().focus() );
		await press( dismissButton() );

		expect( toast() ).toBeNull();
		expect( document.activeElement ).toBe(
			button( 'Save login protection' )
		);
	} );

	it( 'moves no focus when it is dismissed without having it', async () => {
		render();
		await save();
		const field = container.querySelector( 'input[type="number"]' );
		act( () => field.focus() );
		// Safari does not give a button the focus when a mouse presses it.
		act( () => dismissButton().click() );

		expect( toast() ).toBeNull();
		expect( document.activeElement ).toBe( field );
	} );

	it( 'gives the focus to a heading when what had it is gone', async () => {
		post.mockResolvedValue( {
			ok: true,
			status: 200,
			envelope: { message: 'Released.', data: list() },
		} );
		render( {}, list( sara ) );
		await save();
		act( () => button( 'Release: sara' ).focus() );
		act( () => dismissButton().focus() );
		await act( async () => button( 'Release: sara' ).click() );
		await press( dismissButton() );

		expect( document.activeElement.textContent ).toBe( 'Lockouts' );
	} );
} );
