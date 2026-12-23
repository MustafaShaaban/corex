/**
 * What the Submissions inbox shows while it waits (spec 108, slice 6; T061).
 *
 * The whole screen is rendered and the network is the one thing replaced: every request waits
 * for the test to answer it, so the moment between asking and being told can be looked at. On a
 * local site that moment is a few milliseconds, which is how a list comes to say "no matching
 * submissions" when it has only not heard yet.
 */
import { createRoot } from '@wordpress/element';
// eslint-disable-next-line import/no-extraneous-dependencies
import { act } from 'react';

import { InboxApp } from '../index.js';
import { trashConfirmation } from '../inbox.js';
import {
	installDateTimeConfig,
	removeDateTimeConfig,
} from '../../../../../tests/Support/adminDateTimeConfig.js';

// `@wordpress/components` does not load under Jest here; its Button is a button.
jest.mock( '@wordpress/components', () => {
	const { forwardRef } = require( '@wordpress/element' );

	return {
		// As the real one does, it hands a ref on to its button.
		Button: forwardRef(
			( { variant, isDestructive, children, ...rest }, ref ) => (
				<button ref={ ref } type="button" { ...rest }>
					{ children }
				</button>
			)
		),
	};
} );

const row = ( id, name ) => ( {
	id,
	submitter_name: name,
	submitter_email: `${ name.toLowerCase() }@example.com`,
	flow: 'Lead form',
	status: 'new',
	owner_type: 'none',
	created_at: '2026-10-01T10:00:00+00:00',
	read_at: '2026-10-01T11:00:00+00:00',
} );

const page = ( ...items ) => ( {
	items,
	total: 60,
	page: 1,
	per_page: 25,
	counts: { line: '12 open, 3 unread.', unread: 3 },
	owners: [ { value: 'user:5', label: 'Assigned to me' } ],
	assignable: [
		{ value: 'user:5', label: 'Assign to me' },
		{ value: 'team:sales', label: 'Sales (team)' },
	],
} );
const nothing = () => ( { ...page(), total: 0 } );

// Already read, so opening it sends nothing but the request for it.
const submission = {
	...row( 41, 'Salma' ),
	form: 'lead',
	updated_at: '2026-10-01T11:00:00+00:00',
	retention_state: 'active',
	questions: [ { key: 'need', label: 'What do you need?', type: 'text' } ],
	values: { need: 'Branding' },
	owners: [],
	notes: [],
};

const ok = ( data ) => ( {
	ok: true,
	status: 200,
	envelope: { ok: true, data },
} );
const failed = ( message ) => ( {
	ok: false,
	status: 500,
	envelope: { ok: false, message },
} );

// Which request is which. The screen's addresses start where its configured base ends, and
// here that base is empty.
const theList = ( call ) => call.method === 'get' && call.url.startsWith( '?' );
const theSubmission = ( call ) =>
	call.method === 'get' && /^\/\d+$/.test( call.url );
const aChange = ( call ) => call.method !== 'get';

let container;
let root;
/** Every request the screen has made, each waiting for the test. */
let calls;

function holdTheNetwork() {
	const held =
		( method ) =>
		( url, ...rest ) =>
			new Promise( ( resolve ) => {
				calls.push( { method, url, body: rest[ 0 ], resolve } );
			} );

	window.Corex = {
		api: {
			get: held( 'get' ),
			post: held( 'post' ),
			patch: held( 'patch' ),
			delete: held( 'delete' ),
		},
	};
}

// Answers the request of that kind that has waited longest.
async function answer( which, result ) {
	const call = calls.find(
		( candidate ) => ! candidate.done && which( candidate )
	);
	call.done = true;
	await act( async () => {
		call.resolve( result );
	} );
}

const asked = ( which ) => calls.filter( which ).length;

const button = ( name ) =>
	[ ...document.body.querySelectorAll( 'button' ) ].find(
		( candidate ) => candidate.textContent.trim() === name
	);

function press( name ) {
	act( () => {
		button( name ).click();
	} );
}

function type( field, text ) {
	const { set } = Object.getOwnPropertyDescriptor(
		Object.getPrototypeOf( field ),
		'value'
	);
	act( () => {
		set.call( field, text );
		field.dispatchEvent( new window.Event( 'input', { bubbles: true } ) );
	} );
}

// Opens a CoreX select by its name and picks an option by its words.
function choose( name, option ) {
	const trigger = [
		...container.querySelectorAll( '[aria-haspopup="listbox"]' ),
	].find( ( candidate ) =>
		( candidate.getAttribute( 'aria-label' ) || '' ).startsWith( name )
	);
	act( () => trigger.click() );
	const item = [
		...document.body.querySelectorAll( '[role="option"]' ),
	].find( ( candidate ) => candidate.textContent.trim() === option );
	// The list takes a press, before the button can lose focus to it.
	act( () => {
		item.dispatchEvent(
			new window.MouseEvent( 'mousedown', { bubbles: true } )
		);
	} );
}

const list = () => container.querySelector( '.corex-inbox .corex-loadable' );
const countsLine = () => document.querySelector( '.corex-admin__description' );

async function openSalma() {
	await answer( theList, ok( page( row( 41, 'Salma' ) ) ) );
	act( () => {
		container.querySelector( '.corex-inbox__row-button' ).click();
	} );
}

beforeAll( () => {
	global.IS_REACT_ACT_ENVIRONMENT = true;
	installDateTimeConfig();
} );

afterAll( removeDateTimeConfig );

