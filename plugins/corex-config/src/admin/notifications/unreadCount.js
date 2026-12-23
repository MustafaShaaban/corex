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

const CAP = 99;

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
	showOnRail(
		document.querySelector(
			'.corex-admin__nav-item[href$="page=corex-notifications"]'
		),
		count
	);
}

function showOnBell( bell, count ) {
	if ( ! bell ) {
		return;
	}
	bell.querySelector( '.corex-notification-bell__badge' )?.remove();
	bell.setAttribute( 'aria-label', bellLabel( count ) );
	if ( count > 0 ) {
		bell.append( drawn( 'corex-notification-bell__badge', count ) );
	}
}

function showOnRail( entry, count ) {
	if ( ! entry ) {
		return;
	}
	entry
		.querySelectorAll( '.corex-admin__nav-count, .screen-reader-text' )
		.forEach( ( part ) => part.remove() );
	if ( count < 1 ) {
		return;
	}
	const said = document.createElement( 'span' );
	said.className = 'screen-reader-text';
	said.textContent = sprintf(
		/* translators: read after a screen's name, as in "Inbox, 3 unread". %s: how many are unread. */
		_n( ', %s unread', ', %s unread', count, 'corex' ),
		String( count )
	);
	entry.append( drawn( 'corex-admin__nav-count', count ), said );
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

/**
 * The number as it is seen. What a screen reader hears is said beside it, in full.
 *
 * @param {string} className The badge's class.
 * @param {number} count     Unread notifications.
 */
function drawn( className, count ) {
	const badge = document.createElement( 'span' );
	badge.className = className;
	badge.setAttribute( 'aria-hidden', 'true' );
	badge.textContent = count > CAP ? `${ CAP }+` : String( count );

	return badge;
}
