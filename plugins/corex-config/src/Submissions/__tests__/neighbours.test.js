/**
 * Which submission is before and after the open one, in the list as it is filtered, across its
 * pages (spec 133, FR-030).
 */
import { neighboursOf, placeOf, rowAt } from '../useNeighbours.js';

const state = ( page, ids, total = 5 ) => ( {
	page,
	perPage: 2,
	total,
	items: ids.map( ( id ) => ( { id } ) ),
} );

describe( 'FR-030 previous and next', () => {
	test( 'counts the place from the first page', () => {
		expect( placeOf( state( 2, [ 13, 14 ] ), 14 ) ).toBe( 3 );
		expect( placeOf( state( 2, [ 13, 14 ] ), 99 ) ).toBe( -1 );
	} );

	test( 'has nothing before the first and nothing after the last', () => {
		expect( neighboursOf( { at: 0, listed: true }, 5 ) ).toEqual( {
			previous: -1,
			next: 1,
		} );
		expect( neighboursOf( { at: 4, listed: true }, 5 ) ).toEqual( {
			previous: 3,
			next: -1,
		} );
	} );

	// Under "Unread only" opening a submission takes it out of the list: the one after it is
	// then where it was.
	test( 'goes on from where a submission that left the list was', () => {
		expect( neighboursOf( { at: 1, listed: false }, 4 ) ).toEqual( {
			previous: 0,
			next: 1,
		} );
		expect( neighboursOf( { at: 4, listed: false }, 4 ).next ).toBe( -1 );
	} );

	test( 'finds a place on the page shown, or the page it is on', () => {
		expect( rowAt( state( 1, [ 11, 12 ] ), 1 ) ).toEqual( {
			page: 1,
			id: 12,
		} );
		expect( rowAt( state( 1, [ 11, 12 ] ), 2 ) ).toEqual( {
			page: 2,
			id: 0,
		} );
	} );
} );
