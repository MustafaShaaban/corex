/**
 * What the detail pane says about one submission, as plain functions (spec 103, US5).
 *
 * The pane used to print what it was handed: answers under their field keys, an owner as a type
 * and a key, three sections saying "No data recorded." These turn the record into what a person
 * reads, in one place, tested without a browser.
 */
import { __, sprintf } from '@wordpress/i18n';
import { DELIVERY_META, STATUS_LABELS } from '../badges.js';
import { formatDateTime } from '../../admin/adminDateTime.js';
import { actorOf, lastEvent } from './checks.js';
import { emailHistoryLine } from './replyState.js';

/** Question types whose answer is a way to reach the sender. */
const EMAIL_TYPES = [ 'email' ];
const PHONE_TYPES = [ 'tel', 'phone' ];

/** The value of the assignment control that means nobody. */
export const UNASSIGNED = 'none';

/**
 * The answers, in the form's order and under the form's wording (FR-041).
 *
 * An answer the form no longer asks for is kept, after the ones it does, under its stored key.
 * A question nobody answered is left out: the pane shows what was said.
 *
 * @param {Object} record One submission, as the detail route answers it.
 * @return {Array<{key:string,label:string,value:*}>} One entry per answer.
 */
export function answersOf( record ) {
	const values = record.values || {};
	const asked = record.questions || [];
	const known = new Set( asked.map( ( question ) => question.key ) );

	return [
		...asked
			.filter( ( question ) => question.key in values )
			.map( ( question ) => ( {
				key: question.key,
				label: question.label || question.key,
				value: values[ question.key ],
			} ) ),
		...Object.keys( values )
			.filter( ( key ) => ! known.has( key ) )
			.map( ( key ) => ( { key, label: key, value: values[ key ] } ) ),
	];
}

function answerOfType( record, types ) {
	const question = ( record.questions || [] ).find( ( item ) =>
		types.includes( item.type )
	);
	const value = question ? ( record.values || {} )[ question.key ] : '';

	return typeof value === 'string' ? value.trim() : '';
}

/**
 * How to reach the sender, when the form asked (FR-040).
 *
 * @param {Object} record One submission.
 * @return {{email:string,phone:string,phoneHref:string}} Empty strings for what the form did not ask.
 */
export function contactOf( record ) {
	const email =
		( record.submitter_email || '' ).trim() ||
		answerOfType( record, EMAIL_TYPES );
	const phone = answerOfType( record, PHONE_TYPES );

	return {
		email,
		phone,
		// A `tel:` link takes digits and a leading plus; what the visitor typed is what is shown.
		phoneHref: phone.replace( /[^\d+]/g, '' ),
	};
}

/**
 * The owner a submission has, as the one value of the assignment control.
 *
 * @param {Object} record One submission.
 * @return {string} `none`, or `<type>:<key>`.
 */
export function ownerValue( record ) {
	const type = record.owner_type || UNASSIGNED;

	return type === UNASSIGNED
		? UNASSIGNED
		: `${ type }:${ record.owner_key || '' }`;
}

/**
 * The name of the owner a submission has, as the server gives it. "No longer on the site" is said
 * of an account that is gone and of nothing else.
 *
 * @param {Object} record One submission.
 * @return {string} The name; never the stored type and key, which name nobody (spec 133, FR-030).
 */
function ownerLabel( record ) {
	const named =
		record.owner_name || record.owner_names?.[ ownerValue( record ) ];
	if ( named ) {
		return named;
	}

	return record.owner_type === 'user'
		? __( 'Someone who is no longer on the site', 'corex' )
		: __( 'Owner', 'corex' );
}

/**
 * Who a submission can be assigned to: whom the bulk action offers, by the names they go by. An
 * owner it already has that is not one of them (a person who may no longer hold one, a team that
 * is gone) stays in the list, so opening the pane never makes an assignment look lost.
 *
 * @param {Object} record One submission.
 * @return {Array<{value:string,label:string}>} The options of the assignment control.
 */
