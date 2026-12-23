/**
 * The bell and the rail's Notifications entry show the same number, and go on doing so after a
 * notification is read without the page loading again (spec 133, FR-013).
 *
 * The markup is what `NotificationBell` and the frame's `Rail` print, so a number this script
 * writes looks and reads as the one the page came with.
 */
import { createRoot } from '@wordpress/element';
// eslint-disable-next-line import/no-extraneous-dependencies
import { act } from 'react';
import apiFetch from '@wordpress/api-fetch';

import NotificationDrawer from '../../components/NotificationDrawer.js';
import { refreshUnread, showUnread } from '../unreadCount.js';

// WordPress supplies this module at run time; it is not installed here.
jest.mock(
	'@wordpress/api-fetch',
	() => ( { __esModule: true, default: jest.fn() } ),
	{ virtual: true }
);

function frame( { bell = '', rail = '' } = {} ) {
	document.body.innerHTML = `
		<nav id="corex-admin-rail">
			<a class="corex-admin__nav-item" href="http://site.test/wp-admin/admin.php?page=corex-submissions"><span class="corex-admin__nav-name">Inbox</span><span class="corex-admin__nav-count" aria-hidden="true">4</span><span class="screen-reader-text">, 4 unread</span></a>
			<a class="corex-admin__nav-item" href="http://site.test/wp-admin/admin.php?page=corex-notifications"><span class="corex-admin__nav-name">Notifications</span>${ rail }</a>
		</nav>
		<button data-corex-notification-bell aria-label="Notifications"><span class="corex-notification-bell__icon"></span>${ bell }</button>`;
}

const three = {
	bell: '<span class="corex-notification-bell__badge" aria-hidden="true">3</span>',
	rail: '<span class="corex-admin__nav-count" aria-hidden="true">3</span><span class="screen-reader-text">, 3 unread</span>',
};

const bell = () => document.querySelector( '[data-corex-notification-bell]' );
const entry = () => document.querySelector( '[href$="corex-notifications"]' );

beforeAll( () => {
	global.IS_REACT_ACT_ENVIRONMENT = true;
} );

beforeEach( () => {
	apiFetch.mockReset();
} );

test( 'a new number is shown and said in both places', () => {
	frame( three );
	showUnread( 2 );

	expect( bell().textContent ).toBe( '2' );
	expect( bell().getAttribute( 'aria-label' ) ).toBe(
		'Notifications, 2 unread'
	);
	expect( entry().textContent ).toBe( 'Notifications2, 2 unread' );
	expect(
		entry()
			.querySelector( '.corex-admin__nav-count' )
			.getAttribute( 'aria-hidden' )
	).toBe( 'true' );
} );

test( 'zero takes the number and its words away', () => {
	frame( three );
	showUnread( 0 );

	expect( bell().textContent ).toBe( '' );
	expect( bell().getAttribute( 'aria-label' ) ).toBe( 'Notifications' );
	expect( entry().textContent ).toBe( 'Notifications' );
} );

test( 'a number appears where there was none', () => {
	frame();
	showUnread( 1 );

	expect( bell().textContent ).toBe( '1' );
	expect( entry().textContent ).toBe( 'Notifications1, 1 unread' );
} );

test( 'over 99 is drawn as 99+ and said in full', () => {
	frame( three );
	showUnread( 120 );

	expect( bell().textContent ).toBe( '99+' );
	expect( bell().getAttribute( 'aria-label' ) ).toBe(
		'Notifications, 120 unread'
	);
	expect( entry().textContent ).toBe( 'Notifications99+, 120 unread' );
} );

test( 'the Inbox keeps its own number', () => {
	frame( three );
	showUnread( 0 );

	expect(
		document.querySelector( '[href$="corex-submissions"]' ).textContent
	).toBe( 'Inbox4, 4 unread' );
} );

test( 'the slower of two answers is not the one kept', async () => {
	frame( three );
	const answers = [];
	apiFetch.mockImplementation(
		() => new Promise( ( resolve ) => answers.push( resolve ) )
	);
	const first = refreshUnread();
	const second = refreshUnread();
	answers[ 1 ]( { data: { unread: 1 } } );
	await second;
	answers[ 0 ]( { data: { unread: 2 } } );
	await first;

	expect( bell().textContent ).toBe( '1' );
} );

test( 'a count that could not be read leaves the numbers as they were', async () => {
	frame( three );
	apiFetch.mockRejectedValue( new Error( 'offline' ) );
	await refreshUnread();

	expect( bell().textContent ).toBe( '3' );
	expect( entry().textContent ).toBe( 'Notifications3, 3 unread' );
} );

test( '"Mark all as read" in the drawer clears both', async () => {
	frame( three );
	apiFetch.mockImplementation( ( { path } ) =>
		Promise.resolve(
			path.includes( 'status=unread' )
				? {
						data: {
							items: [ { id: 1, title: 'One', state: {} } ],
						},
					}
				: { data: { unread: 0 } }
		)
	);
	const mount = document.body.appendChild( document.createElement( 'div' ) );
	const root = createRoot( mount );
	await act( async () =>
		root.render( <NotificationDrawer open onClose={ () => {} } /> )
	);
	await act( async () =>
		mount.querySelector( '.corex-notification-drawer__mark-all' ).click()
	);

	expect( bell().getAttribute( 'aria-label' ) ).toBe( 'Notifications' );
	expect( entry().textContent ).toBe( 'Notifications' );
	act( () => root.unmount() );
} );
