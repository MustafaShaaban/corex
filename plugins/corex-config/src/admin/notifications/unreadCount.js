/**
 * The number of unread notifications in the frame: on the bell, and on the rail's Notifications
 * entry (spec 133, FR-013).
 *
 * The page is printed with both. Reading a notification changes the number without the page loading
 * again, so whatever changed it calls `refreshUnread()`, and the two are written together: they are
 * one number and must not disagree. The markup is `NotificationBell`'s and the frame's `Rail`'s.
 */
import { __, _n, sprintf } from '@wordpress/i18n';
import apiFetch from '@wordpress/api-fetch';

import { drawnCount, showOnRail } from '../railCount.js';

// The answer of an earlier request must not replace the answer of a later one.
let latest = 0;

/** Asks for the number again and shows it. A number that cannot be read is left as it was. */
export function refreshUnread() {
	const request = ++latest;

	return apiFetch( { path: '/corex/v1/notifications/count' } )
		.then( ( response ) => {
			const count = response?.data?.unread;
			if ( request === latest && Number.isInteger( count ) ) {
				showUnread( count );
			}
		} )
		.catch( () => {} );
}

export function showUnread( count ) {
	showOnBell(
		document.querySelector( '[data-corex-notification-bell]' ),
		count
	);
	showOnRail( 'corex-notifications', count );
}

function showOnBell( bell, count ) {
	if ( ! bell ) {
		return;
	}
	bell.querySelector( '.corex-notification-bell__badge' )?.remove();
	bell.setAttribute( 'aria-label', bellLabel( count ) );
	if ( count > 0 ) {
		bell.append( drawnCount( 'corex-notification-bell__badge', count ) );
	}
}

function bellLabel( count ) {
	if ( count < 1 ) {
		return __( 'Notifications', 'corex' );
	}

	return sprintf(
		/* translators: %d: number of unread notifications. */
		_n(
			'Notifications, %d unread',
			'Notifications, %d unread',
			count,
			'corex'
		),
		count
	);
}
