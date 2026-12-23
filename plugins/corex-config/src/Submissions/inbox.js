import { __, _n, sprintf } from '@wordpress/i18n';
import { withQuery } from '../admin/restAddress.js';

/** The two views of the inbox (spec 105): what is in it, and what was moved to the trash. */
export const VIEW_INBOX = 'inbox';
export const VIEW_TRASH = 'trash';

export const initialInboxState = {
	status: 'idle',
	// Whether the view shown has been answered at all. Until it has, nothing is known of it:
	// not that it is empty, not how many it holds.
	hasPage: false,
	// Whether the read that is out is for other rows than these (a filter, a page), and not
	// the same rows read again behind a change.
	asked: false,
	items: [],
	total: 0,
	page: 1,
	perPage: 25,
	selectedIds: [],
	// Why the list could not be read: said until it is read again.
	error: '',
	// Why the last action did not happen. The list is what it was.
	refused: '',
	// How many times the list has been answered, read or not: a new number is a new answer.
	answers: 0,
	message: '',
	// The submissions the last action moved to the trash: what "Undo" puts back.
	undo: [],
	// Whether this person may delete a submission for good, as the server says.
	mayDelete: false,
	// How many days the trash keeps a submission; 0 for until somebody deletes it.
	trashDays: 0,
	// The line of counts under the title, and how many are unread; null where it could not be counted.
	counts: { line: '', unread: null },
	// Whom the list can be filtered by, and whom a submission can be given to: codes with names.
	owners: [],
	assignable: [],
	drawer: {
		open: false,
		id: 0,
		status: 'idle',
		record: null,
		error: '',
	},
};

export function inboxReducer( state, action ) {
	switch ( action.type ) {
		case 'loading':
			return {
				...state,
				status: 'loading',
				asked: Boolean( action.asked ),
				error: '',
				refused: '',
				message: '',
				undo: [],
			};
		case 'loaded': {
			const page = normalizeInboxPage( action.page );
			const visible = new Set( page.items.map( ( item ) => item.id ) );
			return {
				...state,
				...page,
				status: 'ready',
				answers: state.answers + 1,
				hasPage: true,
				selectedIds: state.selectedIds.filter( ( id ) =>
					visible.has( id )
				),
				error: '',
			};
		}
		case 'failed':
			return {
				...state,
				status: 'error',
				answers: state.answers + 1,
				error: action.message || '',
			};
		case 'refused':
			return { ...state, refused: action.message || '' };
		case 'selectionChanged':
			return { ...state, selectedIds: action.ids };
		case 'message':
			return {
				...state,
				message: action.message || '',
				undo: Array.isArray( action.undo ) ? action.undo : [],
			};
		case 'detailLoading':
			return {
				...state,
				// Why something was refused on the one before is not about this one.
				refused: '',
				drawer: {
					open: true,
					id: action.id,
					status: 'loading',
					record: null,
					error: '',
				},
			};
		// Two submissions can be on their way when somebody moves on quickly: only the one asked
		// for last is shown, and none once the panel is closed.
		case 'detailLoaded':
			if (
				! state.drawer.open ||
				Number( action.record.id ) !== Number( state.drawer.id )
			) {
				return state;
			}
			return {
				...state,
				drawer: {
					...state.drawer,
					status: 'ready',
					record: action.record,
					error: '',
				},
			};
		case 'detailFailed':
			if ( Number( action.id ) !== Number( state.drawer.id ) ) {
				return state;
			}
			return {
				...state,
				drawer: {
					...state.drawer,
					status: 'error',
					// What was removed for good is not shown again for want of a new answer.
					record: action.gone ? null : state.drawer.record,
					error: action.message || '',
				},
			};
		// The inbox and its trash are two lists. What was read of one says nothing of the other.
		case 'viewChanged':
			return {
				...state,
				hasPage: false,
				items: [],
				total: 0,
				selectedIds: [],
				drawer: { ...initialInboxState.drawer },
			};
		case 'drawerClosed':
			return {
				...state,
				drawer: { ...initialInboxState.drawer },
			};
		default:
			return state;
	}
}