export function ownerOptions( record ) {
	const current = ownerValue( record );
	const options = record.assignable
		? [ ...record.assignable ]
		: [
				{ value: UNASSIGNED, label: __( 'Unassigned', 'corex' ) },
				...( record.owners || [] ).map( ( person ) => ( {
					value: `user:${ person.key }`,
					label: person.label,
				} ) ),
			];

	if ( ! options.some( ( option ) => option.value === current ) ) {
		options.push( { value: current, label: ownerLabel( record ) } );
	}

	return options;
}

/**
 * The assignment the workflow route takes, from a value of the assignment control.
 *
 * @param {string} value `none`, or `<type>:<key>`.
 * @return {{owner_type:string,owner_key:string}} What to send.
 */
export function assignmentOf( value ) {
	if ( value === UNASSIGNED ) {
		return { owner_type: UNASSIGNED, owner_key: '' };
	}
	const at = value.indexOf( ':' );

	return {
		owner_type: value.slice( 0, at ),
		owner_key: value.slice( at + 1 ),
	};
}

/**
 * The technical details that were recorded, each as a named group (FR-044). A group with nothing
 * in it is left out; when none is left, the pane says so on one line and draws no section.
 *
 * @param {Object} record One submission.
 * @return {Array<{id:string,title:string,entries:Array<[string,*]>}>} The groups that hold something.
 */
export function technicalGroups( record ) {
	return [
		{
			id: 'hidden_metadata',
			title: __( 'Hidden fields', 'corex' ),
			value: record.hidden_metadata,
		},
		{
			id: 'utm',
			title: __( 'Campaign data', 'corex' ),
			value: record.utm,
		},
		{
			id: 'consent_snapshot',
			title: __( 'Consent record', 'corex' ),
			value: record.consent_snapshot,
		},
	]
		.map( ( { id, title, value } ) => ( {
			id,
			title,
			entries: Object.entries( value || {} ),
		} ) )
		.filter( ( group ) => group.entries.length > 0 );
}

/** What the history says for the events that carry nothing but the fact that they happened. */
const HISTORY_LINES = {
	submitted: __( 'Submitted', 'corex' ),
	read: __( 'Marked read', 'corex' ),
	unread: __( 'Marked unread', 'corex' ),
	note: __( 'Note added', 'corex' ),
	trash: __( 'Moved to the trash', 'corex' ),
	restore: __( 'Restored from the trash', 'corex' ),
};

function assignmentLine( to, record ) {
	if ( to === UNASSIGNED ) {
		return __( 'Unassigned', 'corex' );
	}
	const name =
		record.owner_names?.[ to ] ||
		ownerOptions( record ).find( ( option ) => option.value === to )?.label;

	// The event stores a type and a key. Somebody who can no longer own submissions has no name
	// here, and "user:99" is not one.
	return name
		? sprintf(
				/* translators: %s: the person a submission was assigned to. */
				__( 'Assigned to %s', 'corex' ),
				name
			)
		: __( 'Assignment changed', 'corex' );
}

function retentionLine( state ) {
	if ( state === 'anonymized' ) {
		return __( 'Anonymized', 'corex' );
	}

	return state === 'archived'
		? __( 'Archived', 'corex' )
		: __( 'Another change was recorded', 'corex' );
}

function whatHappened( event, record ) {
	const stage = event.stage || event.kind || '';
	const summary = event.summary || {};

	if ( stage === 'status' ) {
		return sprintf(
			/* translators: 1: the status a submission had. 2: the status it has now. */
			__( 'Status changed from %1$s to %2$s', 'corex' ),
			STATUS_LABELS[ summary.from ] || summary.from,
			STATUS_LABELS[ summary.to ] || summary.to
		);
	}
	if ( stage === 'assignment' ) {
		return assignmentLine( summary.to, record );
	}
	if (
		stage === 'notification' &&
		DELIVERY_META[ summary.delivery_status ]
	) {
		return DELIVERY_META[ summary.delivery_status ].label;
	}
	if ( stage === 'email' ) {
		return emailHistoryLine( event );
	}
	if ( stage === 'trash' && summary.via === 'retention' ) {
		return __( 'Moved to the trash when its period ended', 'corex' );
	}
	if ( stage === 'retention' ) {
		return retentionLine( summary.state );
	}

	return (
		HISTORY_LINES[ stage ] || __( 'Another change was recorded', 'corex' )
	);
}

