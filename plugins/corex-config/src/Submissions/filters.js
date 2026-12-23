/**
 * The inbox's filters as state: what they start as, what the address says of them, and how many are
 * in use (spec 133, slice 5; US3). The controls are `InboxFilters.js`.
 */
import { VIEW_INBOX, VIEW_TRASH } from './inbox.js';
import { CUSTOM_RANGE, RECEIVED_OPTIONS } from './received.js';

export const NO_FILTERS = {
	search: '',
	flow: '',
	status: '',
	owner: '',
	received: '',
	dateFrom: '',
	dateTo: '',
	includeTest: false,
	unread: false,
};

/** The status filters the server accepts: `open` is new or in progress (spec 118). */
const FILTER_STATUSES = [
	'open',
	'new',
	'in_progress',
	'replied',
	'closed',
	'spam',
	'archived',
];

/** One owner by its code, nobody, or the form's own owner where the form has none set. */
const OWNER = /^((user|team|role):[a-z0-9_-]+|none|flow_owner)$/;
const FORM = /^(\d+|slug:[a-z0-9_-]+)$/i;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** What the address calls each filter. Dates are written only for a custom range. */
const IN_ADDRESS = {
	search: 'search',
	flow: 'corex_form',
	status: 'status',
	owner: 'owner',
	received: 'received',
	dateFrom: 'date_from',
	dateTo: 'date_to',
	includeTest: 'include_test',
	unread: 'unread',
};

function paramsOf( url ) {
	try {
		return new URL( String( url ), 'http://localhost' ).searchParams;
	} catch {
		return new URLSearchParams();
	}
}

/**
 * The filters the inbox should open with, read from the address it was opened at.
 *
 * Forms & Flows links to "the submissions for this form", and a link that lands on an unfiltered
 * inbox is a control that does nothing. `corex_form` carries either a numeric flow id or
 * `slug:<slug>` for a form registered in code: the same two shapes the form filter itself sends,
 * so a deep link and a picked filter cannot mean different things. The Overview links here with the
 * filter its number counted (spec 118). Anything the server would refuse is left out.
 *
 * @param {string} url The current address.
 * @return {Object} Filter overrides to merge into the initial state.
 */
export function inboxFiltersFromUrl( url ) {
	const params = paramsOf( url );
	const said = ( key ) => params.get( IN_ADDRESS[ key ] ) || '';
	const filters = {};
	const take = ( key, isKnown ) => {
		if ( said( key ) !== '' && isKnown( said( key ) ) ) {
			filters[ key ] = said( key );
		}
	};

	take( 'search', () => true );
	take( 'flow', ( value ) => FORM.test( value ) );
	take( 'status', ( value ) => FILTER_STATUSES.includes( value ) );
	take( 'owner', ( value ) => OWNER.test( value ) );
	take( 'received', ( value ) =>
		RECEIVED_OPTIONS.some( ( option ) => option.value === value )
	);
	// Two dates with no range named are an address from before the ranges: a custom one.
	if ( [ undefined, CUSTOM_RANGE ].includes( filters.received ) ) {
		take( 'dateFrom', ( value ) => DAY.test( value ) );
		take( 'dateTo', ( value ) => DAY.test( value ) );
		if ( filters.dateFrom || filters.dateTo ) {
			filters.received = CUSTOM_RANGE;
		}
	}
	[ 'includeTest', 'unread' ].forEach( ( key ) => {
		if ( said( key ) === '1' ) {
			filters[ key ] = true;
		}
	} );
	if ( params.get( 'view' ) === VIEW_TRASH ) {
		filters.view = VIEW_TRASH;
	}

	return filters;
}

/**
 * The address that opens the inbox as it is filtered now. What is not a filter stays as it was,
 * except the submission the address was sent to: that was where somebody arrived.
 *
 * @param {string} url     The current address.
 * @param {Object} filters The filters in force, with the view.
 * @return {string} The address to put in its place.
 */
export function addressWithFilters( url, filters ) {
	const address = new URL( url );
	address.searchParams.delete( 'corex_submission' );
	const write = ( name, value ) => {
		address.searchParams.delete( name );
		if ( value ) {
			address.searchParams.set( name, value === true ? '1' : value );
		}
	};
	Object.entries( IN_ADDRESS ).forEach( ( [ key, name ] ) => {
		const isDate = [ 'dateFrom', 'dateTo' ].includes( key );
		write(
			name,
			isDate && filters.received !== CUSTOM_RANGE ? '' : filters[ key ]
		);
	} );
	write( 'view', filters.view === VIEW_INBOX ? '' : filters.view );

	return address.toString();
}

/**
 * How many filters the phone's "Filters" button stands for: everything its panel holds. The
 * search box is always in view, so it is not among them.
 *
 * @param {Object} filters The filters in force.
 * @return {number} How many are in use.
 */
export function filtersInUse( filters ) {
	return [
		'flow',
		'status',
		'owner',
		'received',
		'includeTest',
		'unread',
	].filter( ( key ) => filters[ key ] ).length;
}

/**
 * Whether something may be hidden by the filters. Including tests only ever adds rows.
 *
 * @param {Object} filters The filters in force.
 * @return {boolean} Whether an empty list may be the filters' doing.
 */
export function isNarrowed( filters ) {
	return [ 'search', 'flow', 'status', 'owner', 'received', 'unread' ].some(
		( key ) => Boolean( filters[ key ] )
	);
}