beforeEach( () => {
	calls = [];
	holdTheNetwork();
	window.history.replaceState( null, '', '/?page=corex-submissions' );
	// The heading's row is the page's own: the server draws it, and the screen fills it.
	document.body.innerHTML =
		'<header class="corex-admin__header"><div class="corex-admin__heading"><h1>Inbox</h1><p class="corex-admin__description">11 open.</p></div><span id="corex-inbox-export"></span></header>';
	container = document.createElement( 'div' );
	document.body.appendChild( container );
	start();
} );

function start() {
	root = createRoot( container );
	act( () => {
		root.render( <InboxApp /> );
	} );
}

afterEach( () => {
	act( () => root.unmount() );
	document.body.innerHTML = '';
	delete window.Corex;
} );

describe( 'the number beside Inbox in the menu', () => {
	const INBOX = 'corex-submissions';
	const beside = () =>
		document.querySelector( `[href$="${ INBOX }"]` ).textContent;

	it( 'is the total the list was answered with, read again once a submission has been read (FR-013)', async () => {
		document.body.insertAdjacentHTML(
			'afterbegin',
			`<a class="corex-admin__nav-item" href="/wp-admin/admin.php?page=${ INBOX }"><span class="corex-admin__nav-name">Inbox</span><span class="corex-admin__nav-count" aria-hidden="true">4</span><span class="screen-reader-text">, 4 unread</span></a>`
		);
		await openSalma();
		await answer(
			theSubmission,
			ok( { submission: { ...submission, read_at: null } } )
		);
		await answer( aChange, ok( { submission } ) );
		await answer(
			theList,
			ok( {
				...page( row( 41, 'Salma' ) ),
				counts: { line: '12 open, 2 unread.', unread: 2 },
			} )
		);

		expect( beside() ).toBe( 'Inbox2, 2 unread' );
		expect( countsLine().textContent ).toBe( '12 open, 2 unread.' );
	} );
} );

describe( 'the counts under the title (US3)', () => {
	it( 'stay as the page printed them until the list answers, then say what it says', async () => {
		expect( countsLine().textContent ).toBe( '11 open.' );

		await answer( theList, ok( page( row( 41, 'Salma' ) ) ) );

		expect( countsLine().textContent ).toBe( '12 open, 3 unread.' );
	} );

	it( 'are gone when none could be counted, and come back when they can', async () => {
		await answer(
			theList,
			ok( { ...page(), counts: { line: '', unread: null } } )
		);
		expect( countsLine() ).toBeNull();

		press( 'Next' );
		await answer( theList, ok( page( row( 41, 'Salma' ) ) ) );
		expect( countsLine().textContent ).toBe( '12 open, 3 unread.' );
	} );
} );

describe( 'what a changed list says to a screen reader (FR-030)', () => {
	const said = () =>
		container.querySelector( '[role="status"][data-corex-found]' )
			.textContent;

	it( 'is nothing on arrival, then how many another page or filter found, once each', async () => {
		await answer( theList, ok( page( row( 41, 'Salma' ) ) ) );
		expect( said() ).toBe( '' );

		press( 'Next' );
		expect( said() ).toBe( '' );
		await answer( theList, ok( page( row( 42, 'Omar' ) ) ) );
		expect( said() ).toBe( '60 submissions found. Showing 26 to 50.' );

		// Emptied while it waits: the same words again are then a change, and read out.
		press( 'Previous' );
		expect( said() ).toBe( '' );
		await answer( theList, ok( nothing() ) );
		expect( said() ).toBe( 'No submissions found.' );
	} );
} );

describe( 'the filters (US3, US-INB-01)', () => {
	const searchBox = () => container.querySelector( 'input[type="search"]' );
	const wait = ( ms ) =>
		act( () => new Promise( ( done ) => setTimeout( done, ms ) ) );

	it( 'asks once typing stops, and keeps the words in the address', async () => {
		await answer( theList, ok( page( row( 41, 'Salma' ) ) ) );

		type( searchBox(), 'sal' );
		type( searchBox(), 'salma' );
		expect( asked( theList ) ).toBe( 1 );
		await wait( 350 );

		expect( asked( theList ) ).toBe( 2 );
		expect( calls.at( -1 ).url ).toContain( 'search=salma' );
		expect( window.location.search ).toBe(
			'?page=corex-submissions&search=salma'
		);
	} );

	it( 'shows the answer to the last thing asked, whichever comes back first', async () => {
		type( searchBox(), 'omar' );
		await wait( 350 );
		const forOmar = ( call ) => call.url.includes( 'search=omar' );
		await answer( forOmar, ok( page( row( 42, 'Omar' ) ) ) );
		await answer( theList, ok( page( row( 41, 'Salma' ) ) ) );

		expect( list().textContent ).toContain( 'Omar' );
		expect( list().textContent ).not.toContain( 'Salma' );
	} );

	it( 'keeps to the filters now in force when a change made under the earlier ones is answered', async () => {
		await openSalma();
		await answer(
			theSubmission,
			ok( { submission: { ...submission, read_at: null } } )
		);
		type( searchBox(), 'salma' );
		await wait( 350 );
		await answer( aChange, ok( { submission } ) );

		// Read again behind the change, by what is being searched for now.
		expect( calls.at( -1 ).url ).toContain( 'search=salma' );
	} );

	it( 'offers to clear the filters when nothing fits them, and empties the search box', async () => {
		type( searchBox(), 'nobody' );
		await wait( 350 );
		await answer( theList, ok( nothing() ) );
		await answer( theList, ok( nothing() ) );
		expect( list().textContent ).toContain( 'No matching submissions' );

		press( 'Clear filters' );
		await answer( theList, ok( nothing() ) );

		expect( searchBox().value ).toBe( '' );
		expect( window.location.search ).toBe( '?page=corex-submissions' );
		expect( list().textContent ).toContain( 'No submissions yet' );
	} );

	it( 'says how many are in use on the button that opens them, and whether they are open', async () => {
		act( () => root.unmount() );
		window.history.replaceState(
			null,
			'',
			'/?status=new&owner=none&unread=1&include_test=1'
		);
		start();
		const toggle = button( 'Filters, 4' );

		expect( toggle.getAttribute( 'aria-expanded' ) ).toBe( 'false' );
		act( () => toggle.click() );
		expect( toggle.getAttribute( 'aria-expanded' ) ).toBe( 'true' );
		toggle
			.getAttribute( 'aria-controls' )
			.split( ' ' )
			.forEach( ( id ) =>
				expect( document.getElementById( id ) ).not.toBeNull()
			);
	} );
} );

