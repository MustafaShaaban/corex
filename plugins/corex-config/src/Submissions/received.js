/**
 * Days as the site counts them (spec 133, slice 5; US3): the ranges the "Received" filter offers, and
 * a moment said short in the list, "Today, 10:42" or "20 Dec".
 *
 * The words and the time zone are the ones PHP hands across in `window.corexDateTime`, as in
 * `adminDateTime.js`. `Intl` is asked only which day it is somewhere, never for a word.
 */
import { __, sprintf } from '@wordpress/i18n';
import { formatDateTime, toInstant } from '../admin/adminDateTime.js';

const DAY = 86400000;

export const CUSTOM_RANGE = 'custom';

/** The ranges offered, in order. Every date is the first, and is what the inbox opens on. */
export const RECEIVED_OPTIONS = [
	{ value: '', label: __( 'Any time', 'corex' ) },
	{ value: 'today', label: __( 'Today', 'corex' ) },
	{ value: 'last_7_days', label: __( 'Last 7 days', 'corex' ) },
	{ value: 'last_30_days', label: __( 'Last 30 days', 'corex' ) },
	{ value: 'this_month', label: __( 'This month', 'corex' ) },
	{ value: CUSTOM_RANGE, label: __( 'Custom range', 'corex' ) },
];

/**
 * The day a moment falls on where the site is.
 *
 * @param {Date} instant The moment.
 * @return {string} `YYYY-MM-DD`.
 */
function siteDay( instant ) {
	const timezone = window.corexDateTime?.timezone || {};
	if ( ! timezone.name ) {
		return new Date(
			instant.getTime() + ( timezone.offsetMinutes || 0 ) * 60000
		)
			.toISOString()
			.slice( 0, 10 );
	}
	const parts = new Intl.DateTimeFormat( 'en-US', {
		timeZone: timezone.name,
		year: 'numeric',
		month: '2-digit',
		day: '2-digit',
	} ).formatToParts( instant );
	const read = ( type ) => parts.find( ( part ) => part.type === type ).value;

	return `${ read( 'year' ) }-${ read( 'month' ) }-${ read( 'day' ) }`;
}

// A day so many days before another. Counted from noon UTC, so no clock change moves it.
const daysBefore = ( day, count ) =>
	new Date( Date.parse( `${ day }T12:00:00Z` ) - count * DAY )
		.toISOString()
		.slice( 0, 10 );

/**
 * The first and last day of a range, both included. "Last 7 days" is today and the six before it,
 * as the Overview counts its own periods.
 *
 * @param {Object} filters          The inbox's filters.
 * @param {string} filters.received The range chosen.
 * @param {string} filters.dateFrom The first day typed, for a custom range.
 * @param {string} filters.dateTo   The last day typed, for a custom range.
 * @param {Date}   [now]            The moment to count from.
 * @return {{dateFrom:string,dateTo:string}} The two days; '' for an open end.
 */
export function receivedRange(
	{ received, dateFrom, dateTo },
	now = new Date()
) {
	const today = siteDay( now );
	switch ( received ) {
		case 'today':
			return { dateFrom: today, dateTo: today };
		case 'last_7_days':
			return { dateFrom: daysBefore( today, 6 ), dateTo: today };
		case 'last_30_days':
			return { dateFrom: daysBefore( today, 29 ), dateTo: today };
		case 'this_month':
			return { dateFrom: `${ today.slice( 0, 7 ) }-01`, dateTo: today };
		case CUSTOM_RANGE:
			return { dateFrom, dateTo };
		default:
			return { dateFrom: '', dateTo: '' };
	}
}

/**
 * A moment as a list says it: the time for today, the day for the rest, the year only when it is
 * not this one.
 *
 * @param {string|number|null} value The stored moment.
 * @param {Date}               [now] The moment it is read at.
 * @return {string} The words; '' when there is no moment.
 */
export function shortMoment( value, now = new Date() ) {
	const time = formatDateTime( value, 'time' );
	if ( ! time.isPresent ) {
		return '';
	}
	const day = siteDay( toInstant( value ) );
	const today = siteDay( now );
	if ( day === today ) {
		return sprintf(
			/* translators: %s: a time of day, for example "10:42". */
			__( 'Today, %s', 'corex' ),
			time.human
		);
	}
	if ( day === daysBefore( today, 1 ) ) {
		return __( 'Yesterday', 'corex' );
	}
	const [ year, month, date ] = day.split( '-' );
	const monthName =
		window.corexDateTime.monthsShort?.[ Number( month ) - 1 ] || month;

	return year === today.slice( 0, 4 )
		? sprintf(
				/* translators: a day this year. 1: the day of the month. 2: the month's short name. */
				__( '%1$s %2$s', 'corex' ),
				Number( date ),
				monthName
			)
		: sprintf(
				/* translators: a day in another year. 1: the day of the month. 2: the month's short name. 3: the year. */
				__( '%1$s %2$s %3$s', 'corex' ),
				Number( date ),
				monthName,
				year
			);
}
