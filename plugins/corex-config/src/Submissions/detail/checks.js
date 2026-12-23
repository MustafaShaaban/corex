/**
 * "Checks and emails": what was checked about a submission and what was sent for it, as one list
 * of sentences (spec 133, FR-024).
 *
 * Only what was recorded is said. A message a mail service accepted is not called delivered, a
 * check a form never made is not called passed, and an anonymized submission, whose check and
 * consent are gone, says nothing of either.
 */
import { __, sprintf } from '@wordpress/i18n';
import { relatedEmailName, whyNotResent } from './replyState.js';

/** What came of an email, whichever word its state was stored under. */
const OUTCOMES = {
	sent: 'sent',
	accepted: 'sent',
	opened: 'sent',
	captured: 'kept',
	queued: 'waiting',
	sending: 'waiting',
	failed: 'failed',
	rejected: 'failed',
	bounced: 'returned',
	no_recipient: 'nobody',
	not_attempted: 'none',
};

const LOOKS = {
	sent: { tone: 'success', icon: 'yes-alt' },
	kept: { tone: 'info', icon: 'download' },
	waiting: { tone: 'info', icon: 'clock' },
	failed: { tone: 'warning', icon: 'warning' },
	returned: { tone: 'warning', icon: 'undo' },
	nobody: { tone: 'warning', icon: 'warning' },
	none: { tone: 'neutral', icon: 'minus' },
};

const PASSED = { tone: 'success', icon: 'yes-alt' };
const NOT_PASSED = { tone: 'warning', icon: 'warning' };
const NOT_KNOWN = { tone: 'neutral', icon: 'minus' };

/** What is said of each email, by its kind and by what came of it. */
const EMAILS = {
	team_notification: {
		/* translators: %s: the addresses an email was sent to, comma-separated. */
		sentTo: __( 'Your team was told: %s', 'corex' ),
		sent: __( 'Your team was told by email.', 'corex' ),
		kept: __(
			'The email to your team was kept on this site, not delivered.',
			'corex'
		),
		waiting: __( 'The email to your team is waiting to be sent.', 'corex' ),
		failed: __( 'The email to your team was not sent.', 'corex' ),
		returned: __(
			'The email to your team was returned undelivered.',
			'corex'
		),
		nobody: __(
			'No email was sent to your team: nobody is set to receive it.',
			'corex'
		),
		none: __( 'No email was sent to your team.', 'corex' ),
	},
	confirmation: {
		/* translators: %s: the address a confirmation was sent to. */
		sentTo: __( 'Confirmation sent to %s', 'corex' ),
		sent: __( 'Confirmation sent to the sender.', 'corex' ),
		kept: __(
			'The confirmation to the sender was kept on this site, not delivered.',
			'corex'
		),
		waiting: __(
			'The confirmation to the sender is waiting to be sent.',
			'corex'
		),
		failed: __( 'The confirmation to the sender was not sent.', 'corex' ),
		returned: __(
			'The confirmation to the sender was returned undelivered.',
			'corex'
		),
		nobody: __(
			'No confirmation was sent: there is no address to send it to.',
			'corex'
		),
		none: __( 'No confirmation was sent to the sender.', 'corex' ),
	},
	failure_notice: {
		/* translators: %s: the addresses a failure notice was sent to, comma-separated. */
		sentTo: __( 'Failure notice sent to %s', 'corex' ),
		sent: __( 'Failure notice sent.', 'corex' ),
		kept: __(
			'The failure notice was kept on this site, not delivered.',
			'corex'
		),
		waiting: __( 'The failure notice is waiting to be sent.', 'corex' ),
		failed: __( 'The failure notice was not sent.', 'corex' ),
		returned: __( 'The failure notice was returned undelivered.', 'corex' ),
		nobody: __(
			'No failure notice was sent: nobody is set to receive it.',
			'corex'
		),
		none: __( 'No failure notice was sent.', 'corex' ),
	},
};