/**
 * The list's state as a loadable surface has one (spec 108): a placeholder until the view has
 * been answered, its rows kept and waiting while others are on their way, and an error in
 * their place only when there were never any. Rows read again behind a change to a submission
 * are not waiting: they are the same rows, and stay in reach. A request that fails after that is said above the
 * rows, which are still what the site last answered.
 *
 * @param {Object} state The inbox's state.
 * @return {string} `loading`, `refreshing`, `ready` or `error`.
 */
export function listStatus( state ) {
	if ( ! state.hasPage ) {
		return state.status === 'error' ? 'error' : 'loading';
	}

	return state.status === 'loading' && state.asked ? 'refreshing' : 'ready';
}

/**
 * Which of the submissions found a page shows: its first and its last, counted from one.
 *
 * @param {{total:number}}                state   How many there are.
 * @param {{page:number, perPage:number}} filters The page shown.
 * @return {{first:number,last:number}} The two places.
 */
export function shownOf( { total }, { page, perPage } ) {
	const first = ( page - 1 ) * perPage + 1;
	const last = Math.min( total, first + perPage - 1 );

	return { first: Math.min( first, last ), last };
}

/**
 * What a changed filter or another page found, for somebody who cannot see the list change.
 *
 * @param {{total:number}}                state   How many there are.
 * @param {{page:number, perPage:number}} filters The page shown.
 * @return {string} One sentence.
 */
export function foundWords( state, filters ) {
	const { total } = state;
	if ( total === 0 ) {
		return __( 'No submissions found.', 'corex' );
	}
	const { first, last } = shownOf( state, filters );
	const found = sprintf(
		/* translators: %d: how many submissions were found. */
		_n( '%d submission found.', '%d submissions found.', total, 'corex' ),
		total
	);

	return total === 1
		? found
		: `${ found } ${ sprintf(
				/* translators: 1: the place of the first submission shown. 2: of the last. */
				__( 'Showing %1$d to %2$d.', 'corex' ),
				first,
				last
			) }`;
}

/**
 * The one submission the inbox should open with its detail already showing, or 0.
 *
 * An assignment notification says "a submission needs your reply", and until this existed the only
 * link it could honestly offer was the unfiltered inbox — which hands somebody a list and asks them
 * to find the row the notification was already holding (spec 087, FR-014).
 *
 * Returns 0 rather than null for anything unparseable, so a caller tests one falsy value and a
 * hand-edited address opens the plain inbox instead of an error.
 *
 * @param {string} url The current address.
 * @return {number} The submission id to open, or 0.
 */
export function inboxSubmissionFromUrl( url ) {
	let id = '';
	try {
		id =
			new URL( String( url ), 'http://localhost' ).searchParams.get(
				'corex_submission'
			) || '';
	} catch {
		return 0;
	}

	return /^\d+$/.test( id ) ? Number( id ) : 0;
}

export function buildInboxUrl( base, filters ) {
	const params = new URLSearchParams();
	const values = [
		[ 'search', filters.search ],
		[ 'flow', filters.flow ],
		[ 'status', filters.status ],
		[ 'owner', filters.owner ],
		[ 'date_from', filters.dateFrom ],
		[ 'date_to', filters.dateTo ],
		[ 'include_test', filters.includeTest ? '1' : '' ],
		[ 'unread', filters.unread ? '1' : '' ],
		[ 'view', filters.view === VIEW_TRASH ? VIEW_TRASH : '' ],
		[ 'page', filters.page ],
		[ 'per_page', filters.perPage ],
	];
	values.forEach( ( [ key, value ] ) => {
		if ( value !== undefined && value !== null && value !== '' ) {
			params.set( key, String( value ) );
		}
	} );

	return withQuery( base, params );
}

