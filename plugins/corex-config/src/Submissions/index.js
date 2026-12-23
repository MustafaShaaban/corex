import {
	createPortal,
	createRoot,
	render,
	useEffect,
	useId,
	useMemo,
	useRef,
	useState,
} from '@wordpress/element';
import { Button } from '@wordpress/components';
import { __, sprintf } from '@wordpress/i18n';
import CorexDialog from '../admin/components/CorexDialog.js';
import CorexSelect from '../admin/components/CorexSelect.js';
import CorexErrorState from '../admin/components/CorexErrorState.js';
import CorexLoadable from '../admin/components/CorexLoadable.js';
import { usePending, workingProps } from '../admin/components/working.js';
import DetailPane from './detail/DetailPane.js';
import ExportDialog from './export/ExportDialog.js';
import InboxFilters from './InboxFilters.js';
import InboxSkeleton from './InboxSkeleton.js';
import InboxTable, { DETAIL_ID } from './InboxTable.js';
import { STATUS_LABELS } from './badges.js';
import {
	NO_FILTERS,
	addressWithFilters,
	inboxFiltersFromUrl,
	isNarrowed,
} from './filters.js';
import {
	VIEW_INBOX,
	VIEW_TRASH,
	anonymizeConfirmation,
	bulkActionsFor,
	deleteConfirmation,
	inboxSubmissionFromUrl,
	listStatus,
	ownerOf,
	pageInReach,
	foundWords,
	shownOf,
	trashConfirmation,
	trashKeeps,
	trashNotice,
} from './inbox.js';
import { receivedRange } from './received.js';
import { useInbox } from './useInbox.js';
import { useNeighbours } from './useNeighbours.js';

const config = window.corexSubmissions || { restUrl: '', nonce: '', flows: [] };
// Empty when the forms add-on is absent (Principle IX) — the form filter simply does not render.
const FLOWS = Array.isArray( config.flows ) ? config.flows : [];
// How long submissions are kept, and the page that sets it for whoever may open that page.
const KEEPING = config.keeping || { text: '', url: '' };