describe( 'a row (US3)', () => {
	const theRow = () => container.querySelector( 'tbody tr' );
	const show = ( changes ) =>
		answer( theList, ok( page( { ...row( 41, 'Salma' ), ...changes } ) ) );

	it( 'says unread in words, and nothing of it once it is read', async () => {
		await show( { read_at: null } );
		expect( button( 'Unread Salmasalma@example.com' ) ).toBeDefined();

		press( 'Next' );
		await show( {} );
		expect( button( 'Salmasalma@example.com' ) ).toBeDefined();
	} );

	it( 'names the owner, and writes the message as text, never as markup', async () => {
		await show( {
			owner_name: 'Sales (team)',
			message: '<b>A logo</b>',
		} );

		expect( theRow().textContent ).toContain( 'Sales (team)' );
		expect(
			theRow().querySelector( '.corex-inbox__message' ).textContent
		).toBe( '<b>A logo</b>' );
	} );

	it.each( [
		[ 'failed', true ],
		[ 'rejected', true ],
		[ 'bounced', true ],
		[ 'sent', false ],
	] )(
		'says a notification went wrong only when it did: %s',
		async ( status, isSaid ) => {
			await show( { delivery: { status } } );

			expect( theRow().textContent.includes( 'Notification' ) ).toBe(
				isSaid
			);
		}
	);

	it( 'gives the whole date to a screen reader beside the short one', async () => {
		await show( {} );
		const time = theRow().querySelector( 'time' );

		expect( time.dateTime ).toBe( '2026-10-01T10:00:00+00:00' );
		expect( time.querySelector( '.screen-reader-text' ).textContent ).toBe(
			'1 October 2026 at 10:00 AM'
		);
	} );
} );

describe( 'the list', () => {
	it( 'shows what is coming before the first answer, and does not call the inbox empty', () => {
		expect( list().dataset.corexState ).toBe( 'loading' );
		expect(
			list().querySelector( '.corex-admin-skeleton' )
		).not.toBeNull();
		expect( container.textContent ).not.toContain( 'No submissions yet' );
	} );

	it( 'keeps its rows while the next page is on its way', async () => {
		await answer( theList, ok( page( row( 41, 'Salma' ) ) ) );

		expect( list().dataset.corexState ).toBe( 'ready' );
		expect( container.textContent ).toContain( '1 to 25 of 60' );

		press( 'Next' );

		expect( list().dataset.corexState ).toBe( 'refreshing' );
		expect( container.textContent ).toContain( 'Salma' );

		await answer( theList, ok( page( row( 42, 'Omar' ) ) ) );

		expect( list().dataset.corexState ).toBe( 'ready' );
		expect( container.textContent ).toContain( 'Omar' );
		expect( container.textContent ).not.toContain( 'Salma' );
	} );

	it( 'says the first load failed where the rows would be, once, and asks again', async () => {
		await answer( theList, failed( 'The inbox is not reachable.' ) );

		expect( list().dataset.corexState ).toBe( 'error' );
		expect( container.textContent ).toContain(
			'The inbox is not reachable.'
		);
		expect( container.textContent ).not.toContain( 'No submissions yet' );
		expect(
			[ ...container.querySelectorAll( 'button' ) ].filter(
				( candidate ) => candidate.textContent.trim() === 'Try again'
			)
		).toHaveLength( 1 );

		press( 'Try again' );

		expect( asked( theList ) ).toBe( 2 );

		// The answer is the rows, and nothing is announced: asking again is not a success
		// with something to say. (The press itself used to be taken for the message.)
		await answer( theList, ok( page( row( 41, 'Salma' ) ) ) );

		expect( list().dataset.corexState ).toBe( 'ready' );
		expect( container.textContent ).toContain( 'Salma' );
		expect( container.querySelector( '.corex-inbox__notice' ) ).toBeNull();
	} );

	it( 'shows what is coming for the trash, not the inbox’s rows under the trash’s headings', async () => {
		await answer( theList, ok( page( row( 41, 'Salma' ) ) ) );

		press( 'Trash' );

		expect( list().dataset.corexState ).toBe( 'loading' );
		expect( container.textContent ).not.toContain( 'Salma' );
	} );
} );