/**
 * The address of what was sent in one attempt to email about a submission.
 *
 * @param {string}        base      The Submissions routes' base.
 * @param {number}        id        The submission.
 * @param {string|number} attemptId The attempt whose log is asked for.
 * @return {string} The request URL.
 */
export function buildEmailLogUrl( base, id, attemptId ) {
	return withQuery(
		`${ base }/${ id }/email-log`,
		`attempt_id=${ encodeURIComponent( attemptId ) }`
	);
}

export function normalizeInboxPage( payload = {} ) {
	const items = Array.isArray( payload.items )
		? payload.items
				.filter( ( item ) => Number( item?.id ) > 0 )
				.map( ( item ) => ( {
					...item,
					id: Number( item.id ),
					is_test: Boolean( item.is_test ),
					status: item.status || 'new',
					owner_type: item.owner_type || 'none',
					owner_key: item.owner_key || '',
					owner_name: item.owner_name || '',
					message: item.message || '',
				} ) )
		: [];

	return {
		items,
		total: Math.max( 0, Number( payload.total ) || 0 ),
		mayDelete: Boolean( payload.can_delete_permanently ),
		trashDays: Math.max( 0, Number( payload.trash_days ) || 0 ),
		counts: {
			line: payload.counts?.line || '',
			unread: Number.isInteger( payload.counts?.unread )
				? payload.counts.unread
				: null,
		},
		owners: Array.isArray( payload.owners ) ? payload.owners : [],
		assignable: Array.isArray( payload.assignable )
			? payload.assignable
			: [],
		page: Math.max( 1, Number( payload.page ) || 1 ),
		perPage: Math.max( 1, Number( payload.per_page ) || 25 ),
	};
}

export function toggleSubmission( selectedIds, id ) {
	const selected = new Set( selectedIds.map( Number ) );
	if ( selected.has( Number( id ) ) ) {
		selected.delete( Number( id ) );
	} else {
		selected.add( Number( id ) );
	}

	return [ ...selected ].sort( ( left, right ) => left - right );
}

export function buildExportPayload( options ) {
	return {
		scope: options.scope,
		selected_ids:
			options.scope === 'selected'
				? [ ...options.selectedIds ]
						.map( Number )
						.sort( ( a, b ) => a - b )
				: [],
		columns: [ ...options.columns ],
		query: options.scope === 'filtered' ? { ...options.filters } : {},
		include_test: Boolean( options.includeTest ),
		personal_data_acknowledged: Boolean( options.acknowledged ),
		format: options.format || 'csv',
		separator: options.separator || 'comma',
	};
}

/**
 * The bulk actions a view offers. In the trash a submission can only be restored: nothing else
 * may change it while it is there (spec 105, FR-006).
 *
 * @param {string}  view        `inbox` or `trash`.
 * @param {boolean} [mayDelete] Whether this person may delete a submission for good.
 * @return {Array<{value:string,label:string}>} The actions, in the order they are offered.
 */
export function bulkActionsFor( view, mayDelete = false ) {
	if ( view === VIEW_TRASH ) {
		const restore = { value: 'restore', label: __( 'Restore', 'corex' ) };

		return mayDelete
			? [
					restore,
					{
						value: 'delete',
						label: __( 'Delete permanently', 'corex' ),
					},
				]
			: [ restore ];
	}

	return [
		{ value: 'mark_read', label: __( 'Mark read', 'corex' ) },
		{ value: 'assign', label: __( 'Assign', 'corex' ) },
		{ value: 'mark_spam', label: __( 'Mark spam', 'corex' ) },
		{ value: 'archive', label: __( 'Archive', 'corex' ) },
		{ value: 'trash', label: __( 'Move to trash', 'corex' ) },
	];
}

/**
 * The owner a choice in the list stands for, as the server takes one.
 *
 * @param {string} choice `user:5`, `team:sales`, `role:editor` or `none`.
 * @return {{owner_type:string,owner_key:string}} The two halves.
 */