export function InboxApp() {
	const [ filters, setFilters ] = useState( () => ( {
		...NO_FILTERS,
		view: VIEW_INBOX,
		page: 1,
		perPage: 25,
		...inboxFiltersFromUrl( window.location.href ),
	} ) );
	const inbox = useInbox( config, filters );
	useKeptInAddress( filters );
	useArrivalSaid();
	// A `corex_submission` in the address opens that row's detail once, on arrival. Deliberately not
	// in the filter state above: this is where you were sent, not what you are filtering by, and
	// re-running it on every filter change would reopen a drawer somebody had closed.
	const deepLinked = useRef( inboxSubmissionFromUrl( window.location.href ) );
	const openDetail = inbox.open;
	useEffect( () => {
		if ( deepLinked.current ) {
			const id = deepLinked.current;
			deepLinked.current = 0;
			openDetail( id );
		}
	}, [ openDetail ] );
	const [ bulkAction, setBulkAction ] = useState( 'mark_read' );
	const [ bulkOwner, setBulkOwner ] = useState( '' );
	const [ preview, setPreview ] = useState( null );
	const [ exportOpen, setExportOpen ] = useState( false );
	// What an export is of: the range chosen, as the two days it means when the export is opened.
	const exported = useMemo(
		() => ( { ...filters, ...receivedRange( filters ) } ),
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[ filters, exportOpen ]
	);
	// Whether somebody asked to move the open submission to the trash, until they confirm or
	// cancel. Not the record itself: opening a submission marks it read, which changes it, and a
	// copy taken at the click was refused as stale when the confirmation came.
	const [ trashing, setTrashing ] = useState( false );
	// Whether somebody asked to anonymize the open submission, until they confirm or cancel.
	const [ anonymizing, setAnonymizing ] = useState( false );
	const view = filters.view;
	// The ids somebody asked to delete for good, until they confirm or cancel.
	const [ deleting, setDeleting ] = useState( null );
	const actions = bulkActionsFor( view, inbox.state.mayDelete );
	// What was chosen in the other view is not offered in this one.
	const action = actions.some( ( item ) => item.value === bulkAction )
		? bulkAction
		: actions[ 0 ].value;
	const setView = ( next ) => {
		inbox.dispatch( { type: 'viewChanged' } );
		setFilters( ( current ) => ( { ...current, view: next, page: 1 } ) );
	};
	const { assignable, owners } = inbox.state;
	const owner = assignable.some( ( { value } ) => value === bulkOwner )
		? bulkOwner
		: assignable[ 0 ]?.value || 'none';
	// The last row of the last page can be moved away: the list then goes to the page before.
	const reachable = pageInReach( inbox.state, filters.page );
	useEffect( () => {
		setFilters( ( current ) =>
			current.page === reachable
				? current
				: { ...current, page: Math.min( current.page, reachable ) }
		);
	}, [ reachable ] );
	// The control above the list whose request is out: Undo, or the bulk preview.
	const [ pending, during ] = usePending();
	const status = listStatus( inbox.state );
	const updateFilter = ( key, value ) =>
		setFilters( ( current ) => ( {
			...current,
			[ key ]: value,
			page: key === 'page' ? value : 1,
		} ) );
	const place = useNeighbours(
		inbox.state,
		( page ) => updateFilter( 'page', page ),
		openDetail
	);
	useFocusBackOnRow( inbox.state.drawer );
	const notice = useRef( null );
	const settle = useFocusOnOutcome( notice );

	return (
		<div className="corex-inbox" data-status={ inbox.state.status }>
			{ view === VIEW_INBOX && (
				<ExportButton onExport={ () => setExportOpen( true ) } />
			) }
			{ inbox.state.message && (
				<div
					ref={ notice }
					className="corex-inbox__notice is-success"
					role="status"
					tabIndex={ -1 }
				>
					<span>{ inbox.state.message }</span>
					{ inbox.state.undo.length > 0 && (
						<Button
							variant="link"
							disabled={ pending !== '' }
							onClick={ () =>
								during( 'undo', async () => {
									const [ id ] = inbox.state.undo;
									if (
										await inbox.restore( inbox.state.undo )
									) {
										settle( id );
									}
								} )
							}
							{ ...workingProps( pending === 'undo' ) }
						>
							{ __( 'Undo', 'corex' ) }
						</Button>
					) }
				</div>
			) }
			{ /* While the pane is open it covers this, and says the reason itself (#306). */ }
			{ inbox.state.refused && ! inbox.state.drawer.open && (
				<CorexErrorState
					scale="action"
					message={ inbox.state.refused }
				/>
			) }
			{ inbox.state.error &&
				status !== 'error' &&
				! inbox.state.drawer.open && (
					<CorexErrorState
						scale="action"
						message={ inbox.state.error }
						onRetry={ () => inbox.load() }
					/>
				) }
			<FoundSaid state={ inbox.state } filters={ filters } />
			<Views view={ view } setView={ setView } />
			<InboxFilters
				filters={ filters }
				update={ updateFilter }
				flows={ FLOWS }
				owners={ owners }
				keeping={ keepingOf( view, inbox.state ) }
			/>
			<BulkToolbar
				count={ inbox.state.selectedIds.length }
				actions={ actions }
				action={ action }
				setAction={ setBulkAction }
				owner={ owner }
				owners={ assignable }
				setOwner={ setBulkOwner }
				pending={ pending }
				onClear={ () =>
					inbox.dispatch( { type: 'selectionChanged', ids: [] } )
				}
				onPreview={ async () => {
					const ids = inbox.state.selectedIds;
					// A permanent delete has a confirmation of its own, which lists what goes.
					if ( action === 'delete' ) {
						setDeleting( ids );
						return;
					}
					const data = await during( 'preview', () =>
						inbox.previewBulk(
							action,
							ids,
							action === 'assign' ? ownerOf( owner ) : {}
						)
					);
					if ( data ) {
						// The ids are kept with the preview: they are what "Undo" restores.
						setPreview( { ...data.preview, ids } );
					}
				} }
			/>
			<CorexLoadable
				status={ status }
				skeleton={ <InboxSkeleton /> }
				loadingLabel={ __( 'Loading submissions…', 'corex' ) }
				errorTitle={ __(
					'The submissions could not be loaded',
					'corex'
				) }
				errorMessage={ inbox.state.error }
				onRetry={ () => inbox.load() }
			>
				{ inbox.state.items.length > 0 ? (
					<InboxTable
						view={ view }
						state={ inbox.state }
						onSelect={ ( ids ) =>
							inbox.dispatch( { type: 'selectionChanged', ids } )
						}
						onOpen={ inbox.open }
					/>
				) : (
					<NothingHere
						view={ view }
						narrowed={ isNarrowed( filters ) }
						onClear={ () =>
							setFilters( ( current ) => ( {
								...current,
								...NO_FILTERS,
								page: 1,
							} ) )
						}
					/>
				) }
			</CorexLoadable>
			{ inbox.state.hasPage && inbox.state.total > 0 && (
				<Pagination
					state={ inbox.state }
					filters={ filters }
					update={ updateFilter }
				/>
			) }
			{ inbox.state.drawer.open && (
				<DetailPane
					id={ DETAIL_ID }
					drawer={ inbox.state.drawer }
					inbox={ inbox }
					place={ place }
					onTrash={ () => setTrashing( true ) }
					onAnonymize={ () => setAnonymizing( true ) }
					mayDelete={ inbox.state.mayDelete }
					onDelete={ () =>
						setDeleting( [ inbox.state.drawer.record.id ] )
					}
					mailSettingsUrl={ config.mailSettingsUrl || '' }
				/>
			) }
			{ preview && (
				<ConfirmBulk
					preview={ preview }
					actionLabel={
						actions.find(
							( { value } ) => value === preview.action
						)?.label || preview.action
					}
					close={ () => setPreview( null ) }
					apply={ async () => {
						await inbox.applyBulk(
							preview.token,
							bulkOutcome( preview )
						);
						setPreview( null );
						if (
							[ 'trash', 'restore' ].includes( preview.action )
						) {
							settle();
						}
					} }
				/>
			) }
			{ trashing && inbox.state.drawer.record && (
				<ConfirmTrash
					close={ () => setTrashing( false ) }
					apply={ async () => {
						const done = await inbox.trash(
							inbox.state.drawer.record
						);
						setTrashing( false );
						if ( done ) {
							settle();
						}
					} }
				/>
			) }
			{ anonymizing && inbox.state.drawer.record && (
				<ConfirmForGood
					words={ anonymizeConfirmation() }
					loadExports={ inbox.loadExports }
					close={ () => setAnonymizing( false ) }
					apply={ async () => {
						const done = await inbox.anonymize(
							inbox.state.drawer.record
						);
						setAnonymizing( false );
						if ( done ) {
							// The button that asked is gone with what it removed.
							window.requestAnimationFrame( focusOnPane );
						}
					} }
				/>
			) }
			{ deleting && (
				<ConfirmForGood
					words={ deleteConfirmation( deleting.length ) }
					loadExports={ inbox.loadExports }
					close={ () => setDeleting( null ) }
					apply={ async () => {
						const done = await inbox.destroy( deleting );
						setDeleting( null );
						if ( done ) {
							settle();
						}
					} }
				/>
			) }
			{ exportOpen && (
				<ExportDialog
					close={ () => setExportOpen( false ) }
					inbox={ inbox }
					filters={ exported }
					selectedIds={ inbox.state.selectedIds }
					flows={ FLOWS }
					owners={ owners }
					statusLabels={ STATUS_LABELS }
				/>
			) }
		</div>
	);
}