/**
 * One event of a submission's history as a sentence: what happened and, where it was recorded, who
 * did it (spec 133, FR-030).
 *
 * @param {Object} event  One stored event: its stage, its outcome and what it recorded.
 * @param {Object} record The submission it belongs to.
 * @return {string} What happened.
 */
export function historyLine( event, record ) {
	const what = whatHappened( event, record );
	const actor = actorOf( event, record );

	return actor
		? sprintf(
				/* translators: 1: what happened, e.g. "Marked read". 2: who did it. */
				__( '%1$s, by %2$s', 'corex' ),
				what,
				actor
			)
		: what;
}

/**
 * Which version of the form a submission was sent with. The date is when that version was saved,
 * which is the one kept: when it was published is not.
 *
 * @param {Object} record One submission.
 * @return {string} The line, or '' when no version is known.
 */
export function formVersionLine( record ) {
	const version = record.form_version;
	if ( ! version ) {
		return '';
	}
	const saved = formatDateTime( version.saved_at, 'date', '' );

	return saved.isPresent
		? sprintf(
				/* translators: 1: a version number. 2: a date. */
				__( 'Sent with version %1$d of the form, saved %2$s', 'corex' ),
				version.number,
				saved.human
			)
		: sprintf(
				/* translators: %d: a version number. */
				__( 'Sent with version %d of the form', 'corex' ),
				version.number
			);
}

/**
 * How long a submission is kept, in words (spec 133, FR-030). A period is applied by a person, so
 * its end is when that becomes possible and not when something happens.
 *
 * @param {Object} record One submission.
 * @param {number} now    The time now, in milliseconds.
 * @return {string} The words; '' in the trash, whose own period the list says.
 */
export function keptWords( record, now = Date.now() ) {
	if ( record.retention_state === 'anonymized' ) {
		const done = formatDateTime(
			lastEvent(
				record,
				( { stage, summary } ) =>
					stage === 'retention' && summary?.state === 'anonymized'
			)?.created_at,
			'date',
			''
		);

		return done.isPresent
			? sprintf(
					/* translators: %s: a date. */
					__( 'Anonymized on %s', 'corex' ),
					done.human
				)
			: __( 'Anonymized', 'corex' );
	}
	if ( record.trashed ) {
		return '';
	}
	if ( record.retention_state === 'archived' ) {
		return __( 'Archived', 'corex' );
	}
	const due = formatDateTime( record.retention?.due_at, 'date', '' );
	if ( ! due.isPresent ) {
		return __( 'Kept until someone deletes it', 'corex' );
	}

	return Date.parse( record.retention.due_at ) > now
		? sprintf(
				/* translators: %s: a date to come. */
				__(
					'Past its period from %s, when someone applies it',
					'corex'
				),
				due.human
			)
		: sprintf(
				/* translators: %s: a date that has passed. */
				__(
					'Past its period since %s, until someone applies it',
					'corex'
				),
				due.human
			);
}

/**
 * @param {Object} record One submission.
 * @return {string} When it was exported; '' when it was not, which is not news.
 */
export function exportedWords( record ) {
	const exported = formatDateTime( record.exported_at, 'date', '' );

	return exported.isPresent
		? sprintf(
				/* translators: %s: a date. */
				__( 'Exported on %s', 'corex' ),
				exported.human
			)
		: '';
}

/**
 * @param {number} at    A place in the list, counted from one.
 * @param {number} total How many the list holds.
 * @return {string} For example "1 of 223".
 */
export function positionWords( at, total ) {
	return sprintf(
		/* translators: 1: a submission's place in the list. 2: how many the list holds. */
		__( '%1$d of %2$d', 'corex' ),
		at,
		total
	);
}