export function ownerOf( choice ) {
	const [ type, ...key ] = choice.split( ':' );

	return { owner_type: type, owner_key: key.join( ':' ) };
}

/**
 * The page to go to when the one shown has nothing on it, as after its last rows were moved away.
 *
 * @param {Object} state The inbox's state.
 * @param {number} page  The page asked for.
 * @return {number} The last page there is, or the same page when it is right.
 */
export function pageInReach( state, page ) {
	if ( state.status !== 'ready' || state.items.length > 0 ) {
		return page;
	}

	return Math.min(
		page,
		Math.max( 1, Math.ceil( state.total / state.perPage ) )
	);
}

/**
 * What a person is asked before submissions are moved to the trash or out of it: how many, and
 * what becomes of them (FR-002).
 *
 * @param {string} action `trash` or `restore`.
 * @param {number} count  How many submissions.
 * @return {{title:string,body:string,confirm:string}} The dialog's words.
 */
export function trashConfirmation( action, count ) {
	if ( action === 'restore' ) {
		return {
			title: __( 'Restore from the trash', 'corex' ),
			body: sprintf(
				/* translators: %d: number of submissions. */
				_n(
					'%d submission will go back to the inbox, as it was.',
					'%d submissions will go back to the inbox, as they were.',
					count,
					'corex'
				),
				count
			),
			confirm: __( 'Restore', 'corex' ),
		};
	}

	return {
		title: __( 'Move to the trash', 'corex' ),
		body: sprintf(
			/* translators: %d: number of submissions. */
			_n(
				'%d submission will leave the inbox. It can be restored from the trash.',
				'%d submissions will leave the inbox. They can be restored from the trash.',
				count,
				'corex'
			),
			count
		),
		confirm: __( 'Move to trash', 'corex' ),
	};
}

/**
 * What the inbox says once submissions have been moved to the trash or restored.
 *
 * @param {string} action `trash` or `restore`.
 * @param {number} count  How many submissions.
 * @return {string} The notice.
 */
export function trashNotice( action, count ) {
	return action === 'restore'
		? sprintf(
				/* translators: %d: number of submissions. */
				_n(
					'%d submission restored.',
					'%d submissions restored.',
					count,
					'corex'
				),
				count
			)
		: sprintf(
				/* translators: %d: number of submissions. */
				_n(
					'%d submission moved to the trash.',
					'%d submissions moved to the trash.',
					count,
					'corex'
				),
				count
			);
}

/**
 * What a person is told before a submission is anonymized: what goes, what stays, that it cannot
 * be undone, and where a copy may still be (spec 133, FR-030).
 *
 * @return {{title:string,body:string,removes:string[],keeps:string[],exports:string,acknowledge:string,confirm:string}} The dialog's words.
 */
export function anonymizeConfirmation() {
	return {
		title: __( 'Anonymize this submission', 'corex' ),
		body: __(
			'Who sent it and what they said are removed for good. This cannot be undone.',
			'corex'
		),
		removes: [
			__( 'The sender’s name and address', 'corex' ),
			__(
				'The answers, with any hidden fields, campaign data, consent record and spam check',
				'corex'
			),
			__( 'Files that were uploaded with it', 'corex' ),
			__( 'Team notes, replies and drafts', 'corex' ),
			__(
				'The records and captured copies of emails sent about it',
				'corex'
			),
		],
		keeps: [
			__( 'The form it came from and when it was sent', 'corex' ),
			__( 'Its status and its owner', 'corex' ),
			__( 'What was done with it, when and by whom', 'corex' ),
		],
		exports: __(
			'Export files made earlier may still hold what is removed here. Each is kept 30 days from the day it was made, and can be deleted sooner under Export, Recent exports.',
			'corex'
		),
		acknowledge: __( 'I understand this cannot be undone', 'corex' ),
		confirm: __( 'Anonymize', 'corex' ),
	};
}