/** Puts focus in the open panel, on the one control it always has. */
function focusOnPane() {
	document
		.getElementById( DETAIL_ID )
		?.querySelector( '.corex-dialog__close' )
		?.focus();
}

/**
 * Puts focus on the row of the submission that was open when the panel closes (spec 133, FR-030).
 * The browser puts it on the row the panel was opened from, which is another one after "Next".
 *
 * @param {Object} drawer The panel's state.
 */
function useFocusBackOnRow( drawer ) {
	const last = useRef( 0 );
	useEffect( () => {
		if ( drawer.open ) {
			last.current = drawer.id;
			return;
		}
		if ( last.current ) {
			document
				.querySelector(
					`.corex-inbox [data-submission="${ last.current }"]`
				)
				?.focus();
			last.current = 0;
		}
	}, [ drawer.open, drawer.id ] );
}

/**
 * Puts focus on what came of an action that took its own button away with it: the row that came
 * back, where there is one, or else the notice that says what was done (spec 133, FR-030).
 *
 * @param {Object} notice The notice's ref.
 * @return {Function} Called with the id of the row, if any, once the action is done.
 */
function useFocusOnOutcome( notice ) {
	const [ outcome, setOutcome ] = useState( null );
	useEffect( () => {
		if ( ! outcome ) {
			return undefined;
		}
		// After the panel and the dialog have closed, and put focus where they do.
		const frame = window.requestAnimationFrame( () => {
			const place =
				document.querySelector(
					`.corex-inbox [data-submission="${ outcome.id }"]`
				) ||
				notice.current ||
				document.querySelector( '.corex-inbox .corex-admin__tab' );
			place?.focus();
			place?.scrollIntoView( { block: 'nearest' } );
		} );

		return () => window.cancelAnimationFrame( frame );
	}, [ outcome, notice ] );

	return ( id = 0 ) => setOutcome( { id } );
}

