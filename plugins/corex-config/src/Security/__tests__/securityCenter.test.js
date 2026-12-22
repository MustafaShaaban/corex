import {
	normalizeReadiness,
	securityEndpoint,
	securityState,
} from '../securityCenterState.js';

const readiness = {
	target_hash: 'ready-hash',
	checks: [
		{
			key: 'https',
			label: 'HTTPS',
			status: 'pass',
			detail: 'SSL is active.',
		},
		{
			key: 'auth_salts',
			label: 'Auth salts',
			status: 'review',
			detail: 'Configure all salts.',
		},
	],
};

describe( 'Operations & Security client state', () => {
	it( 'builds stable Security Center REST endpoints', () => {
		expect( securityEndpoint( '/corex/v1', 'security/lockouts' ) ).toBe(
			'/corex/v1/security/lockouts'
		);
		expect(
			securityEndpoint( '/corex/v1/', '/security/recovery/reset-login' )
		).toBe( '/corex/v1/security/recovery/reset-login' );
	} );

	it( 'normalizes readiness blockers for the launch checklist', () => {
		const normalized = normalizeReadiness( readiness );

		expect( normalized.targetHash ).toBe( 'ready-hash' );
		expect( normalized.blockingKeys ).toEqual( [ 'auth_salts' ] );
		expect( normalized.blockingCount ).toBe( 1 );
		expect( normalized.checks[ 0 ].blocking ).toBe( false );
	} );

	it( 'reads the one launch checklist in its groups and words (spec 118)', () => {
		const normalized = normalizeReadiness( {
			target_hash: 'h',
			blocking_keys: [ 'ssl' ],
			count: '1 of 2 ready',
			blockingText: '1 check still blocks going live',
			groups: [
				{
					key: 'security',
					title: 'Security and hosting',
					count: '1 of 2 ready',
					rows: [
						{
							key: 'ssl',
							label: 'HTTPS',
							state: 'blocking',
							chip: 'blocked',
							word: 'Blocks going live',
							note: 'Serve the site over HTTPS.',
							href: '/wp-admin/options-general.php',
							blocks: true,
						},
						{
							key: 'debug_display',
							label: 'Debug output hidden',
							state: 'pass',
							chip: 'done',
							word: 'Ready',
							note: 'Hidden.',
							href: '',
							blocks: false,
						},
					],
				},
			],
		} );

		expect( normalized.count ).toBe( '1 of 2 ready' );
		expect( normalized.groups[ 0 ].rows[ 0 ] ).toMatchObject( {
			word: 'Blocks going live',
			chip: 'blocked',
			blocking: true,
			resolutionUrl: '/wp-admin/options-general.php',
		} );
		expect( normalized.checks[ 1 ].blocking ).toBe( false );
	} );

	it( 'keeps every mode the server can report, Coming soon included', () => {
		// The list exists to keep a reported mode in range; a mode missing from it is silently
		// shown as staging, which for a site in Coming soon would be a false statement.
		for ( const mode of [
			'development',
			'staging',
			'production',
			'maintenance',
			'coming-soon',
		] ) {
			expect( securityState( { mode } ).mode ).toBe( mode );
		}
	} );

	it( 'keeps what kind of event each line of the activity is', () => {
		const { activity } = securityState( {
			activity: [
				{ id: 5, kind: 'login.locked', label: 'Login locked' },
			],
		} );

		expect( activity[ 0 ] ).toMatchObject( {
			kind: 'login.locked',
			label: 'Login locked',
		} );
	} );
} );
