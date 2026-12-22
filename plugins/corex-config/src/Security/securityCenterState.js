/**
 * State for the Operations & Security panels.
 *
 * This used to also drive a client-side mode-change preview — a target-mode selector, a typed
 * PRODUCTION phrase and a maintenance confirmation. That preview applied nothing: the real mode
 * change is a nonce- and capability-gated server form (OperationsSecurityScreen::modeCard()) on the
 * same page, so the page carried the same three controls twice, one of them inert. The preview and
 * every piece of state that existed only to serve it are gone.
 */

/** The operations modes the server recognises; used only to keep a reported mode in range. */
const MODES = [
	'development',
	'staging',
	'production',
	'maintenance',
	'coming-soon',
];

export function securityEndpoint( root, path = '' ) {
	const base = String( root || '' ).replace( /\/$/, '' );
	const suffix = String( path || '' ).replace( /^\//, '' );
	return suffix ? `${ base }/${ suffix }` : base;
}

/**
 * What the readiness and activity panels draw, from the config the page loads with.
 *
 * @param {Object} payload The localized security config.
 * @return {Object} The mode, the launch checklist and the recorded events.
 */
export function securityState( payload = {} ) {
	return {
		mode: normalizeMode( payload.mode ),
		readiness: normalizeReadiness( payload.readiness ),
		activity: normalizeActivity( payload.activity ),
	};
}

/**
 * The one launch checklist as the server drew it (spec 118): its two groups, each row's state and
 * its words, and the counts every screen shows. A payload from before groups existed (a flat list
 * of checks) is read as one group, so the panel never draws nothing.
 *
 * @param {Object} snapshot The localized readiness payload.
 * @return {Object} The checklist for the panel.
 */
export function normalizeReadiness( snapshot = {} ) {
	const groups = Array.isArray( snapshot.groups )
		? snapshot.groups.map( normalizeGroup )
		: [];
	const flat = Array.isArray( snapshot.checks ) ? snapshot.checks : [];
	const checks = groups.length
		? groups.flatMap( ( group ) => group.rows )
		: flat.map( normalizeCheck );
	const blockingKeys = Array.isArray( snapshot.blocking_keys )
		? snapshot.blocking_keys.map( String )
		: checks
				.filter( ( check ) => check.blocking )
				.map( ( check ) => check.key );

	return {
		groups,
		checks,
		blockingKeys,
		blockingCount: blockingKeys.length,
		done: Number( snapshot.done ) || 0,
		total: Number( snapshot.total ) || 0,
		count: snapshot.count || '',
		blockingText: snapshot.blockingText || '',
		targetHash: snapshot.target_hash || '',
	};
}

function normalizeGroup( group = {} ) {
	return {
		key: group.key || '',
		title: group.title || '',
		done: Number( group.done ) || 0,
		total: Number( group.total ) || 0,
		count: group.count || '',
		rows: Array.isArray( group.rows )
			? group.rows.map( normalizeCheck )
			: [],
	};
}

function normalizeCheck( check = {} ) {
	// A row of the checklist carries its state; a check from before spec 118 carried pass/review.
	const legacy = check.status === 'pass' ? 'pass' : 'blocking';
	const state = check.state || legacy;

	return {
		key: check.key || '',
		label: check.label || check.key || '',
		state,
		status: state === 'pass' ? 'pass' : 'review',
		chip: check.chip || ( state === 'pass' ? 'done' : 'blocked' ),
		word: check.word || '',
		detail: check.note || check.detail || '',
		blocking:
			check.blocks === true ||
			check.blocking === true ||
			( ! check.state && check.status === 'review' ),
		resolutionUrl: check.href || check.resolution_url || '',
	};
}

function normalizeActivity( activity = [] ) {
	return Array.isArray( activity )
		? activity.map( ( event ) => ( {
				id: event.id || '',
				kind: event.kind || 'security.event',
				label: event.label || event.kind || 'Security event',
				tone: event.tone || 'info',
				occurredAt: event.occurred_at || '',
			} ) )
		: [];
}

function normalizeMode( mode ) {
	return MODES.includes( mode ) ? mode : 'staging';
}
