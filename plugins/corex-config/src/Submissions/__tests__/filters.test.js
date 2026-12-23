/**
 * The inbox's filters and the address that carries them (spec 133, slice 5; US3, US-INB-01).
 */
import {
	NO_FILTERS,
	addressWithFilters,
	filtersInUse,
	inboxFiltersFromUrl,
	isNarrowed,
} from '../filters.js';

const PAGE = 'http://site.test/wp-admin/admin.php?page=corex-submissions';
const inForce = ( changes ) => ( { ...NO_FILTERS, view: 'inbox', ...changes } );

describe( 'the filters kept in the address (US3)', () => {
	it.each( [
		[ 'a search', { search: 'salma ali' } ],
		[ 'a form, by id', { flow: '12' } ],
		[ 'a form, by slug', { flow: 'slug:contact' } ],
		[ 'a status', { status: 'open' } ],
		[ 'a person', { owner: 'user:5' } ],
		[ 'nobody', { owner: 'none' } ],
		[ 'the form owner that is not set', { owner: 'flow_owner' } ],
		[ 'a range', { received: 'last_7_days' } ],
		[
			'a custom range',
			{
				received: 'custom',
				dateFrom: '2026-01-05',
				dateTo: '2026-01-09',
			},
		],
		[ 'tests and unread', { includeTest: true, unread: true } ],
		[ 'the trash', { view: 'trash' } ],
	] )( 'reads back %s as it was written', ( _, changes ) => {
		const address = addressWithFilters( PAGE, inForce( changes ) );

		expect( address ).toContain( 'page=corex-submissions' );
		expect( inboxFiltersFromUrl( address ) ).toEqual( changes );
	} );

	it( 'leaves nothing behind when the filters are cleared, nor the submission arrived at', () => {
		const address = `${ PAGE }&status=new&owner=user%3A5&view=trash&corex_submission=41`;

		expect( addressWithFilters( address, inForce( {} ) ) ).toBe( PAGE );
	} );

	it( 'does not write dates typed for a custom range once another is chosen', () => {
		expect(
			addressWithFilters(
				PAGE,
				inForce( { received: 'today', dateFrom: '2026-01-05' } )
			)
		).toBe( `${ PAGE }&received=today` );
	} );

	it( 'opens an address with only dates, from before the ranges, as a custom range', () => {
		expect(
			inboxFiltersFromUrl( `${ PAGE }&date_from=2026-01-05` )
		).toEqual( { received: 'custom', dateFrom: '2026-01-05' } );
	} );

	it.each( [
		'owner=nobody',
		'owner=user%3A',
		'status=lost',
		'received=someday',
		'date_from=yesterday',
		'corex_form=../x',
		'unread=yes',
	] )( 'ignores what the server would refuse: %s', ( wrong ) => {
		expect( inboxFiltersFromUrl( `${ PAGE }&${ wrong }` ) ).toEqual( {} );
	} );
} );

describe( 'how many filters are in use (US3)', () => {
	it( 'counts everything the panel holds on a phone, so not the search', () => {
		expect( filtersInUse( inForce( { search: 'salma' } ) ) ).toBe( 0 );
		expect(
			filtersInUse(
				inForce( {
					status: 'new',
					flow: '4',
					unread: true,
					includeTest: true,
				} )
			)
		).toBe( 4 );
	} );

	it( 'takes an empty list for the filters’ doing only when one can hide a row', () => {
		expect( isNarrowed( inForce( {} ) ) ).toBe( false );
		expect( isNarrowed( inForce( { includeTest: true } ) ) ).toBe( false );
		expect( isNarrowed( inForce( { search: 'salma' } ) ) ).toBe( true );
	} );
} );