describe( 'the pane', () => {
	const pane = () => document.body.querySelector( '.corex-pane' );

	it( 'shows what is coming while the submission is read', async () => {
		await openSalma();

		expect(
			pane().querySelector( '.corex-admin-skeleton' )
		).not.toBeNull();

		await answer( theSubmission, ok( { submission } ) );

		expect( pane().querySelector( '.corex-admin-skeleton' ) ).toBeNull();
		expect( pane().textContent ).toContain( 'What do you need?' );
	} );

	it( 'marks the control that was pressed, and sends nothing else until the pane is current again', async () => {
		await openSalma();
		await answer( theSubmission, ok( { submission } ) );

		type( pane().querySelector( 'textarea[id$="-note"]' ), 'Called her.' );
		press( 'Add note' );

		expect( button( 'Add note' ).dataset.corexWorking ).toBe( 'true' );
		expect( button( 'Mark unread' ).disabled ).toBe( true );
		expect( button( 'Move to trash' ).disabled ).toBe( true );

		press( 'Add note' );
		expect( asked( aChange ) ).toBe( 1 );

		// The note is in; the list and the submission are read again behind the button.
		await answer( aChange, ok( {} ) );
		expect( button( 'Add note' ).dataset.corexWorking ).toBe( 'true' );

		await answer( theList, ok( page( row( 41, 'Salma' ) ) ) );
		await answer( theSubmission, ok( { submission } ) );

		expect(
			button( 'Add note' ).hasAttribute( 'data-corex-working' )
		).toBe( false );
		expect( button( 'Mark unread' ).disabled ).toBe( false );
	} );

	it( 'leaves the rows in reach while they are read again behind a change', async () => {
		// Opening a submission, or changing one, reads the list again. Nobody asked for
		// other rows, and a row pressed in that moment has to open: taken out of reach, the
		// press did nothing (found by the browser tests on a slower machine, PR #326).
		await openSalma();
		await answer( theSubmission, ok( { submission } ) );
		press( 'Mark unread' );
		await answer( aChange, ok( {} ) );

		expect( asked( theList ) ).toBe( 2 );
		expect( list().dataset.corexState ).toBe( 'ready' );
		expect(
			list()
				.querySelector( '.corex-loadable__body' )
				.hasAttribute( 'inert' )
		).toBe( false );
	} );

	it( 'asks once when a confirmation is pressed twice', async () => {
		await openSalma();
		await answer( theSubmission, ok( { submission } ) );

		press( 'Move to trash' );
		const confirm = trashConfirmation( 'trash', 1 ).confirm;
		const confirming = () =>
			[ ...document.body.querySelectorAll( 'button' ) ]
				.filter(
					( candidate ) => candidate.textContent.trim() === confirm
				)
				.at( -1 );

		act( () => confirming().click() );

		expect( confirming().dataset.corexWorking ).toBe( 'true' );

		act( () => confirming().click() );

		expect( asked( aChange ) ).toBe( 1 );
	} );
} );

describe( 'an action in the pane that fails', () => {
	const pane = () => document.body.querySelector( '.corex-pane' );
	const reasons = () =>
		[ ...container.querySelectorAll( '[role="alert"]' ) ].filter(
			( alert ) =>
				alert.textContent.includes( 'Somebody else changed it.' )
		);
	// The pane is a dialog written inside the inbox, so "above the list" is whatever is not in it.
	const inThePane = () =>
		reasons().filter( ( alert ) => alert.closest( '.corex-pane' ) ).length;
	const aboveTheList = () => reasons().length - inThePane();

	// jsdom lays nothing out, so it has nothing to scroll.
	beforeAll( () => {
		window.Element.prototype.scrollIntoView = () => {};
	} );
	afterAll( () => {
		delete window.Element.prototype.scrollIntoView;
	} );

	// The reason was drawn in the inbox's notice area, which the open pane covers: whoever
	// pressed the button saw it stop working and nothing else (#306).
	it( 'says why in the pane, where the button was pressed, and once', async () => {
		await openSalma();
		await answer( theSubmission, ok( { submission } ) );

		press( 'Mark unread' );
		await answer( aChange, failed( 'Somebody else changed it.' ) );

		expect( inThePane() ).toBe( 1 );
		expect( aboveTheList() ).toBe( 0 );
		expect( button( 'Mark unread' ).disabled ).toBe( false );
	} );

	it( 'still says why above the list once the pane is closed', async () => {
		await openSalma();
		await answer( theSubmission, ok( { submission } ) );
		press( 'Mark unread' );
		await answer( aChange, failed( 'Somebody else changed it.' ) );

		act( () => {
			pane().querySelector( '.corex-dialog__close' ).click();
		} );

		expect( pane() ).toBeNull();
		expect( aboveTheList() ).toBe( 1 );
	} );
} );

describe( 'an action above the list', () => {
	it( 'assigns to an owner chosen from the list, sent as a type and a key (US-INB-01)', async () => {
		await answer( theList, ok( page( row( 41, 'Salma' ) ) ) );
		act( () => container.querySelector( 'tbody input' ).click() );
		choose( 'Bulk action', 'Assign' );
		expect( document.body.textContent ).not.toContain( 'Owner key' );
		choose( 'New owner', 'Sales (team)' );

		press( 'Preview action' );

		expect( calls.at( -1 ).body.parameters ).toEqual( {
			owner_type: 'team',
			owner_key: 'sales',
		} );
	} );

	it( 'marks Undo while it puts a submission back', async () => {
		await openSalma();
		await answer( theSubmission, ok( { submission } ) );
		press( 'Move to trash' );
		act( () =>
			[ ...document.body.querySelectorAll( 'button' ) ]
				.filter(
					( candidate ) =>
						candidate.textContent.trim() ===
						trashConfirmation( 'trash', 1 ).confirm
				)
				.at( -1 )
				.click()
		);
		await answer( aChange, ok( {} ) );
		await answer( theList, ok( page() ) );

		press( 'Undo' );

		expect( button( 'Undo' ).dataset.corexWorking ).toBe( 'true' );

		press( 'Undo' );

		// The trash, and one restore.
		expect( asked( aChange ) ).toBe( 2 );
	} );
} );

