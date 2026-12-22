/**
 * What the Login Protection tab knows: the settings that are saved, what is typed in the form, and
 * the difference between the two, which is all a save sends (spec 124, FR-013 to FR-017).
 */
import { __, _n, sprintf } from '@wordpress/i18n';

/** The number fields and the range the route accepts for each. */
export const RANGES = {
	attempts: { min: 1, max: 50 },
	windowMinutes: { min: 1, max: 1440 },
	lockoutMinutes: { min: 1, max: 10080 },
	retentionDays: { min: 1, max: 365 },
};

/** The id of each field a refusal can name, for its link to point to. */
export const FIELD_IDS = {
	slug: 'corex-login-slug',
	attempts: 'corex-login-attempts',
	windowMinutes: 'corex-login-window-minutes',
	lockoutMinutes: 'corex-login-lockout-minutes',
	retentionDays: 'corex-login-retention-days',
	proxies: 'corex-login-proxies',
};

/** Each form field and the route's key for it. */
const KEYS = {
	hideWpLogin: 'hide_wp_login',
	slug: 'custom_slug',
	hideAdmin: 'hide_admin',
	limitAttempts: 'limit_attempts',
	attempts: 'max_attempts',
	windowMinutes: 'window_minutes',
	lockoutMinutes: 'lockout_minutes',
	retentionDays: 'retention_days',
	logSuccess: 'successful_login_logging',
	proxies: 'trusted_proxies',
};

/** The fields a refusal can name, in the order of the page, with every key the route may use. */
const REFUSED_KEYS = {
	slug: [ 'custom_slug', 'hide_wp_login' ],
	attempts: [ 'max_attempts' ],
	windowMinutes: [ 'window_minutes', 'window_seconds' ],
	lockoutMinutes: [ 'lockout_minutes', 'lockout_seconds' ],
	retentionDays: [ 'retention_days' ],
	proxies: [ 'trusted_proxies' ],
};

/**
 * The saved settings, from the config the page loads with or from the route's answer: one shape.
 *
 * @param {Object} payload What `LoginSettingsPayload` built.
 * @return {Object} The saved settings.
 */
export function storedLogin( payload = {} ) {
	return {
		hideWpLogin: payload.hide_wp_login === true,
		hideAdmin: payload.hide_admin === true,
		limitAttempts: payload.limit_attempts === true,
		slug: payload.custom_slug || '',
		loginUrl: payload.login_url || '',
		loginUrlBase: payload.login_url_base || '',
		slugSubstituted: payload.slug_substituted === true,
		storedSlug: payload.stored_slug || '',
		attempts: payload.max_attempts ?? '',
		// Null for a length set in seconds that no number of minutes says.
		windowMinutes: payload.window_minutes ?? null,
		windowSeconds: payload.window_seconds ?? 0,
		lockoutMinutes: payload.lockout_minutes ?? null,
		lockoutSeconds: payload.lockout_seconds ?? 0,
		retentionDays: payload.retention_days ?? '',
		logSuccess: payload.successful_login_logging === true,
		proxies: ( payload.trusted_proxies || [] ).join( '\n' ),
	};
}

/**
 * The form as it reads with nothing typed: numbers as text, as the fields hold them.
 *
 * @param {Object} stored The saved settings.
 * @return {Object} One value for each field.
 */
export function loginForm( stored ) {
	return Object.fromEntries(
		Object.keys( KEYS ).map( ( field ) => {
			const value = stored[ field ] ?? '';

			return [
				field,
				typeof value === 'boolean' ? value : String( value ),
			];
		} )
	);
}

/**
 * Whether anything was typed or switched since the settings were saved.
 *
 * @param {Object} form   The form.
 * @param {Object} stored The saved settings.
 * @return {boolean} Whether the form differs from what is saved.
 */
export function isChanged( form, stored ) {
	const saved = loginForm( stored );

	return Object.keys( KEYS ).some(
		( field ) => form[ field ] !== saved[ field ]
	);
}

/**
 * The body of a save: the fields that changed, by the route's keys.
 *
 * A saved address the site cannot use stays out of it: the server puts that right on any save, and
 * a tab opened earlier would send the address of that time over a newer one.
 *
 * @param {Object} form   The form.
 * @param {Object} stored The saved settings.
 * @return {Object} The settings to send.
 */
export function changedSettings( form, stored ) {
	const saved = loginForm( stored );

	return Object.fromEntries(
		Object.keys( KEYS )
			.filter( ( field ) => form[ field ] !== saved[ field ] )
			.map( ( field ) => [ KEYS[ field ], form[ field ] ] )
	);
}