/** The checks a flow makes, in the order they are said. */
const CHECKS = [
	{ key: 'honeypot', name: __( 'honeypot', 'corex' ) },
	{ key: 'captcha', name: __( 'captcha', 'corex' ) },
];

const isAnonymized = ( record ) => record.retention_state === 'anonymized';

/**
 * The last event of a submission's history that is the one asked for.
 *
 * @param {Object}   record One submission.
 * @param {Function} is     Says whether an event is the one.
 * @return {Object|undefined} The event.
 */
export function lastEvent( record, is ) {
	return ( record.timeline || [] )
		.filter( is )
		.reduce(
			( last, event ) =>
				! last || Number( event.id || 0 ) >= Number( last.id || 0 )
					? event
					: last,
			undefined
		);
}

const listOf = ( words ) =>
	words.length === 0
		? ''
		: words.reduce( ( before, word ) =>
				sprintf(
					/* translators: two parts of a list. 1: what comes before. 2: the next one. */
					__( '%1$s, %2$s', 'corex' ),
					before,
					word
				)
			);

const namesOf = ( spam, result ) =>
	listOf(
		CHECKS.filter( ( { key } ) => spam[ key ] === result ).map(
			( { name } ) => name
		)
	);

function spamCheck( record ) {
	const line = ( look, text, detail = '' ) => [
		{ key: 'spam', ...look, text, detail },
	];
	if ( isAnonymized( record ) ) {
		return [];
	}
	const spam = record.spam || {};
	const failed = namesOf( spam, 'failed' );
	if ( failed !== '' ) {
		return line(
			NOT_PASSED,
			sprintf(
				/* translators: %s: the checks a submission did not pass, e.g. "honeypot, captcha". */
				__( 'Did not pass the spam check: %s.', 'corex' ),
				failed
			),
			spam.captcha_detail || ''
		);
	}
	const passed = namesOf( spam, 'passed' );
	// Nothing recorded, nothing said: a form may check itself in ways this site never hears of.
	if ( passed === '' ) {
		return [];
	}

	return line(
		PASSED,
		spam.captcha === 'not_configured'
			? sprintf(
					/* translators: %s: the checks a submission passed, e.g. "honeypot". */
					__(
						'Passed the spam check: %s. No captcha is set up.',
						'corex'
					),
					passed
				)
			: sprintf(
					/* translators: %s: the checks a submission passed, e.g. "honeypot, captcha". */
					__( 'Passed the spam check: %s.', 'corex' ),
					passed
				)
	);
}

/**
 * Who did something, by the name they go by now.
 *
 * @param {Object} event  One event of the history.
 * @param {Object} record The submission it belongs to.
 * @return {string} The name; words for an account that is gone; '' where nobody was recorded.
 */
export function actorOf( event, record ) {
	const name = ( record.actors || {} )[ event.summary?.actor_id ];
	if ( name === undefined ) {
		return '';
	}

	return name || __( 'someone who is no longer on the site', 'corex' );
}

// Somebody's own judgement, beside the form's: said while the submission is still marked so.
function markedAsSpam( record ) {
	const event =
		record.status === 'spam' &&
		lastEvent(
			record,
			( item ) => item.stage === 'status' && item.summary?.to === 'spam'
		);
	if ( ! event ) {
		return [];
	}
	const actor = actorOf( event, record );

	return [
		{
			key: 'marked',
			...NOT_PASSED,
			text: actor
				? sprintf(
						/* translators: %s: a person's name. */
						__( 'Marked as spam by %s', 'corex' ),
						actor
					)
				: __( 'Marked as spam', 'corex' ),
			at: event.created_at,
		},
	];
}

const NO_ANSWERS = [ '', '0', 'false', 'no', 'off' ];
const isGiven = ( value ) =>
	! NO_ANSWERS.includes(
		String( value ?? '' )
			.trim()
			.toLowerCase()
	);
const isStored = ( value ) => String( value ?? '' ).trim() !== '';