describe( 'the export dialog', () => {
	const theCounts = ( call ) => call.url === '/exports/preview';
	const thePastExports = ( call ) =>
		call.method === 'get' && call.url === '/exports';
	const dialog = () => document.body.querySelector( '.corex-export' );

	beforeEach( async () => {
		await answer( theList, ok( page( row( 41, 'Salma' ) ) ) );
		press( 'Export' );
	} );

	it( 'shows a bar where each count will be, and the number when it is known', async () => {
		expect(
			dialog().querySelectorAll(
				'.corex-export__count .corex-admin-skeleton'
			).length
		).toBeGreaterThan( 0 );

		await answer(
			theCounts,
			ok( { counts: { selected: 0, filtered: 60, accessible: 904 } } )
		);

		expect(
			dialog().querySelector(
				'.corex-export__count .corex-admin-skeleton'
			)
		).toBeNull();
		expect( dialog().textContent ).toContain( '904' );
	} );

	it( 'shows past exports as coming until it knows, and nothing for somebody who has made none', async () => {
		expect(
			dialog().querySelector(
				'.corex-admin-skeleton .corex-export__recent'
			)
		).not.toBeNull();

		await answer( thePastExports, ok( { exports: [] } ) );

		expect( dialog().querySelector( '.corex-export__recent' ) ).toBeNull();
	} );
} );

describe( 'the panel over the list (spec 133, FR-030)', () => {
	const pane = () => document.querySelector( '.corex-pane' );
	const way = ( name ) =>
		document.querySelector( `.corex-pane [aria-label="${ name }"]` );
	const go = ( name ) => act( () => way( name ).click() );
	const position = () =>
		document.querySelector( '.corex-pane__position' ).textContent;
	const theOne = ( id ) => ( call ) =>
		call.method === 'get' && call.url === `/${ id }`;
	const holding = ( id, name, more = {} ) =>
		ok( {
			submission: {
				...submission,
				id,
				submitter_name: name,
				reply_delivery: { mode: 'deliver', code: 'live', reason: '' },
				...more,
			},
		} );
	const pageOf = ( number, ...rows ) =>
		ok( { ...page( ...rows ), page: number, total: 3, per_page: 2 } );

	async function openFirst( more = {} ) {
		await answer(
			theList,
			pageOf( 1, row( 41, 'Salma' ), row( 40, 'Omar' ) )
		);
		act( () => {
			container.querySelector( '[data-submission="41"]' ).click();
		} );
		await answer( theOne( 41 ), holding( 41, 'Salma', more ) );
	}

	it( 'goes to the next one, across a page and back, and stops at the ends', async () => {
		await openFirst();
		expect( position() ).toBe( '1 of 3' );
		expect(
			way( 'Previous submission' ).getAttribute( 'aria-disabled' )
		).toBe( 'true' );
		go( 'Previous submission' );
		expect( asked( theOne( 41 ) ) ).toBe( 1 );

		go( 'Next submission' );
		await answer( theOne( 40 ), holding( 40, 'Omar' ) );
		expect( position() ).toBe( '2 of 3' );
		expect( pane().textContent ).toContain( 'Omar, 2 of 3' );

		const lists = asked( theList );
		go( 'Next submission' );
		expect( asked( theList ) ).toBe( lists + 1 );
		await answer( theList, pageOf( 2, row( 39, 'Lina' ) ) );
		await answer( theOne( 39 ), holding( 39, 'Lina' ) );
		expect( position() ).toBe( '3 of 3' );
		expect( way( 'Next submission' ).getAttribute( 'aria-disabled' ) ).toBe(
			'true'
		);

		go( 'Previous submission' );
		await answer(
			theList,
			pageOf( 1, row( 41, 'Salma' ), row( 40, 'Omar' ) )
		);
		await answer( theOne( 40 ), holding( 40, 'Omar' ) );
		expect( position() ).toBe( '2 of 3' );
	} );

	it( 'leaves focus on the button that was pressed, and puts it on the open row when it closes', async () => {
		await openFirst();
		way( 'Next submission' ).focus();
		go( 'Next submission' );
		expect( document.activeElement ).toBe( way( 'Next submission' ) );
		await answer( theOne( 40 ), holding( 40, 'Omar' ) );
		expect( document.activeElement ).toBe( way( 'Next submission' ) );

		act( () => document.querySelector( '.corex-dialog__close' ).click() );
		expect( document.activeElement.dataset.submission ).toBe( '40' );
	} );

	it( 'keeps a reply being written as a draft when moving on', async () => {
		await openFirst();
		type(
			pane().querySelector( '.corex-pane__card input[type="text"]' ),
			'About your logo'
		);
		go( 'Next submission' );
		await answer( theOne( 40 ), holding( 40, 'Omar' ) );

		const saved = calls.filter( ( call ) => call.url.startsWith( '/41/' ) );
		expect( saved ).toHaveLength( 1 );
		expect( JSON.stringify( saved[ 0 ].body ) ).toContain(
			'About your logo'
		);
	} );

	it( 'shows the submission asked for last, whichever is answered first', async () => {
		await answer(
			theList,
			pageOf( 1, row( 41, 'Salma' ), row( 40, 'Omar' ) )
		);
		act( () => {
			container.querySelector( '[data-submission="41"]' ).click();
		} );
		go( 'Next submission' );
		await answer( theOne( 40 ), holding( 40, 'Omar' ) );
		await answer( theOne( 41 ), holding( 41, 'Salma' ) );

		expect( pane().querySelector( 'h2' ).textContent ).toBe( 'Omar' );
	} );

	it( 'can be tried again when it could not be read (FR-036)', async () => {
		await answer( theList, pageOf( 1, row( 41, 'Salma' ) ) );
		act( () => {
			container.querySelector( '[data-submission="41"]' ).click();
		} );
		await answer( theOne( 41 ), failed( 'The server is away.' ) );
		expect( pane().textContent ).toContain( 'The server is away.' );

		act( () =>
			[ ...pane().querySelectorAll( 'button' ) ]
				.find( ( { textContent } ) =>
					/retry|again/i.test( textContent )
				)
				.click()
		);
		await answer( theOne( 41 ), holding( 41, 'Salma' ) );
		expect( pane().querySelector( 'h2' ).textContent ).toBe( 'Salma' );
	} );

	it( 'names the owner it has, and never a stored key (FR-030)', async () => {
		await openFirst( { owner_type: 'user', owner_key: '977' } );

		expect( pane().textContent ).toContain(
			'Someone who is no longer on the site'
		);
		expect( pane().textContent ).not.toContain( '977' );
	} );
} );