/**
 * Keeps the filters in the address, so a reload or a shared link opens the same list.
 *
 * @param {Object} filters The filters in force.
 */
function useKeptInAddress( filters ) {
	const arrived = useRef( filters );
	useEffect( () => {
		// The address somebody arrived at is left as it was until they change something.
		if ( arrived.current === filters ) {
			return;
		}
		arrived.current = null;
		window.history.replaceState(
			window.history.state,
			'',
			addressWithFilters( window.location.href, filters )
		);
	}, [ filters ] );
}

/**
 * Says what came of applying the retention period, which the server prints when it sends somebody
 * back here (spec 105, FR-024). A failure takes focus; anything else is put in place again,
 * because a live region already full when the page loads is not read out.
 */
function useArrivalSaid() {
	useEffect( () => {
		// Said once: a reload, or a link copied from here, does not say it again.
		const address = new URL( window.location.href );
		if ( address.searchParams.has( 'corex_status' ) ) {
			address.searchParams.delete( 'corex_status' );
			address.searchParams.delete( 'corex_count' );
			window.history.replaceState( window.history.state, '', address );
		}
		const outcome = document.querySelector( '[data-corex-arrived]' );
		if ( ! outcome ) {
			return;
		}
		if ( outcome.getAttribute( 'role' ) === 'alert' ) {
			outcome.focus();
			return;
		}
		const words = [ ...outcome.childNodes ];
		outcome.replaceChildren();
		window.requestAnimationFrame( () => outcome.append( ...words ) );
	}, [] );
}

/**
 * Says how many submissions a changed filter or another page found (spec 133, FR-030): once,
 * when the answer is there, and never for the list somebody arrived at.
 *
 * @param {Object} props
 * @param {Object} props.state   The inbox's state.
 * @param {Object} props.filters The filters in force.
 * @return {import('react').ReactElement} The live region, empty until there is something to say.
 */
