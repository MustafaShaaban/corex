import { useCallback, useEffect, useReducer } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import {
	buildEmailLogUrl,
	buildInboxUrl,
	deleteNotice,
	inboxReducer,
	initialInboxState,
	trashNotice,
} from './inbox.js';
import { replyOutcome } from './detail/replyState.js';
import { isOnRail, showOnRail } from '../admin/railCount.js';

function message( result ) {
	return (
		result.envelope.message || __( 'The Inbox request failed.', 'corex' )
	);
}

const INBOX = 'corex-submissions';

// The answer of an earlier request must not replace the answer of a later one.
let latestUnread = 0;

/**
 * Asks how many submissions are still unread and shows it beside Inbox in the menu (spec 133,
 * FR-013). A total that cannot be read leaves the number as it was.
 *
 * @param {Object} config The screen's configuration.
 */
async function refreshUnread( config ) {
	if ( ! isOnRail( INBOX ) ) {
		return;
	}
	const request = ++latestUnread;
	const { envelope } = await window.Corex.api.get(
		buildInboxUrl( config.restUrl, { unread: true, perPage: 1 } ),
		{ nonce: config.nonce }
	);
	if ( request === latestUnread && envelope.ok ) {
		showOnRail( INBOX, Number( envelope.data.total ) || 0 );
	}
}

export function useInbox( config, filters ) {
	const [ state, dispatch ] = useReducer( inboxReducer, initialInboxState );

	// `asked` says somebody asked for other rows: a filter, a page, the other view. Those
	// rows wait, dimmed and out of reach, for the ones that replace them. Read again behind a
	// change to a submission, the same rows stay in reach: a row pressed in that moment opens.
	const load = useCallback(
		async ( success = '', undo = [], asked = false ) => {
			dispatch( { type: 'loading', asked } );
			const result = await window.Corex.api.get(
				buildInboxUrl( config.restUrl, filters ),
				{ nonce: config.nonce }
			);
			if ( ! result.envelope.ok ) {
				dispatch( { type: 'failed', message: message( result ) } );
				return false;
			}
			dispatch( { type: 'loaded', page: result.envelope.data } );
			if ( ! asked ) {
				// After what the caller asks next, which is the open submission: a server that
				// answers one request at a time shows the person their own change first.
				setTimeout( () => refreshUnread( config ) );
			}
			if ( success ) {
				dispatch( { type: 'message', message: success, undo } );
			}
			return true;
		},
		[ config, filters ]
	);

	useEffect( () => {
		load( '', [], true );
	}, [ load ] );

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
					message: message( result ),
				} );
				return null;
			}
			const record = result.envelope.data.submission;
			dispatch( { type: 'detailLoaded', record } );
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
				dispatch( { type: 'failed', message: message( result ) } );
				return null;
			}
			return result.envelope.data;
		},
		[ config.nonce, config.restUrl ]
	);

	// Fetches the open submission again without putting the pane back into its loading state.
	// Reopening it did that after every change: the pane blanked, and focus fell out of it.
	const reload = useCallback(
		async ( id ) => {
			const result = await window.Corex.api.get(
				`${ config.restUrl }/${ id }`,
				{ nonce: config.nonce }
			);
			if ( result.envelope.ok ) {
				dispatch( {
					type: 'detailLoaded',
					record: result.envelope.data.submission,
				} );
			}
		},
		[ config.nonce, config.restUrl ]
	);

	const refreshRecord = useCallback(
		async ( id, success ) => {
			await load( success );
			await reload( id );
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
			const result = await window.Corex.api.post(
				`${ config.restUrl }/${ id }/reply/draft`,
				data,
				{ nonce: config.nonce }
			);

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
				dispatch( { type: 'selectionChanged', ids: [] } );
				await load(
					done.message || __( 'Bulk action applied.', 'corex' ),
					done.undo || []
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
					dispatch( { type: 'failed', message: message( result ) } );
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