describe( 'anonymizing the open submission (spec 133, FR-030)', () => {
	const dialog = () => document.querySelector( '.corex-inbox__deletion' );

	async function openAs( mayDelete ) {
		await answer(
			theList,
			ok( {
				...page( row( 41, 'Salma' ) ),
				can_delete_permanently: mayDelete,
			} )
		);
		act( () => {
			container.querySelector( '.corex-inbox__row-button' ).click();
		} );
		await answer( theSubmission, ok( { submission } ) );
	}

	it( 'is offered only to somebody who may delete for good', async () => {
		await openAs( false );
		expect( button( 'Anonymize' ) ).toBeUndefined();
		expect( button( 'Move to trash' ) ).toBeDefined();
	} );

	it( 'says what goes and what stays, waits for the box, then sends the state it was read in', async () => {
		await openAs( true );
		press( 'Anonymize' );
		expect( dialog().textContent ).toContain( 'cannot be undone' );
		expect( dialog().textContent ).toContain( 'What stays:' );
		const confirm = [ ...document.querySelectorAll( 'button' ) ]
			.filter( ( { textContent } ) => textContent.trim() === 'Anonymize' )
			.at( -1 );
		expect( confirm.disabled ).toBe( true );
		act( () => dialog().querySelector( 'input' ).click() );
		act( () => confirm.click() );

		const sent = calls.find( aChange );
		expect( sent.url ).toBe( '/41/anonymize' );
		expect( sent.body ).toEqual( {
			expected_updated_at: submission.updated_at,
		} );
		await answer( aChange, ok( { anonymized: [ 41 ] } ) );
		// The list is read again, then the submission.
		await answer( theList, ok( page( row( 41, '' ) ) ) );
		await answer(
			theSubmission,
			ok( {
				submission: {
					...submission,
					submitter_name: '',
					values: {},
					retention_state: 'anonymized',
				},
			} )
		);
		expect( dialog() ).toBeNull();
		expect( button( 'Anonymize' ) ).toBeUndefined();
	} );
} );

