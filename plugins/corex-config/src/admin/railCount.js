/**
 * A number in the rail, written again without the page loading (spec 133, FR-013). The markup is the
 * frame's `Rail`'s, so a number written here looks and reads as the one the page came with.
 */
import { _n, sprintf } from '@wordpress/i18n';

const CAP = 99;

const entryOf = ( slug ) =>
	document.querySelector( `.corex-admin__nav-item[href$="page=${ slug }"]` );

/**
 * Whether the rail lists a screen for this person.
 *
 * @param {string} slug The screen's address.
 */
export function isOnRail( slug ) {
	return entryOf( slug ) !== null;
}

/**
 * @param {string} slug  The screen's address.
 * @param {number} count How many are unread there. Nothing is shown for none.
 */
export function showOnRail( slug, count ) {
	const entry = entryOf( slug );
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
	entry.append( drawnCount( 'corex-admin__nav-count', count ), said );
}

/**
 * The number as it is seen. What a screen reader hears is said beside it, in full.
 *
 * @param {string} className The badge's class.
 * @param {number} count     How many are unread.
 */
export function drawnCount( className, count ) {
	const badge = document.createElement( 'span' );
	badge.className = className;
	badge.setAttribute( 'aria-hidden', 'true' );
	badge.textContent = count > CAP ? `${ CAP }+` : String( count );

	return badge;
}
