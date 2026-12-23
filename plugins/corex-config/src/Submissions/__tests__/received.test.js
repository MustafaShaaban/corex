/**
 * The days the "Received" filter means, and a moment said short in the list (spec 133, slice 5; US3).
 */
import { receivedRange, shortMoment } from '../received.js';
import {
	adminDateTimeConfig,
	installDateTimeConfig,
	removeDateTimeConfig,
} from '../../../../../tests/Support/adminDateTimeConfig.js';

const NOW = new Date( '2026-12-23T08:00:00Z' );
const range = ( received, now = NOW, dates = {} ) => {
	const { dateFrom, dateTo } = receivedRange(
		{ received, dateFrom: '', dateTo: '', ...dates },
		now
	);

	return [ dateFrom, dateTo ];
};

afterEach( removeDateTimeConfig );

describe( 'the days a range means (US3)', () => {
	it.each( [
		[ '', [ '', '' ] ],
		[ 'today', [ '2026-12-23', '2026-12-23' ] ],
		[ 'last_7_days', [ '2026-12-17', '2026-12-23' ] ],
		[ 'last_30_days', [ '2026-11-24', '2026-12-23' ] ],
		[ 'this_month', [ '2026-12-01', '2026-12-23' ] ],
	] )( 'reads "%s" as its first and last day', ( received, days ) => {
		installDateTimeConfig();

		expect( range( received ) ).toEqual( days );
	} );

	it( 'takes a custom range as it was typed, an end left open too', () => {
		installDateTimeConfig();

		expect( range( 'custom', NOW, { dateFrom: '2026-01-05' } ) ).toEqual( [
			'2026-01-05',
			'',
		] );
	} );

	it( 'counts the day where the site is, not where the reader is', () => {
		const lateInTheEvening = new Date( '2026-12-23T23:30:00Z' );
		installDateTimeConfig( 'Africa/Cairo' );
		expect( range( 'today', lateInTheEvening )[ 0 ] ).toBe( '2026-12-24' );

		// A site set to an offset has no zone name.
		window.corexDateTime = adminDateTimeConfig( null, -300 );
		expect(
			range( 'today', new Date( '2026-12-23T03:00:00Z' ) )[ 0 ]
		).toBe( '2026-12-22' );
	} );
} );

describe( 'a moment said short (US3)', () => {
	it.each( [
		[ '2026-12-23T07:05:00+00:00', 'Today, 7:05 AM' ],
		[ '2026-12-22T23:59:00+00:00', 'Yesterday' ],
		[ '2026-12-20T10:00:00+00:00', '20 Dec' ],
		[ '2025-12-20T10:00:00+00:00', '20 Dec 2025' ],
		[ null, '' ],
	] )( 'says %s as "%s"', ( value, words ) => {
		installDateTimeConfig();

		expect( shortMoment( value, NOW ) ).toBe( words );
	} );
} );
