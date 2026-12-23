/**
 * Jest: the choice a Query Loop of chosen records holds (spec 149, FR-001 to FR-004): what a loop keeps
 * when it becomes one, what its canvas asks for, and the order after a move.
 */
import { readFileSync } from 'fs';
import path from 'path';

import {
	KEY,
	LIMIT,
	LOCK,
	canvasQuery,
	chosenIn,
	listsChosen,
	moved,
	startChoosing,
} from './choice';

test( 'FR-001: a loop lists chosen records when it is the variation or holds a choice', () => {
	expect( listsChosen( { namespace: 'corex/chosen-records' } ) ).toBe( true );
	expect( listsChosen( { query: { [ KEY ]: [] } } ) ).toBe( true );
	expect( listsChosen( { query: { postType: 'post' } } ) ).toBe( false );
	expect( listsChosen( {} ) ).toBe( false );
	expect( chosenIn( { [ KEY ]: 'no list' } ) ).toEqual( [] );
} );

test( 'FR-001: a loop that becomes one keeps its post type and a lock, and drops what no longer applies', () => {
	const before = {
		perPage: 6,
		postType: 'story',
		inherit: true,
		order: 'asc',
		search: 'x',
		taxQuery: { include: { topic: [ 3 ] } },
	};

	expect( startChoosing( before, [ 4 ] ) ).toEqual( {
		perPage: 6,
		postType: 'story',
		inherit: false,
		corexChosen: [ 4 ],
	} );
	expect( startChoosing( { ...before, [ LOCK ]: true }, [] )[ LOCK ] ).toBe(
		true
	);
	expect( startChoosing( undefined, [] ).postType ).toBe( 'post' );
} );

test( 'FR-004: the canvas asks for the chosen records only, and for as many as the page lists', () => {
	expect(
		canvasQuery( {
			perPage: 2,
			offset: 3,
			postType: 'story',
			search: 'x',
			taxQuery: { include: { topic: [ 3 ] } },
			[ LOCK ]: true,
			[ KEY ]: [ 9, 3 ],
		} )
	).toEqual( {
		perPage: 100,
		postType: 'story',
		order: 'desc',
		orderBy: 'date',
		inherit: false,
		corexChosen: [ 9, 3 ],
	} );
} );

test( 'FR-003, FR-004: with nothing chosen the canvas asks for no record, not for the latest ones', () => {
	expect( canvasQuery( { postType: 'post', [ KEY ]: [] } )[ KEY ] ).toEqual( [
		0,
	] );
} );

test( 'FR-002: a record moves one place, and no further than the ends', () => {
	expect( moved( [ 1, 2, 3 ], 3, -1 ) ).toEqual( [ 1, 3, 2 ] );
	expect( moved( [ 1, 2, 3 ], 1, 1 ) ).toEqual( [ 2, 1, 3 ] );
	expect( moved( [ 1, 2, 3 ], 1, -1 ) ).toEqual( [ 1, 2, 3 ] );
	expect( moved( [ 1, 2, 3 ], 3, 1 ) ).toEqual( [ 1, 2, 3 ] );
	expect( moved( [ 1, 2, 3 ], 8, 1 ) ).toEqual( [ 1, 2, 3 ] );
} );

test( 'FR-003, FR-004: the editor and the page read the same key with the same limit', () => {
	const php = readFileSync(
		path.join( __dirname, '../../ChosenRecords/ChosenRecords.php' ),
		'utf8'
	);

	expect( php ).toContain( `const KEY = '${ KEY }';` );
	expect( php ).toContain( `const LIMIT = ${ LIMIT };` );
} );