/**
 * What somebody agreed to. The form's own record of it is said where there is one; it is written
 * for some fields only, so without one the stored answer to a consent question speaks. A question
 * with nothing stored is not mentioned: a box left empty is not kept as a refusal.
 *
 * @param {Object} record One submission.
 * @return {Object[]} One line for each.
 */
function consents( record ) {
	if ( isAnonymized( record ) ) {
		return [];
	}
	const recorded = record.consent_snapshot || {};
	const values = record.values || {};
	const asked = ( record.questions || [] )
		.filter(
			( { key, type } ) =>
				type === 'consent' &&
				! recorded[ key ] &&
				isStored( values[ key ] )
		)
		.map( ( { key, label } ) => [ key, { label, value: values[ key ] } ] );

	return [ ...Object.entries( recorded ), ...asked ].map(
		( [ key, consent ] ) => {
			const what = consent?.statement || consent?.label || key;

			return isGiven( consent?.value )
				? {
						key: `consent:${ key }`,
						...PASSED,
						text: sprintf(
							/* translators: %s: what somebody agreed to, in the form's words. */
							__( 'Agreed to: %s', 'corex' ),
							what
						),
						// Agreed to in the form itself, so when it was sent.
						at: record.created_at,
					}
				: {
						key: `consent:${ key }`,
						...NOT_KNOWN,
						text: sprintf(
							/* translators: %s: what the form asked somebody to agree to. */
							__( 'Did not agree to: %s', 'corex' ),
							what
						),
					};
		}
	);
}

function emailLine( key, email, reason = '' ) {
	const outcome = OUTCOMES[ email.state ];
	const known = Boolean( email.attempt_id );
	if ( ! outcome && ! known ) {
		return [];
	}
	const words = EMAILS[ email.kind ] || EMAILS.team_notification;
	const to = listOf( email.recipients || [] );
	/* eslint-disable @wordpress/valid-sprintf -- the sentence is one of EMAILS, each with its one place. */
	const text =
		outcome === 'sent' && to !== ''
			? sprintf( words.sentTo, to )
			: words[ outcome ] || relatedEmailName( email );
	/* eslint-enable @wordpress/valid-sprintf */

	return [
		{
			key,
			...( LOOKS[ outcome ] || NOT_KNOWN ),
			text,
			detail: [
				outcome === 'sent' ? '' : reason,
				known ? whyNotResent( email ) : '',
			]
				.filter( Boolean )
				.join( ' ' ),
			...( known ? { email } : {} ),
		},
	];
}

function teamNotification( record ) {
	const key = 'team_notification';
	const delivery = record.delivery || {};
	const reason = delivery.safe_reason || '';
	const bound = record.related_emails?.bindings?.[ key ];
	const said = bound ? emailLine( key, { kind: key, ...bound }, reason ) : [];
	if ( said.length > 0 ) {
		return said;
	}
	// A form defined in code writes how its email went in the history, and nowhere else.
	const written = lastEvent(
		record,
		( event ) => event.stage === 'notification'
	)?.summary?.delivery_status;
	const state = OUTCOMES[ delivery.status ] ? delivery.status : written;
	if ( OUTCOMES[ state ] ) {
		return emailLine( key, { kind: key, state }, reason );
	}

	return isAnonymized( record )
		? []
		: [
				{
					key,
					...NOT_KNOWN,
					text: __(
						'No notification was recorded for this submission.',
						'corex'
					),
				},
			];
}

function otherEmails( record ) {
	return Object.entries( record.related_emails?.bindings || {} )
		.filter( ( [ key, email ] ) => key !== 'team_notification' && email )
		.flatMap( ( [ key, email ] ) => emailLine( key, email ) );
}

/**
 * @param {Object} record One submission, as the detail route answers it.
 * @return {Array<{key:string,tone:string,icon:string,text:string,detail?:string,at?:string,email?:Object}>} What to say, in order.
 */
export function checksOf( record ) {
	return [
		...spamCheck( record ),
		...markedAsSpam( record ),
		...consents( record ),
		...teamNotification( record ),
		...otherEmails( record ),
	];
}
