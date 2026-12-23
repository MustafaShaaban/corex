import {
	initialInboxState,
	inboxReducer,
	buildInboxUrl,
	inboxSubmissionFromUrl,
	toggleSubmission,
	normalizeInboxPage,
	buildExportPayload,
	ownerOf,
	pageInReach,
} from '../inbox.js';
import { inboxFiltersFromUrl } from '../filters.js';

describe( 'Submissions Inbox client state', () => {
	it( 'builds a stable permission-scoped filter URL', () => {
		expect(
			buildInboxUrl( '/corex/v1/submissions', {
				search: 'sam@example.com',
				flow: '42',
				status: 'in_progress',
				owner: 'team:sales',
				dateFrom: '2026-07-01',
				dateTo: '2026-07-04',
				includeTest: false,
				page: 2,
				perPage: 25,
			} )
		).toBe(
			'/corex/v1/submissions?search=sam%40example.com&flow=42&status=in_progress&owner=team%3Asales&date_from=2026-07-01&date_to=2026-07-04&page=2&per_page=25'
		);
	} );

	it( 'normalizes loaded rows and excludes fabricated values', () => {
		const page = normalizeInboxPage( {
			items: [
				{
					id: 7,
					status: 'new',
					flow: 'Contact',
					submitter_name: 'Sam',
					submitter_email: 'sam@example.com',
				},
			],
			total: 1,
			page: 1,
			per_page: 25,
		} );

		expect( page.items ).toHaveLength( 1 );
		expect( page.items[ 0 ] ).toMatchObject( {
			id: 7,
			status: 'new',
			is_test: false,
		} );
		expect( page.total ).toBe( 1 );
	} );

	it( 'tracks selection and clears rows no longer present', () => {
		expect( toggleSubmission( [], 4 ) ).toEqual( [ 4 ] );
		expect( toggleSubmission( [ 4, 8 ], 4 ) ).toEqual( [ 8 ] );

		const loaded = inboxReducer(
			{ ...initialInboxState, selectedIds: [ 4, 99 ] },
			{
				type: 'loaded',
				page: { items: [ { id: 4 } ], total: 1, page: 1, perPage: 25 },
			}
		);
		expect( loaded.selectedIds ).toEqual( [ 4 ] );
	} );

	it( 'opens the detail drawer and preserves loading/error states', () => {
		let state = inboxReducer( initialInboxState, {
			type: 'detailLoading',
			id: 12,
		} );
		expect( state.drawer ).toMatchObject( {
			open: true,
			id: 12,
			status: 'loading',
		} );

		state = inboxReducer( state, {
			type: 'detailLoaded',
			record: { id: 12, values: { name: 'Sam' } },
		} );
		expect( state.drawer.status ).toBe( 'ready' );
		expect( state.drawer.record.values.name ).toBe( 'Sam' );

		state = inboxReducer( state, { type: 'drawerClosed' } );
		expect( state.drawer.open ).toBe( false );
	} );

	it( 'builds explicit selected and filtered export requests', () => {
		expect(
			buildExportPayload( {
				scope: 'selected',
				selectedIds: [ 8, 4 ],
				columns: [ 'id', 'answers' ],
				includeTest: false,
				acknowledged: true,
				filters: { status: 'new' },
				separator: 'semicolon',
			} )
		).toEqual( {
			scope: 'selected',
			selected_ids: [ 4, 8 ],
			columns: [ 'id', 'answers' ],
			query: {},
			include_test: false,
			personal_data_acknowledged: true,
			// What the file is, and how it is separated. A request that says neither is a
			// comma-separated CSV.
			format: 'csv',
			separator: 'semicolon',
		} );

		expect(
			buildExportPayload( {
				scope: 'filtered',
				selectedIds: [],
				columns: [ 'workflow' ],
				includeTest: true,
				acknowledged: false,
				filters: { status: 'closed' },
			} ).query
		).toEqual( { status: 'closed' } );
	} );
} );

/**
 * The deep link an assignment notification uses (spec 087, FR-014).
 *
 * Before this parameter existed, "a submission needs your reply" could only honestly link to the
 * unfiltered inbox — handing somebody a list and asking them to find the row the notification was
 * already holding.
 */
