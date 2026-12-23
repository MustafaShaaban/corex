import {
	useCallback,
	useEffect,
	useReducer,
	useRef,
	useState,
} from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import {
	buildEmailLogUrl,
	buildInboxUrl,
	deleteNotice,
	inboxReducer,
	initialInboxState,
	normalizeInboxPage,
	trashNotice,
} from './inbox.js';
import { receivedRange } from './received.js';
import { replyOutcome } from './detail/replyState.js';
import { showOnRail } from '../admin/railCount.js';

function message( result ) {
	return (
		result.envelope.message || __( 'The Inbox request failed.', 'corex' )
	);
}

/**
 * Writes the counts the list was answered with where the page shows them: under the title and beside
 * Inbox in the menu (spec 133, FR-013). One that could not be counted leaves the menu as it was.
 *
 * @param {{line:string,unread:number|null}} counts The list's own counts.
 */
function showCounts( counts ) {
	if ( counts.unread !== null ) {
		showOnRail( 'corex-submissions', counts.unread );
	}
	const heading = document.querySelector(
		'.corex-admin__header .corex-admin__heading'
	);
	if ( ! heading ) {
		return;
	}
	let line = heading.querySelector( '.corex-admin__description' );
	if ( counts.line === '' ) {
		line?.remove();
		return;
	}
	if ( ! line ) {
		line = document.createElement( 'p' );
		line.className = 'corex-admin__description';
		heading.append( line );
	}
	line.textContent = counts.line;
}

/**
 * The notes being written, by the submission each is about: kept while the page is open, so that
 * moving on to the next one and coming back loses none (spec 133, FR-030). A note is about a
 * person: one that was anonymized or moved to the trash keeps none.
 *
 * @return {{get:Function,set:Function,forget:Function}} The notes.
 */
function useNotesBegun() {
	const [ notes ] = useState( () => new Map() );

	return {
		get: ( id ) => notes.get( Number( id ) ) || '',
		set: ( id, note ) => notes.set( Number( id ), note ),
		forget: ( ids ) =>
			ids.forEach( ( id ) => notes.delete( Number( id ) ) ),
	};
}

/**
 * The inbox's data and requests.
 *
 * @param {Object} config  The page's settings: where the routes are and the nonce.
 * @param {Object} filters The filters in force, as they were chosen: "Today" is today's date when
 *                         the list is read, and not when it was chosen.
 * @return {Object} The state, and what can be asked for.
 */
