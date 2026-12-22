/**
 * What the Login Protection tab reads and sends (spec 124, slice 10: FR-013, FR-015, FR-016).
 */
import {
	changedSettings,
	limitsSentence,
	loginForm,
	refusedFields,
	storedLogin,
} from '../loginProtectionState.js';

const payload = ( changes = {} ) => ( {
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
	trusted_proxies: [ '203.0.113.0/24', '203.0.113.7' ],
	retention_days: 30,
	successful_login_logging: true,
	...changes,
} );

const changed = ( typed, changes = {} ) => {
	const stored = storedLogin( payload( changes ) );

	return changedSettings( { ...loginForm( stored ), ...typed }, stored );
};

describe( 'what a save sends', () => {
	it( 'sends nothing for a form nobody touched', () => {
		expect( changed( {} ) ).toEqual( {} );
	} );

	it( 'sends each changed setting under its own key, and only those (FR-013)', () => {
		expect( changed( { hideWpLogin: true, attempts: '8' } ) ).toEqual( {
			hide_wp_login: true,
			max_attempts: '8',
		} );
		expect(
			changed( {
				hideAdmin: true,
				limitAttempts: false,
				slug: 'side-door',
				windowMinutes: '10',
				lockoutMinutes: '60',
				retentionDays: '90',
				logSuccess: false,
				proxies: '',
			} )
		).toEqual( {
			hide_admin: true,
			limit_attempts: false,
			custom_slug: 'side-door',
			window_minutes: '10',
			lockout_minutes: '60',
			retention_days: '90',
			successful_login_logging: false,
			trusted_proxies: '',
		} );
	} );

	it( 'leaves out an empty length whose stored value is not whole minutes (FR-016)', () => {
		const seconds = { lockout_minutes: null, lockout_seconds: 30 };

		expect( changed( {}, seconds ) ).toEqual( {} );
		expect( changed( { lockoutMinutes: '2' }, seconds ) ).toEqual( {
			lockout_minutes: '2',
		} );
	} );

	it( 'sends an emptied number, for the route to refuse', () => {
		expect( changed( { windowMinutes: '' } ) ).toEqual( {
			window_minutes: '',
		} );
	} );

	it( 'sends the address in use when the stored one cannot be used, so a save mends it', () => {
		expect(
			changed( {}, { slug_substituted: true, stored_slug: 'ab' } )
		).toEqual( { custom_slug: 'team-entrance' } );
	} );
} );

describe( 'what the numbers do together (FR-016)', () => {
	const sentence = ( typed, changes = {} ) => {
		const stored = storedLogin( payload( changes ) );

		return limitsSentence( { ...loginForm( stored ), ...typed }, stored );
	};

	it( 'follows the numbers as they are typed', () => {
		expect( sentence( {} ) ).toBe(
			'5 failed attempts within 5 minutes lock that username from that network for 15 minutes.'
		);
		expect(
			sentence( {
				attempts: '1',
				windowMinutes: '1',
				lockoutMinutes: '10080',
			} )
		).toBe(
			'1 failed attempt within 1 minute locks that username from that network for 10,080 minutes.'
		);
	} );

	it( 'says the seconds of a length set from the command line while its field is empty', () => {
		expect(
			sentence( {}, { lockout_minutes: null, lockout_seconds: 30 } )
		).toBe(
			'5 failed attempts within 5 minutes lock that username from that network for 30 seconds.'
		);
	} );

	it.each( [
		[ 'attempts', '0' ],
		[ 'attempts', '51' ],
		[ 'windowMinutes', '1441' ],
		[ 'lockoutMinutes', '10081' ],
		[ 'retentionDays', '366' ],
		[ 'windowMinutes', '' ],
		[ 'attempts', '2.5' ],
	] )( 'asks for a correction while %s is "%s"', ( field, value ) => {
		expect( sentence( { [ field ]: value } ) ).toBe(
			'Correct the numbers below to see what they do.'
		);
	} );
} );

it( 'names the form field of every refusal, in the order of the page (FR-013)', () => {
	expect(
		refusedFields( {
			trusted_proxies: 'Line 1 is not an address.',
			lockout_minutes: 'Too long.',
			hide_wp_login: 'Needs an address.',
			request: 'Nothing to save.',
		} )
	).toEqual( {
		slug: 'Needs an address.',
		lockoutMinutes: 'Too long.',
		proxies: 'Line 1 is not an address.',
	} );
} );