describe( 'what the list is answered with beside its rows (US3, US-INB-01)', () => {
	it( 'keeps a count that failed unknown, never zero', () => {
		const page = normalizeInboxPage( {
			counts: { line: '', unread: null },
		} );

		expect( page.counts ).toEqual( { line: '', unread: null } );
		expect( normalizeInboxPage( {} ).counts.unread ).toBeNull();
	} );

	it( 'takes the owners to filter by and to assign to, and each row’s owner and message', () => {
		const owners = [ { value: 'user:5', label: 'Assigned to me' } ];
		const page = normalizeInboxPage( {
			owners,
			assignable: owners,
			items: [ { id: 4, owner_name: 'Salma', message: 'A logo' } ],
		} );

		expect( page.owners ).toEqual( owners );
		expect( page.assignable ).toEqual( owners );
		expect( page.items[ 0 ] ).toMatchObject( {
			owner_name: 'Salma',
			message: 'A logo',
		} );
	} );

	it.each( [
		[ 'user:5', 'user', '5' ],
		[ 'team:sales', 'team', 'sales' ],
		[ 'none', 'none', '' ],
	] )( 'sends the choice %s as a type and a key', ( choice, type, key ) => {
		expect( ownerOf( choice ) ).toEqual( {
			owner_type: type,
			owner_key: key,
		} );
	} );

	it( 'goes back to the last page there is when the one shown is empty', () => {
		const state = { status: 'ready', items: [], total: 50, perPage: 25 };

		expect( pageInReach( state, 3 ) ).toBe( 2 );
		expect( pageInReach( { ...state, total: 0 }, 3 ) ).toBe( 1 );
		expect( pageInReach( { ...state, status: 'loading' }, 3 ) ).toBe( 3 );
		expect( pageInReach( { ...state, items: [ {} ] }, 2 ) ).toBe( 2 );
	} );
} );

describe( 'opening the inbox on one submission', () => {
	const base = 'https://acme.test/wp-admin/admin.php?page=corex-submissions';

	it( 'reads the submission the address was sent to', () => {
		expect(
			inboxSubmissionFromUrl( `${ base }&corex_submission=42` )
		).toBe( 42 );
	} );

	it( 'ignores anything that is not a submission id', () => {
		expect( inboxSubmissionFromUrl( base ) ).toBe( 0 );
		expect( inboxSubmissionFromUrl( `${ base }&corex_submission=` ) ).toBe(
			0
		);
		expect(
			inboxSubmissionFromUrl( `${ base }&corex_submission=abc` )
		).toBe( 0 );
		expect(
			inboxSubmissionFromUrl( `${ base }&corex_submission=1;DROP` )
		).toBe( 0 );
		expect(
			inboxSubmissionFromUrl( `${ base }&corex_submission=-4` )
		).toBe( 0 );
	} );

	it( 'answers 0 rather than throwing on an address it cannot parse', () => {
		expect( inboxSubmissionFromUrl( '' ) ).toBe( 0 );
		expect( inboxSubmissionFromUrl( undefined ) ).toBe( 0 );
	} );

	/**
	 * The two deep links are independent: a form filter and an opened detail can arrive together,
	 * and neither may swallow the other.
	 */
	it( 'coexists with the form filter on the same address', () => {
		const url = `${ base }&corex_form=7&corex_submission=42`;

		expect( inboxSubmissionFromUrl( url ) ).toBe( 42 );
	} );
} );

describe( 'the filters an Overview number opens the inbox with (spec 118, US-OVR-05)', () => {
	const at = ( query ) =>
		inboxFiltersFromUrl(
			`https://acme.test/wp-admin/admin.php?page=corex-submissions&${ query }`
		);

	it( 'opens on open work, open work owned by the viewer, and open unread work', () => {
		expect( at( 'status=open' ) ).toEqual( { status: 'open' } );
		expect( at( 'status=open&owner=user:7' ) ).toEqual( {
			status: 'open',
			owner: 'user:7',
		} );
		expect( at( 'status=open&unread=1' ) ).toEqual( {
			status: 'open',
			unread: true,
		} );
	} );

	it( 'ignores a filter the server would refuse', () => {
		expect( at( 'status=whatever&owner=nobody' ) ).toEqual( {} );
	} );

	it( 'sends the unread filter on to the server', () => {
		expect(
			buildInboxUrl( '/corex/v1/submissions', {
				status: 'open',
				unread: true,
			} )
		).toBe( '/corex/v1/submissions?status=open&unread=1' );
	} );
} );