export function useInbox( config, filters ) {
	const [ state, dispatch ] = useReducer( inboxReducer, initialInboxState );
	const notes = useNotesBegun();
	// The submissions this page has just anonymized: nothing more is written down for one.
	const emptied = useRef( new Set() );
	// What was read of a submission, shown. One that was anonymized or trashed keeps no note begun.
	const show = ( record ) => {
		if ( record.trashed || record.retention_state === 'anonymized' ) {
			notes.forget( [ record.id ] );
		}
		dispatch( { type: 'detailLoaded', record } );
	};
	const shows = useRef( show );
	shows.current = show;
	// The answer of an earlier request must not replace the answer of a later one.
	const latest = useRef( 0 );
	// The filters in force now. A change made to a submission reads the list again when it is
	// answered, and the filters may have changed since it was sent: a list read by the old ones
	// would replace the one the person has just asked for.
	const inForce = useRef( filters );

	// `asked` says somebody asked for other rows: a filter, a page, the other view. Those
	// rows wait, dimmed and out of reach, for the ones that replace them. Read again behind a
	// change to a submission, the same rows stay in reach: a row pressed in that moment opens.
	const load = useCallback(
		async ( success = '', undo = [], asked = false ) => {
			const request = ++latest.current;
			dispatch( { type: 'loading', asked } );
			const result = await window.Corex.api.get(
				buildInboxUrl( config.restUrl, {
					...inForce.current,
					...receivedRange( inForce.current ),
				} ),
				{ nonce: config.nonce }
			);
			if ( request !== latest.current ) {
				return false;
			}
			if ( ! result.envelope.ok ) {
				dispatch( { type: 'failed', message: message( result ) } );
				return false;
			}
			dispatch( { type: 'loaded', page: result.envelope.data } );
			showCounts( normalizeInboxPage( result.envelope.data ).counts );
			if ( success ) {
				dispatch( { type: 'message', message: success, undo } );
			}
			return true;
		},
		[ config ]
	);

	useEffect( () => {
		inForce.current = filters;
		load( '', [], true );
	}, [ load, filters ] );

	const open = useCallback(
		async ( id ) => {
			dispatch( { type: 'detailLoading', id } );
			const result = await window.Corex.api.get(
				`${ config.restUrl }/${ id }`,
				{
					nonce: config.nonce,
				}
			);
			if ( ! result.envelope.ok ) {
				dispatch( {
					type: 'detailFailed',
					id,
					message: message( result ),
				} );
				return null;
			}
			const record = result.envelope.data.submission;
			shows.current( record );
			return record;
		},
		[ config.nonce, config.restUrl ]
	);

	const mutate = useCallback(
		async ( path, data, method = 'post' ) => {
			const result = await window.Corex.api[ method ](
				`${ config.restUrl }${ path }`,
				data,
				{ nonce: config.nonce }
			);
			if ( ! result.envelope.ok ) {
				dispatch( { type: 'refused', message: message( result ) } );
				return null;
			}
			return result.envelope.data;
		},
		[ config.nonce, config.restUrl ]
	);

	// Fetches the open submission again without putting the pane back into its loading state.
	// Reopening it did that after every change: the pane blanked, and focus fell out of it.
	// `gone` says what the panel shows was removed, so it may not stay when this is not answered.
	const reload = useCallback(
		async ( id, gone = false ) => {
			const result = await window.Corex.api.get(
				`${ config.restUrl }/${ id }`,
				{ nonce: config.nonce }
			);
			if ( result.envelope.ok ) {
				shows.current( result.envelope.data.submission );
			} else if ( gone ) {
				dispatch( {
					type: 'detailFailed',
					id,
					gone,
					message: message( result ),
				} );
			}
		},
		[ config.nonce, config.restUrl ]
	);

	const refreshRecord = useCallback(
		async ( id, success, gone = false ) => {
			await load( success );
			await reload( id, gone );
		},
		[ load, reload ]
	);

	// Opening a submission is reading it (spec 103, FR-047). The pane's header offers to mark it
	// unread again, for somebody who only looked.
	const openAndRead = useCallback(
		async ( id ) => {
			const record = await open( id );
			// A trashed submission is read and nothing else: looking at it changes nothing.
			if ( record && ! record.read_at && ! record.trashed ) {
				const marked = await mutate(
					`/${ id }`,
					{
						mark_read: true,
						expected_updated_at: record.updated_at,
					},
					'patch'
				);
				if ( marked ) {
					await refreshRecord( id, '' );
				}
			}
			return record;
		},
		[ open, mutate, refreshRecord ]
	);

	return {
		state,
		notes,
		dispatch,
		load,
		open: openAndRead,
		close: () => dispatch( { type: 'drawerClosed' } ),
		update: async ( id, data ) => {
			const result = await mutate( `/${ id }`, data, 'patch' );
			if ( result ) {
				await refreshRecord( id, __( 'Submission updated.', 'corex' ) );
			}
			return result;
		},
		addNote: async ( id, data ) => {
			const result = await mutate( `/${ id }/notes`, data );
			if ( result ) {
				notes.forget( [ id ] );
				await refreshRecord(
					id,
					__( 'Internal note added.', 'corex' )
				);
			}
			return result;
		},
		// Answers what happened to the reply, in words: sent, kept and not delivered, or not
		// sent and why (spec 106, FR-030). Null when the request itself was refused.
		reply: async ( id, data, address ) => {
			const result = await mutate( `/${ id }/reply`, data );
			if ( ! result ) {
				return null;
			}
			const outcome = replyOutcome(
				result.result,
				address,
				result.recorded !== false
			);
			// The inbox's own notice is for what did happen; a reply that was not sent is
			// said in the pane, beside what was written.
			await refreshRecord(
				id,
				outcome.tone === 'failure' ? '' : outcome.text
			);
			return outcome;
		},
		// A reply that did not go, sent again as it was written (FR-022). Answers as a
		// first sending does; what is in the reply box is not part of it.
		sendReplyAgain: async ( id, replyId, address ) => {
			const result = await mutate(
				`/${ id }/replies/${ encodeURIComponent( replyId ) }/send`,
				{}
			);
			if ( ! result ) {
				// Refused: most often a colleague has sent it in the meantime. The reply is
				// read again, so that what is offered is what can still be done.
				await reload( id );
				return null;
			}
			const outcome = {
				...replyOutcome(
					result.result,
					address,
					result.recorded !== false,
					true
				),
				// The person's own draft was this same reply, and went with it.
				draftEnded: Boolean( result.draft_ended ),
			};
			await refreshRecord(
				id,
				outcome.tone === 'failure' ? '' : outcome.text
			);
			return outcome;
		},
		// The email a reply would be sent as, built by what builds the sent one (FR-005).
		previewReply: async ( id, data ) => {
			const result = await mutate( `/${ id }/reply/preview`, data );

			return result ? result.preview : null;
		},
		// A draft is written down quietly: a save that failed is said beside the box it is
		// about, not as a failure of the inbox, and neither reads the inbox again. Answers
		// whether it was kept and what the server now holds: null where it holds nothing.
		keepReplyDraft: async ( id, data ) => {
			if ( emptied.current.has( Number( id ) ) ) {
				return { ok: true, draft: null };
			}
			const result = await window.Corex.api.post(
				`${ config.restUrl }/${ id }/reply/draft`,
				data,
				{ nonce: config.nonce }
			);
			// Refused for what the submission has become: most often a colleague has just
			// anonymized it. It is read again, and shown as it is now.
			if ( result.status === 409 ) {
				await reload( id, true );
			}

			return {
				ok: Boolean( result.envelope.ok ),
				draft: result.envelope.ok
					? result.envelope.data?.draft || null
					: null,
			};
		},
		discardReplyDraft: async ( id ) => {
			const result = await window.Corex.api.delete(
				`${ config.restUrl }/${ id }/reply/draft`,
				{ nonce: config.nonce }
			);

			return result.envelope.ok;
		},
		resend: async ( id, attemptId ) => {
			const result = await mutate( `/${ id }/resend`, {
				attempt_id: attemptId,
			} );
			if ( result ) {
				// Who it went to (spec 112, FR-034): the person handling it sees the addresses.
				const to = ( result.recipients || [] ).join( ', ' );
				await refreshRecord(
					id,
					to === ''
						? __( 'Related email resent.', 'corex' )
						: sprintf(
								/* translators: %s: the addresses an email was sent again to, comma-separated. */
								__(
									'Related email sent again to %s.',
									'corex'
								),
								to
							)
				);
			}
			return result;
		},
		log: ( id, attemptId ) =>
			window.Corex.api.get(
				buildEmailLogUrl( config.restUrl, id, attemptId ),
				{ nonce: config.nonce }
			),
		previewBulk: ( action, ids, parameters ) =>
			mutate( '/bulk/preview', {
				action,
				submission_ids: ids,
				parameters,
			} ),
		applyBulk: async ( token, done = {} ) => {
			const result = await mutate( '/bulk/apply', { token } );
			if ( result ) {
				notes.forget( done.undo || [] );
				dispatch( { type: 'selectionChanged', ids: [] } );
				await load(
					done.message || __( 'Bulk action applied.', 'corex' ),
					done.undo || []
				);
			}
			return result;
		},
		// Who sent it and what they said, removed for good (spec 133, FR-030). The panel stays on
		// what is left of it.
		anonymize: async ( record ) => {
			const result = await mutate( `/${ record.id }/anonymize`, {
				expected_updated_at: record.updated_at,
			} );
			if ( result ) {
				emptied.current.add( Number( record.id ) );
				await refreshRecord(
					record.id,
					__( 'Submission anonymized.', 'corex' ),
					true
				);
			}
			return result;
		},
		// One submission, from its pane (spec 105). The notice that follows offers to undo it.
		trash: async ( record ) => {
			const result = await mutate( `/${ record.id }/trash`, {
				expected_updated_at: record.updated_at,
			} );
			if ( result ) {
				notes.forget( [ record.id ] );
				dispatch( { type: 'drawerClosed' } );
				await load( trashNotice( 'trash', 1 ), [ record.id ] );
			}
			return result;
		},
		// One or several, from the trash or from "Undo". Several go the way a bulk action does,
		// without a second confirmation: the person has just asked for exactly this.
		restore: async ( ids ) => {
			let result = null;
			if ( ids.length === 1 ) {
				result = await mutate( `/${ ids[ 0 ] }/restore`, {} );
			} else {
				const previewed = await mutate( '/bulk/preview', {
					action: 'restore',
					submission_ids: ids,
					parameters: {},
				} );
				result =
					previewed &&
					( await mutate( '/bulk/apply', {
						token: previewed.preview.token,
					} ) );
			}
			if ( result ) {
				dispatch( { type: 'drawerClosed' } );
				dispatch( { type: 'selectionChanged', ids: [] } );
				await load( trashNotice( 'restore', ids.length ) );
			}
			return result;
		},
		// Delete for good, from the trash (spec 105, US2). One goes by its own route; several go
		// the way a bulk action does. The dialog that calls this is the confirmation.
		destroy: async ( ids ) => {
			let deleted = 0;
			let failed = 0;
			if ( ids.length === 1 ) {
				const result = await window.Corex.api.delete(
					`${ config.restUrl }/${ ids[ 0 ] }`,
					{ nonce: config.nonce }
				);
				if ( ! result.envelope.ok ) {
					dispatch( { type: 'refused', message: message( result ) } );
					return null;
				}
				deleted = 1;
			} else {
				const previewed = await mutate( '/bulk/preview', {
					action: 'delete',
					submission_ids: ids,
					parameters: {},
				} );
				const applied =
					previewed &&
					( await mutate( '/bulk/apply', {
						token: previewed.preview.token,
					} ) );
				if ( ! applied ) {
					return null;
				}
				deleted = Number( applied.result.updated ) || 0;
				failed = Number( applied.result.failed ) || 0;
			}
			dispatch( { type: 'drawerClosed' } );
			dispatch( { type: 'selectionChanged', ids: [] } );
			await load( deleteNotice( deleted, failed ) );
			return { deleted, failed };
		},
		createExport: ( data ) => mutate( '/exports', data ),
		previewExport: ( data ) => mutate( '/exports/preview', data ),
		advanceExport: ( id ) => mutate( `/exports/${ id }/advance`, {} ),
		loadExports: () =>
			window.Corex.api.get( `${ config.restUrl }/exports`, {
				nonce: config.nonce,
			} ),
		deleteExport: ( id ) =>
			window.Corex.api.delete( `${ config.restUrl }/exports/${ id }`, {
				nonce: config.nonce,
			} ),
		downloadExport: ( id ) =>
			window.Corex.api.get(
				`${ config.restUrl }/exports/${ id }/download`,
				{
					nonce: config.nonce,
				}
			),
	};
}