/**
 * The form after a save: what was stored, and what was typed while the save was on its way.
 *
 * @param {Object} current   The form as it is now.
 * @param {Object} submitted The form as it was when the save was pressed.
 * @param {Object} saved     The settings the route stored.
 * @return {Object} One value for each field.
 */
export function formAfterSave( current, submitted, saved ) {
	return Object.fromEntries(
		Object.entries( loginForm( saved ) ).map( ( [ field, value ] ) => [
			field,
			current[ field ] === submitted[ field ] ? value : current[ field ],
		] )
	);
}

/**
 * What is left of a refusal once some of its fields are edited: the route judged what was sent, not
 * what is there now. One that names no field stays until the next save.
 *
 * @param {Object|null} refusal The refusal on screen.
 * @param {string[]}    edited  The form fields that changed.
 * @return {Object|null} The refusal without them, or null when it named nothing else.
 */
export function refusalAfterEdit( refusal, edited ) {
	const named = Object.entries( refusal?.errors || {} );
	const left = named.filter( ( [ field ] ) => ! edited.includes( field ) );

	if ( left.length === named.length ) {
		return refusal;
	}

	return left.length > 0
		? { ...refusal, errors: Object.fromEntries( left ) }
		: null;
}

/**
 * The route's refusals by form field, in the order of the page.
 *
 * @param {Object} errors The route's sentences by its own keys.
 * @return {Object} The same sentences by form field.
 */
export function refusedFields( errors = {} ) {
	return Object.fromEntries(
		Object.entries( REFUSED_KEYS )
			.map( ( [ field, keys ] ) => [
				field,
				keys.map( ( key ) => errors[ key ] ).find( Boolean ),
			] )
			.filter( ( [ , sentence ] ) => sentence )
	);
}

function isInRange( field, value ) {
	const number = Number( value );

	return (
		String( value ).trim() !== '' &&
		Number.isInteger( number ) &&
		number >= RANGES[ field ].min &&
		number <= RANGES[ field ].max
	);
}

function minutesText( value ) {
	const minutes = Number( value );

	return sprintf(
		/* translators: %s: a number of minutes, inside a sentence about the sign-in limits. */
		_n( '%s minute', '%s minutes', minutes, 'corex' ),
		minutes.toLocaleString()
	);
}

/**
 * A length in seconds, for one no number of minutes says.
 *
 * @param {number} seconds The length.
 * @return {string} The length in words.
 */
export function secondsText( seconds ) {
	return sprintf(
		/* translators: %s: a number of seconds, inside a sentence about the sign-in limits. */
		_n( '%s second', '%s seconds', seconds, 'corex' ),
		seconds.toLocaleString()
	);
}

/**
 * What the numbers in the fields do together, in one sentence.
 *
 * @param {Object} form   The form.
 * @param {Object} stored The saved settings, for a length kept in seconds.
 * @return {string} The sentence, or what to do before there can be one.
 */
export function limitsSentence( form, stored ) {
	const isKept = ( field ) =>
		stored[ field ] === null && form[ field ] === '';
	const isReadable = Object.keys( RANGES ).every(
		( field ) => isKept( field ) || isInRange( field, form[ field ] )
	);

	if ( ! isReadable ) {
		return __( 'Correct the numbers below to see what they do.', 'corex' );
	}

	const attempts = Number( form.attempts );

	return sprintf(
		/* translators: 1: a number of failed attempts, 2: a length such as "5 minutes", 3: a length such as "15 minutes". */
		_n(
			'%1$s failed attempt within %2$s locks that username from that network for %3$s.',
			'%1$s failed attempts within %2$s lock that username from that network for %3$s.',
			attempts,
			'corex'
		),
		attempts.toLocaleString(),
		isKept( 'windowMinutes' )
			? secondsText( stored.windowSeconds )
			: minutesText( form.windowMinutes ),
		isKept( 'lockoutMinutes' )
			? secondsText( stored.lockoutSeconds )
			: minutesText( form.lockoutMinutes )
	);
}

/**
 * The lockouts, from the config the page loads with or from a release's answer: one shape.
 *
 * @param {Object} payload What `LockoutRows` built.
 * @return {Object} The rows, how many are active, and whether there are more than the rows.
 */
export function lockoutList( payload = {} ) {
	return {
		rows: payload.lockouts || [],
		active: payload.lockouts_active || 0,
		hasMore: payload.lockouts_more === true,
	};
}