function FoundSaid( { state, filters } ) {
	const arrived = useRef( filters );
	const waiting = useRef( false );
	const [ said, setSaid ] = useState( '' );

	useEffect( () => {
		if ( arrived.current === filters ) {
			return;
		}
		arrived.current = null;
		waiting.current = true;
		// Emptied while it waits, so the same number found twice is read out twice.
		setSaid( '' );
	}, [ filters ] );

	const { answers, status } = state;
	const words = foundWords( state, filters );
	useEffect( () => {
		if ( waiting.current && status === 'ready' ) {
			waiting.current = false;
			setSaid( words );
		}
		// The words are of this answer: they change with it, and with nothing else said here.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ answers ] );

	return (
		<p className="screen-reader-text" role="status" data-corex-found>
			{ said }
		</p>
	);
}

/**
 * What the line under the filters says of keeping: the inbox's period, or the trash's own once the
 * server has said it.
 *
 * @param {string} view  The view shown.
 * @param {Object} state The inbox's state.
 * @return {{text:string,url:string}} The words, and where the period is set.
 */
function keepingOf( view, state ) {
	if ( view === VIEW_INBOX ) {
		return KEEPING;
	}

	return {
		text: state.hasPage ? trashKeeps( state.trashDays ) : '',
		url: KEEPING.url,
	};
}

/**
 * Export, in the page's own heading row, which the server draws. An export is of what is in the
 * inbox: the trash holds what was taken out of it, and has none.
 *
 * @param {Object}   props
 * @param {Function} props.onExport Opens the export.
 * @return {import('react').ReactPortal|null} The button.
 */
function ExportButton( { onExport } ) {
	const place = document.getElementById( 'corex-inbox-export' );

	return (
		place &&
		createPortal(
			<Button variant="secondary" onClick={ onExport }>
				<span
					className="dashicons dashicons-upload"
					aria-hidden="true"
				/>
				{ __( 'Export', 'corex' ) }
			</Button>,
			place
		)
	);
}

/**
 * Said in place of the list when there is nothing in it, and why (spec 133, FR-036).
 *
 * @param {Object}   props
 * @param {string}   props.view     The view shown.
 * @param {boolean}  props.narrowed Whether the filters may be the reason.
 * @param {Function} props.onClear  Clears the filters.
 * @return {import('react').ReactElement} The words.
 */
function NothingHere( { view, narrowed, onClear } ) {
	if ( narrowed ) {
		return (
			<div className="corex-inbox__state">
				<h2>{ __( 'No matching submissions', 'corex' ) }</h2>
				<p>
					{ __( 'Nothing here fits the filters in use.', 'corex' ) }
				</p>
				<Button variant="secondary" onClick={ onClear }>
					{ __( 'Clear filters', 'corex' ) }
				</Button>
			</div>
		);
	}

	return (
		<div className="corex-inbox__state">
			<h2>
				{ view === VIEW_TRASH
					? __( 'Nothing in the trash', 'corex' )
					: __( 'No submissions yet', 'corex' ) }
			</h2>
			<p>
				{ view === VIEW_TRASH
					? __(
							'A submission moved to the trash is listed here, and can be restored.',
							'corex'
						)
					: __(
							'What people send through your forms is listed here.',
							'corex'
						) }
			</p>
		</div>
	);
}

/**
 * What the inbox says after a bulk action that moved submissions to the trash or out of it. The
 * trash is undone from its notice; the other actions keep their own.
 *
 * @param {Object} preview The confirmed preview, with the ids it was made for.
 * @return {{message?:string,undo?:number[]}} What to say, and what "Undo" restores.
 */
function bulkOutcome( preview ) {
	if ( preview.action === 'trash' ) {
		return {
			message: trashNotice( 'trash', preview.count ),
			undo: preview.ids,
		};
	}
	if ( preview.action === 'restore' ) {
		return { message: trashNotice( 'restore', preview.count ) };
	}

	return {};
}

/**
 * The inbox and its trash, as two views of one list (spec 105). Two buttons that say which is
 * pressed, not tabs: the filters and the table under them are the same in both.
 *
 * @param {Object}   props
 * @param {string}   props.view    The view shown.
 * @param {Function} props.setView Shows the other.
 * @return {import('react').ReactElement} The switch.
 */
function Views( { view, setView } ) {
	const views = [
		{ value: VIEW_INBOX, label: __( 'Submissions', 'corex' ) },
		{ value: VIEW_TRASH, label: __( 'Trash', 'corex' ) },
	];

	return (
		<div
			className="corex-admin__tabs"
			role="group"
			aria-label={ __( 'Submissions shown', 'corex' ) }
		>
			{ views.map( ( item ) => (
				<button
					key={ item.value }
					type="button"
					className={ `corex-admin__tab${
						view === item.value ? ' is-active' : ''
					}` }
					aria-pressed={ view === item.value }
					onClick={ () => setView( item.value ) }
				>
					{ item.label }
				</button>
			) ) }
		</div>
	);
}

function BulkToolbar( props ) {
	if ( props.count === 0 ) {
		return null;
	}
	return (
		<div
			className="corex-inbox__bulk"
			role="region"
			aria-label={ __( 'Bulk actions', 'corex' ) }
		>
			<strong>
				{ sprintf(
					/* translators: %d: number of selected submissions. */
					__( '%d selected', 'corex' ),
					props.count
				) }
			</strong>
			<CorexSelect
				label={ __( 'Bulk action', 'corex' ) }
				value={ props.action }
				options={ props.actions }
				onChange={ props.setAction }
			/>
			{ props.action === 'assign' && (
				<CorexSelect
					label={ __( 'New owner', 'corex' ) }
					value={ props.owner }
					options={ props.owners }
					onChange={ props.setOwner }
				/>
			) }
			<Button
				variant="primary"
				disabled={ props.pending !== '' }
				onClick={ props.onPreview }
				{ ...workingProps( props.pending === 'preview' ) }
			>
				{ __( 'Preview action', 'corex' ) }
			</Button>
			<Button
				variant="tertiary"
				disabled={ props.pending !== '' }
				onClick={ props.onClear }
			>
				{ __( 'Clear selection', 'corex' ) }
			</Button>
		</div>
	);
}

function Pagination( { state, filters, update } ) {
	const { first, last } = shownOf( state, filters );

	return (
		<nav
			className="corex-inbox__pagination"
			aria-label={ __( 'Inbox pages', 'corex' ) }
		>
			<span>
				{ sprintf(
					/* translators: 1: the first submission shown. 2: the last. 3: how many there are. */
					__( '%1$d to %2$d of %3$d', 'corex' ),
					first,
					last,
					state.total
				) }
			</span>
			<Button
				disabled={ filters.page <= 1 }
				onClick={ () => update( 'page', filters.page - 1 ) }
			>
				{ __( 'Previous', 'corex' ) }
			</Button>
			<Button
				disabled={ last >= state.total }
				onClick={ () => update( 'page', filters.page + 1 ) }
			>
				{ __( 'Next', 'corex' ) }
			</Button>
		</nav>
	);
}

/**
 * Asked before the open submission is moved to the trash (spec 105, FR-002).
 *
 * @param {Object}   props
 * @param {Function} props.close Leaves without moving it.
 * @param {Function} props.apply Moves it.
 * @return {import('react').ReactElement} The dialog.
 */
function ConfirmTrash( { close, apply } ) {
	const words = trashConfirmation( 'trash', 1 );
	const [ pending, during ] = usePending();

	return (
		<CorexDialog
			title={ words.title }
			onClose={ close }
			footer={
				<div className="corex-inbox__modal-actions">
					<Button
						variant="tertiary"
						disabled={ pending !== '' }
						onClick={ close }
					>
						{ __( 'Cancel', 'corex' ) }
					</Button>
					<Button
						variant="primary"
						onClick={ () => during( 'apply', apply ) }
						{ ...workingProps( pending === 'apply' ) }
					>
						{ words.confirm }
					</Button>
				</div>
			}
		>
			<p>{ words.body }</p>
		</CorexDialog>
	);
}

/**
 * Asked before submissions are deleted for good (spec 105, FR-012 and FR-014) or one is anonymized
 * (spec 133, FR-030): what goes, what stays, that it cannot be undone, and a box to tick before the action can be taken.
 *
 * @param {Object}   props
 * @param {Object}   props.words       What the dialog says: `deleteConfirmation()` or `anonymizeConfirmation()`.
 * @param {Function} props.loadExports Asks for the export files that are kept.
 * @param {Function} props.close       Leaves without doing it.
 * @param {Function} props.apply       Does it.
 * @return {import('react').ReactElement} The dialog.
 */
function ConfirmForGood( { words, loadExports, close, apply } ) {
	const acknowledgeId = useId();
	const [ acknowledged, setAcknowledged ] = useState( false );
	const [ pending, during ] = usePending();
	// Said only where there is a kept export file for it to be true of.
	const [ keptExports, setKeptExports ] = useState( false );
	useEffect( () => {
		let showing = true;
		loadExports().then( ( result ) => {
			const entries = result?.envelope?.data?.exports;
			if ( showing && Array.isArray( entries ) ) {
				setKeptExports(
					entries.some( ( entry ) => entry.state === 'ready' )
				);
			}
		} );
		return () => {
			showing = false;
		};
	}, [ loadExports ] );

	return (
		<CorexDialog
			title={ words.title }
			onClose={ close }
			footer={
				<div className="corex-inbox__modal-actions">
					<Button
						variant="tertiary"
						disabled={ pending !== '' }
						onClick={ close }
					>
						{ __( 'Cancel', 'corex' ) }
					</Button>
					<Button
						variant="secondary"
						isDestructive
						disabled={ ! acknowledged }
						onClick={ () => during( 'apply', apply ) }
						{ ...workingProps( pending === 'apply' ) }
					>
						{ words.confirm }
					</Button>
				</div>
			}
		>
			<div className="corex-inbox__deletion">
				<p>{ words.body }</p>
				<div>
					<p>{ __( 'What goes with it:', 'corex' ) }</p>
					<ul>
						{ words.removes.map( ( line ) => (
							<li key={ line }>{ line }</li>
						) ) }
					</ul>
				</div>
				{ words.keeps && (
					<div>
						<p>{ __( 'What stays:', 'corex' ) }</p>
						<ul>
							{ words.keeps.map( ( line ) => (
								<li key={ line }>{ line }</li>
							) ) }
						</ul>
					</div>
				) }
				{ keptExports && (
					<p className="corex-inbox__deletion-note">
						{ words.exports }
					</p>
				) }
				<label
					className="corex-inbox__acknowledge"
					htmlFor={ acknowledgeId }
				>
					<span className="corex-inbox__acknowledge-box">
						<input
							id={ acknowledgeId }
							type="checkbox"
							checked={ acknowledged }
							onChange={ ( event ) =>
								setAcknowledged( event.target.checked )
							}
						/>
					</span>
					<span>{ words.acknowledge }</span>
				</label>
			</div>
		</CorexDialog>
	);
}

function ConfirmBulk( { preview, actionLabel, close, apply } ) {
	// Moving to the trash and out of it say what becomes of the submissions. The older actions
	// keep the sentence they had.
	const words = [ 'trash', 'restore' ].includes( preview.action )
		? trashConfirmation( preview.action, preview.count )
		: null;
	const [ pending, during ] = usePending();

	return (
		<CorexDialog
			title={ words ? words.title : __( 'Confirm bulk action', 'corex' ) }
			onClose={ close }
			footer={
				<div className="corex-inbox__modal-actions">
					<Button
						variant="tertiary"
						disabled={ pending !== '' }
						onClick={ close }
					>
						{ __( 'Cancel', 'corex' ) }
					</Button>
					<Button
						variant="primary"
						onClick={ () => during( 'apply', apply ) }
						{ ...workingProps( pending === 'apply' ) }
					>
						{ words
							? words.confirm
							: __( 'Confirm and apply', 'corex' ) }
					</Button>
				</div>
			}
		>
			<p>
				{ words
					? words.body
					: sprintf(
							/* translators: 1: bulk action name, 2: number of submissions affected. */
							__(
								'%1$s will affect exactly %2$d submissions.',
								'corex'
							),
							actionLabel,
							preview.count
						) }
			</p>
		</CorexDialog>
	);
}

const root = document.getElementById( 'corex-submissions-app' );
if ( root ) {
	if ( typeof createRoot === 'function' ) {
		createRoot( root ).render( <InboxApp /> );
	} else {
		render( <InboxApp />, root );
	}
}