/**
 * What a person is told before submissions are deleted for good: how many, everything that goes
 * with them, that it cannot be undone, and where a copy may still be (spec 105, FR-012, FR-014).
 *
 * @param {number} count How many submissions.
 * @return {{title:string,body:string,removes:string[],exports:string,acknowledge:string,confirm:string}} The dialog's words.
 */
export function deleteConfirmation( count ) {
	return {
		title: __( 'Delete permanently', 'corex' ),
		body: sprintf(
			/* translators: %d: number of submissions. */
			_n(
				'%d submission will be deleted for good. This cannot be undone.',
				'%d submissions will be deleted for good. This cannot be undone.',
				count,
				'corex'
			),
			count
		),
		removes: [
			__(
				'The answers, with any hidden fields, campaign data and consent record',
				'corex'
			),
			__( 'Team notes and the history of what was done', 'corex' ),
			__( 'Files that were uploaded with it', 'corex' ),
			__(
				'The records and captured copies of emails sent about it',
				'corex'
			),
		],
		exports: __(
			'Export files made earlier may still hold what is deleted here. Each is kept 30 days from the day it was made, and can be deleted sooner under Export, Recent exports.',
			'corex'
		),
		acknowledge: __( 'I understand this cannot be undone', 'corex' ),
		confirm: sprintf(
			/* translators: %d: number of submissions. */
			_n(
				'Delete %d submission',
				'Delete %d submissions',
				count,
				'corex'
			),
			count
		),
	};
}

/**
 * What the inbox says once a permanent deletion has run. A submission is left in the trash when
 * a file uploaded with it could not be removed, or when it was no longer there (FR-015, FR-016).
 *
 * @param {number} deleted How many were deleted.
 * @param {number} failed  How many were not.
 * @return {string} The notice.
 */
export function deleteNotice( deleted, failed ) {
	const done = sprintf(
		/* translators: %d: number of submissions. */
		_n(
			'%d submission deleted for good.',
			'%d submissions deleted for good.',
			deleted,
			'corex'
		),
		deleted
	);
	if ( failed === 0 ) {
		return done;
	}

	return (
		done +
		' ' +
		sprintf(
			/* translators: %d: number of submissions that were not deleted. */
			_n(
				'%d was not deleted: a file uploaded with it could not be removed, or it is no longer in the trash.',
				'%d were not deleted: a file uploaded with them could not be removed, or they are no longer in the trash.',
				failed,
				'corex'
			),
			failed
		)
	);
}

/** Why somebody who manages the inbox is not offered a permanent delete (FR-010). */
export function cannotDeleteReason() {
	return __(
		'Deleting a submission for good needs a permission you do not have. An administrator can grant it on the Access screen, or delete it for you.',
		'corex'
	);
}

/**
 * How long the trash keeps a submission, in a line above the trash (spec 105, FR-004).
 *
 * @param {number} days The number of days; 0 for until somebody deletes it.
 * @return {string} The line.
 */
export function trashKeeps( days ) {
	return days > 0
		? sprintf(
				/* translators: %d: number of days. */
				_n(
					'A submission in the trash is deleted for good %d day after it was moved there.',
					'A submission in the trash is deleted for good %d days after it was moved there.',
					days,
					'corex'
				),
				days
			)
		: __(
				'A submission in the trash stays there until somebody restores it or deletes it for good.',
				'corex'
			);
}

/**
 * The day a trashed submission will be deleted for good: the trash's period counted from the
 * day it went in, which is how the server decides too.
 *
 * @param {string|null} trashedAt When it was moved to the trash.
 * @param {number}      days      How many days the trash keeps a submission; 0 for no limit.
 * @return {string} The moment, as an ISO date and time; '' when there is none to give.
 */
export function deletesAt( trashedAt, days ) {
	const from = trashedAt ? new Date( trashedAt ) : null;
	if ( ! from || Number.isNaN( from.getTime() ) || ! ( days > 0 ) ) {
		return '';
	}

	return new Date( from.getTime() + days * 86400000 ).toISOString();
}