describe( 'what a review of the Inbox found (spec 133, FR-030)', () => {
	const pane = () => document.querySelector( '.corex-pane' );
	const way = ( name ) =>
		document.querySelector( `.corex-pane [aria-label="${ name }"]` );
	const go = ( name ) => act( () => way( name ).click() );
	const theOne = ( id ) => ( call ) =>
		call.method === 'get' && call.url === `/${ id }`;
	const aDraft = ( call ) => call.url.endsWith( '/reply/draft' );
	const lastOpened = () =>
		calls
			.filter(
				( { method, url } ) => method === 'get' && /^\/\d+$/.test( url )
			)
			.at( -1 ).url;
	const holding = ( id, name, more = {} ) =>
		ok( {
			submission: {
				...submission,
				id,
				submitter_name: name,
				reply_delivery: { mode: 'deliver', code: 'live', reason: '' },
				...more,
			},
		} );
	const pageOf = ( number, total, ...rows ) =>
		ok( {
			...page( ...rows ),
			page: number,
			total,
			per_page: 2,
			can_delete_permanently: true,
		} );
	const openRow = ( id ) =>
		act( () => {
			container.querySelector( `[data-submission="${ id }"]` ).click();
		} );
	const wait = ( ms ) =>
		act( () => new Promise( ( done ) => setTimeout( done, ms ) ) );
	const said = () =>
		container.querySelector( '[data-corex-found]' ).textContent;
	const alerts = () =>
		[ ...container.querySelectorAll( '[role="alert"]' ) ].map(
			( { textContent } ) => textContent
		);
	const theNote = () => pane().querySelector( 'textarea[id$="-note"]' );
	const unread = ( id, name ) => ( { ...row( id, name ), read_at: null } );

	function startUnread() {
		act( () => root.unmount() );
		window.history.replaceState( null, '', '/?unread=1' );
		calls = [];
		start();
	}

	const draft = {
		subject: 'Re: We have your message, Salma',
		body: '<p>Dear Salma, 0100 200 300</p>',
		thread: '',
		saved_at: '2026-10-01T10:00:00+00:00',
	};
	const anonymized = {
		submitter_email: '',
		values: {},
		questions: [],
		retention_state: 'anonymized',
		reply_subject: 'Re: Lead form',
		reply_conversation: { available: false, subject: '' },
		reply_draft: null,
	};

	beforeAll( () => {
		window.Element.prototype.scrollIntoView = () => {};
	} );
	afterAll( () => {
		delete window.Element.prototype.scrollIntoView;
	} );

	it( 'saves no draft to a submission that was anonymized while the box held one', async () => {
		await answer( theList, pageOf( 1, 1, row( 41, 'Salma' ) ) );
		openRow( 41 );
		await answer(
			theOne( 41 ),
			holding( 41, 'Salma', {
				reply_subject: 'Re: Lead form',
				reply_conversation: { available: true, subject: draft.subject },
				reply_draft: draft,
			} )
		);
		press( 'Anonymize' );
		act( () =>
			document.querySelector( '.corex-inbox__deletion input' ).click()
		);
		act( () =>
			[ ...document.querySelectorAll( 'button' ) ]
				.filter(
					( { textContent } ) => textContent.trim() === 'Anonymize'
				)
				.at( -1 )
				.click()
		);
		await answer( aChange, ok( { anonymized: [ 41 ] } ) );
		await answer( theList, pageOf( 1, 1, row( 41, '' ) ) );
		await answer( theOne( 41 ), holding( 41, '', anonymized ) );
		await wait( 1700 );
		act( () => pane().querySelector( '.corex-dialog__close' ).click() );
		await wait( 0 );

		expect( asked( aDraft ) ).toBe( 0 );
	}, 20000 );

	it( 'reads the submission again when its draft is refused, and lets the draft go when somebody else anonymized it', async () => {
		await answer( theList, pageOf( 1, 1, row( 41, 'Salma' ) ) );
		openRow( 41 );
		await answer( theOne( 41 ), holding( 41, 'Salma' ) );
		type(
			pane().querySelector( 'input[id$="-subject"]' ),
			'Your offer, Salma'
		);
		await wait( 1700 );
		await answer( aDraft, {
			...failed( 'This submission is already anonymized.' ),
			status: 409,
		} );
		await answer( theOne( 41 ), holding( 41, '', anonymized ) );
		await wait( 1700 );
		act( () => pane().querySelector( '.corex-dialog__close' ).click() );
		await wait( 0 );

		expect( asked( aDraft ) ).toBe( 1 );
	}, 20000 );

	it( 'says what the other view holds when its answer is there, and not of the emptied list', async () => {
		await answer( theList, ok( page( row( 41, 'Salma' ) ) ) );
		press( 'Trash' );
		expect( said() ).toBe( '' );
		await answer( theList, ok( page( row( 42, 'Omar' ) ) ) );
		expect( said() ).toContain( '60 submissions found.' );
	} );

	it( 'keeps saying that the list could not be read after a submission was opened and closed', async () => {
		await answer( theList, ok( page( row( 41, 'Salma' ) ) ) );
		press( 'Next' );
		await answer( theList, failed( 'The list was not read.' ) );
		openRow( 41 );
		await answer( theOne( 41 ), holding( 41, 'Salma' ) );
		expect( pane().textContent ).not.toContain( 'The list was not read.' );
		act( () => pane().querySelector( '.corex-dialog__close' ).click() );

		expect( alerts().join() ).toContain( 'The list was not read.' );
		const lists = asked( theList );
		press( 'Try again' );
		expect( asked( theList ) ).toBe( lists + 1 );
	} );

	it( 'crosses the page after an action in the panel was refused', async () => {
		await answer(
			theList,
			pageOf( 1, 4, row( 41, 'Salma' ), row( 40, 'Omar' ) )
		);
		openRow( 40 );
		await answer( theOne( 40 ), holding( 40, 'Omar' ) );
		press( 'Mark unread' );
		await answer( aChange, failed( 'Somebody else changed it.' ) );
		go( 'Next submission' );
		await answer(
			theList,
			pageOf( 2, 4, row( 39, 'Lina' ), row( 38, 'Adam' ) )
		);

		expect( lastOpened() ).toBe( '/39' );
	} );

	it( 'says in the panel that the page the next one is on could not be read', async () => {
		await answer( theList, pageOf( 1, 3, row( 41, 'Salma' ) ) );
		openRow( 41 );
		await answer( theOne( 41 ), holding( 41, 'Salma' ) );
		go( 'Next submission' );
		await answer( theList, failed( 'The list was not read.' ) );

		expect( pane().textContent ).toContain( 'The list was not read.' );
	} );

	it( 'skips no unread submission when Next is pressed before the list is back', async () => {
		startUnread();
		await answer(
			theList,
			ok( {
				...page(
					unread( 5, 'A' ),
					unread( 4, 'B' ),
					unread( 3, 'C' ),
					unread( 2, 'D' )
				),
				total: 4,
			} )
		);
		openRow( 5 );
		await answer( theOne( 5 ), holding( 5, 'A', { read_at: null } ) );
		await answer( aChange, ok( {} ) );
		go( 'Next submission' );
		await answer( theOne( 4 ), holding( 4, 'B', { read_at: null } ) );
		await answer( aChange, ok( {} ) );
		// The first of the two reads is out of date by now, and is not used.
		await answer(
			theList,
			ok( {
				...page( unread( 4, 'B' ), unread( 3, 'C' ), unread( 2, 'D' ) ),
				total: 3,
			} )
		);
		await answer(
			theList,
			ok( {
				...page( unread( 3, 'C' ), unread( 2, 'D' ) ),
				total: 2,
			} )
		);
		await answer( theOne( 4 ), holding( 4, 'B' ) );
		go( 'Next submission' );

		expect( lastOpened() ).toBe( '/3' );
	} );

	it( 'skips no unread submission across a page that moved up', async () => {
		startUnread();
		await answer(
			theList,
			pageOf( 1, 5, unread( 5, 'A' ), unread( 4, 'B' ) )
		);
		openRow( 4 );
		await answer( theOne( 4 ), holding( 4, 'B', { read_at: null } ) );
		await answer( aChange, ok( {} ) );
		// Pressed while the list is on its way: page 2 is asked for, and by then B is read.
		go( 'Next submission' );
		await answer(
			theList,
			pageOf( 1, 4, unread( 5, 'A' ), unread( 3, 'C' ) )
		);
		await answer(
			theList,
			pageOf( 2, 4, unread( 2, 'D' ), unread( 1, 'E' ) )
		);
		await answer(
			theList,
			pageOf( 1, 4, unread( 5, 'A' ), unread( 3, 'C' ) )
		);

		expect( lastOpened() ).toBe( '/3' );
	} );

	it( 'keeps a note that is being written for the submission it is about', async () => {
		await answer(
			theList,
			pageOf( 1, 2, row( 41, 'Salma' ), row( 40, 'Omar' ) )
		);
		openRow( 41 );
		await answer( theOne( 41 ), holding( 41, 'Salma' ) );
		type( theNote(), 'Call her on Monday' );
		go( 'Next submission' );
		await answer( theOne( 40 ), holding( 40, 'Omar' ) );
		expect( theNote().value ).toBe( '' );
		act( () => pane().querySelector( '.corex-dialog__close' ).click() );
		openRow( 41 );
		await answer( theOne( 41 ), holding( 41, 'Salma' ) );
		expect( theNote().value ).toBe( 'Call her on Monday' );

		press( 'Add note' );
		await answer( aChange, ok( {} ) );
		await answer(
			theList,
			pageOf( 1, 2, row( 41, 'Salma' ), row( 40, 'Omar' ) )
		);
		await answer( theOne( 41 ), holding( 41, 'Salma' ) );
		expect( theNote().value ).toBe( '' );
	} );

	it( 'keeps no note for a submission that was anonymized', async () => {
		await answer( theList, pageOf( 1, 1, row( 41, 'Salma' ) ) );
		openRow( 41 );
		await answer( theOne( 41 ), holding( 41, 'Salma' ) );
		type( theNote(), 'Salma lives in Giza' );
		act( () => pane().querySelector( '.corex-dialog__close' ).click() );
		openRow( 41 );
		await answer( theOne( 41 ), holding( 41, '', anonymized ) );

		expect( theNote().value ).toBe( '' );
	} );

	it( 'shows nothing of what was removed when the submission cannot be read again', async () => {
		await answer( theList, pageOf( 1, 1, row( 41, 'Salma' ) ) );
		openRow( 41 );
		await answer( theOne( 41 ), holding( 41, 'Salma' ) );
		press( 'Anonymize' );
		act( () =>
			document.querySelector( '.corex-inbox__deletion input' ).click()
		);
		act( () =>
			[ ...document.querySelectorAll( 'button' ) ]
				.filter(
					( { textContent } ) => textContent.trim() === 'Anonymize'
				)
				.at( -1 )
				.click()
		);
		await answer( aChange, ok( { anonymized: [ 41 ] } ) );
		await answer( theList, pageOf( 1, 1, row( 41, '' ) ) );
		await answer( theOne( 41 ), failed( 'It was not read.' ) );

		expect( pane().textContent ).toContain( 'It was not read.' );
		expect( pane().textContent ).not.toContain( 'Branding' );
		expect( pane().textContent ).not.toContain( 'Salma' );
	} );

	it( 'puts focus on what says it was moved, and on the row that came back', async () => {
		await answer(
			theList,
			pageOf( 1, 2, row( 41, 'Salma' ), row( 40, 'Omar' ) )
		);
		openRow( 41 );
		await answer( theOne( 41 ), holding( 41, 'Salma' ) );
		press( 'Move to trash' );
		act( () =>
			[ ...document.querySelectorAll( 'button' ) ]
				.filter(
					( { textContent } ) =>
						textContent.trim() === 'Move to trash'
				)
				.at( -1 )
				.click()
		);
		await answer( aChange, ok( {} ) );
		await answer( theList, pageOf( 1, 1, row( 40, 'Omar' ) ) );
		await wait( 50 );
		const notice = container.querySelector( '.corex-inbox__notice' );
		expect( notice ).not.toBeNull();
		expect( document.activeElement ).toBe( notice );

		press( 'Undo' );
		await answer( aChange, ok( {} ) );
		await answer(
			theList,
			pageOf( 1, 2, row( 41, 'Salma' ), row( 40, 'Omar' ) )
		);
		await wait( 50 );
		expect( document.activeElement.dataset.submission ).toBe( '41' );
	} );

	it( 'works out the days of "Today" when the list is read', async () => {
		const { inboxFiltersFromUrl } = jest.requireActual( '../filters.js' );
		expect( inboxFiltersFromUrl( '/?received=today' ).received ).toBe(
			'today'
		);
		act( () => root.unmount() );
		window.history.replaceState( null, '', '/?received=today' );
		calls = [];
		// Only the clock is held: the screen's own timers run.
		const at = ( now ) =>
			jest.useFakeTimers( {
				now: Date.parse( now ),
				doNotFake: [
					'nextTick',
					'queueMicrotask',
					'setImmediate',
					'clearImmediate',
					'setTimeout',
					'clearTimeout',
					'setInterval',
					'clearInterval',
					'requestAnimationFrame',
					'cancelAnimationFrame',
					'performance',
				],
			} );
		at( '2026-10-01T10:00:00Z' );
		start();
		const first = calls.find( theList ).url;
		await answer( theList, failed( 'Not read.' ) );
		at( '2026-10-02T10:00:00Z' );
		press( 'Try again' );
		const second = calls.filter( theList ).at( -1 ).url;
		jest.useRealTimers();

		expect( first ).toContain( '2026-10-01' );
		expect( second ).toContain( '2026-10-02' );
	} );

	it( 'says what came of applying the period once, and not after a reload', () => {
		act( () => root.unmount() );
		window.history.replaceState(
			null,
			'',
			'/?page=corex-submissions&corex_status=applied&corex_count=3'
		);
		start();

		expect( window.location.search ).toBe( '?page=corex-submissions' );
	} );
} );
