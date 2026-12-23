/**
 * The submission panel: one submission over the list, in the order it is read (spec 133,
 * FR-030; spec 103, US5).
 *
 * Who sent it and how to reach them, where it stands and whose it is, then what they said, under
 * the questions the form asked. Then what was checked and sent for it, the reply, the team's own
 * notes and what has happened since. How long it is kept, and what ends it, stay in view at the
 * foot.
 *
 * It is one `CorexDialog` whether the submission is being read, was read or could not be: moving
 * on to the next one leaves focus on the button that was pressed. The browser moves focus in,
 * keeps it there and closes on Escape.
 */
import {
	useEffect,
	useId,
	useLayoutEffect,
	useRef,
	useState,
} from '@wordpress/element';
import { Button } from '@wordpress/components';
import { __, sprintf } from '@wordpress/i18n';
import CorexDialog from '../../admin/components/CorexDialog.js';
import CorexErrorState from '../../admin/components/CorexErrorState.js';
import CorexLoadable from '../../admin/components/CorexLoadable.js';
import { usePending, workingProps } from '../../admin/components/working.js';
import ChecksAndEmails from './ChecksAndEmails.js';
import PaneFoot from './PaneFoot.js';
import PaneSkeleton from './PaneSkeleton.js';
import Reply from './Reply.js';
import Section from './Section.js';
import CorexSelect from '../../admin/components/CorexSelect.js';
import CorexTime from '../../admin/components/CorexTime.js';
import FieldValue from '../../admin/components/FieldValue.js';
import { formatDateTime } from '../../admin/adminDateTime.js';
import { STATUS_OPTIONS, StatusBadge } from '../badges.js';
import { sizeOf } from '../export/exportState.js';
import { cannotDeleteReason } from '../inbox.js';
import { shortMoment } from '../received.js';
import {
	answersOf,
	assignmentOf,
	contactOf,
	formVersionLine,
	historyLine,
	ownerOptions,
	ownerValue,
	positionWords,
	technicalGroups,
} from './detailState.js';

const isFile = ( item ) =>
	item !== null &&
	typeof item === 'object' &&
	typeof item.id === 'number' &&
	'missing' in item;

/**
 * What `FieldValue` should be handed for one stored value.
 *
 * A described attachment goes through untouched so it renders as a link; anything else that is an
 * object is still JSON, which is unlovely but honest: better than "[object Object]" and better
 * than dropping a value nobody anticipated (#138 item 6).
 *
 * @param {*} item One stored value.
 * @return {*} The value, or its JSON.
 */
function displayable( item ) {
	if ( item === null || typeof item !== 'object' || isFile( item ) ) {
		return item;
	}

	return Array.isArray( item ) &&
		item.every( ( part ) => typeof part !== 'object' )
		? item.join( ', ' )
		: JSON.stringify( item );
}

function Fields( { entries, contact = null } ) {
	return (
		<dl className="corex-pane__fields">
			{ entries.map( ( { key, label, value } ) => (
				<div key={ key }>
					<dt>
						<bdi>{ label }</bdi>
					</dt>
					<dd>
						{ isFile( value ) && ! value.missing && (
							<span
								className="dashicons dashicons-media-default"
								aria-hidden="true"
							/>
						) }
						{ /* A visitor writes in their language, not the admin's: an
						     English answer in an Arabic admin had its full stop on the
						     wrong side. */ }
						<bdi>
							{ contact?.phone &&
							String( value ).trim() === contact.phone ? (
								<a href={ `tel:${ contact.phoneHref }` }>
									<bdi dir="ltr">{ contact.phone }</bdi>
								</a>
							) : (
								<FieldValue value={ displayable( value ) } />
							) }
						</bdi>
						{ isFile( value ) && value.size > 0 && (
							<small>{ sizeOf( value.size ) }</small>
						) }
					</dd>
				</div>
			) ) }
		</dl>
	);
}

const nameOf = ( record ) =>
	record.submitter_name || __( 'Anonymous submission', 'corex' );

/**
 * @param {Object}      props
 * @param {Object}      props.drawer            The pane's state: which submission, loading or not, and the record.
 * @param {Object}      props.inbox             The inbox's data and requests.
 * @param {string}      props.id                The id the row's button says it controls.
 * @param {Object|null} [props.place]           Where the submission is in the list, and the ways on from it.
 * @param {Function}    props.onTrash           Called when somebody wants the open submission in the trash.
 * @param {Function}    props.onAnonymize       Called when somebody wants who sent it removed.
 * @param {boolean}     [props.mayDelete]       Whether this person may delete a submission for good.
 * @param {Function}    props.onDelete          Called when somebody wants the open submission deleted for good.
 * @param {string}      [props.mailSettingsUrl] The Mail settings, for a person who may change them.
 * @return {import('react').ReactElement} The pane.
 */
export default function DetailPane( {
	drawer,
	inbox,
	id,
	place = null,
	onTrash,
	onAnonymize,
	mayDelete = false,
	onDelete,
	mailSettingsUrl = '',
} ) {
	const record = drawer.record;
	// The pane's control whose request is out. One at a time: each change names the state of the
	// submission it was made on, and a second sent before the first is read back is refused.
	const [ pending, during ] = usePending();
	const work = { pending, during };
	const top = useRef( null );
	const moved = useRef( false );
	const [ said, setSaid ] = useState( '' );
	const position = place?.listed
		? positionWords( place.at + 1, place.total )
		: '';

	// Another submission is read from its beginning, and who it is from is said once: focus is
	// still on the button that was pressed.
	const shown = record?.id || 0;
	useEffect( () => {
		// Whichever of the two scrolls: in a low window it is the whole panel.
		for ( const part of [
			'.corex-dialog__body',
			'.corex-dialog__panel',
		] ) {
			const box = top.current?.closest( part );
			if ( box ) {
				box.scrollTop = 0;
			}
		}
		if ( shown && moved.current ) {
			moved.current = false;
			setSaid(
				[ nameOf( record ), position ].filter( Boolean ).join( ', ' )
			);
		}
		// Said when another submission is there, not each time that one is read again.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ shown ] );

	// The browser puts focus on the first control, and "Previous" leads nowhere from the first
	// submission. After the dialog's own layout effect, which is what opens it.
	useLayoutEffect( () => {
		top.current
			?.closest( '.corex-dialog' )
			?.querySelector( '.corex-dialog__close' )
			?.focus();
	}, [] );

	const move = ( go ) => {
		moved.current = true;
		setSaid( '' );
		go();
	};

	return (
		<CorexDialog
			id={ id }
			variant="drawer"
			className="corex-inbox__drawer corex-pane"
			lead={
				<PaneLead
					position={ position }
					place={ place }
					busy={ work.pending !== '' }
					onMove={ move }
				/>
			}
			title={
				record ? (
					<bdi translate="no">{ nameOf( record ) }</bdi>
				) : (
					__( 'Submission', 'corex' )
				)
			}
			subtitle={
				record && (
					<PaneHeader
						record={ record }
						inbox={ inbox }
						work={ work }
					/>
				)
			}
			onClose={ inbox.close }
			footer={
				record && (
					<PaneFoot
						record={ record }
						inbox={ inbox }
						work={ work }
						mayDelete={ mayDelete }
						onTrash={ onTrash }
						onAnonymize={ onAnonymize }
						onDelete={ onDelete }
					/>
				)
			}
		>
			<p ref={ top } className="screen-reader-text" role="status">
				{ said }
			</p>
			{ record ? (
				<Read
					record={ record }
					inbox={ inbox }
					work={ work }
					failure={
						inbox.state.refused ||
						( place?.failed ? inbox.state.error : '' )
					}
					mayDelete={ mayDelete }
					mailSettingsUrl={ mailSettingsUrl }
				/>
			) : (
				<CorexLoadable
					status={ drawer.status === 'loading' ? 'loading' : 'error' }
					skeleton={ <PaneSkeleton /> }
					loadingLabel={ __( 'Loading the submission…', 'corex' ) }
					errorMessage={
						drawer.error ||
						__( 'The submission could not be loaded.', 'corex' )
					}
					onRetry={ () => inbox.open( drawer.id ) }
				/>
			) }
		</CorexDialog>
	);
}

/**
 * Where the open submission is in the list, and the way to the ones beside it (FR-030).
 *
 * At an end, and while a change is on its way, a button says it is off and does nothing. It is not
 * `disabled`: that takes focus from whoever has just pressed it.
 *
 * @param {Object}      props
 * @param {string}      props.position "1 of 223", or '' when the list does not hold it.
 * @param {Object|null} props.place    The ways on from here, or null when it did not come from the list.
 * @param {boolean}     props.busy     Whether a change is on its way.
 * @param {Function}    props.onMove   Takes the way asked for.
 * @return {import('react').ReactElement} The line at the head of the panel.
 */
function PaneLead( { position, place, busy, onMove } ) {
	const ways = [
		{
			key: 'previous',
			label: __( 'Previous submission', 'corex' ),
			icon: 'arrow-left-alt2',
			go: place?.previous,
		},
		{
			key: 'next',
			label: __( 'Next submission', 'corex' ),
			icon: 'arrow-right-alt2',
			go: place?.next,
		},
	];

	return (
		<>
			<span className="corex-pane__position">{ position }</span>
			{ place &&
				ways.map( ( { key, label, icon, go } ) => {
					const off = ! go || busy || place.moving;

					return (
						<button
							key={ key }
							type="button"
							className="corex-pane__move"
							aria-label={ label }
							aria-disabled={ off }
							onClick={ () => {
								if ( ! off ) {
									onMove( go );
								}
							} }
						>
							<span
								className={ `dashicons dashicons-${ icon }` }
								aria-hidden="true"
							/>
						</button>
					);
				} ) }
		</>
	);
}

function Read( { record, inbox, work, failure, mayDelete, mailSettingsUrl } ) {
	const readOnly = Boolean( record.trashed );

	return (
		<>
			{ failure && <PaneFailure reason={ failure } /> }
			{ /* A trashed submission is read and nothing else, until it is restored (spec 105,
			     FR-006): no reply, no new note, no status or owner to change. */ }
			{ readOnly && (
				<TrashLine record={ record } mayDelete={ mayDelete } />
			) }
			<StatusAndOwner record={ record } inbox={ inbox } work={ work } />
			<Answers record={ record } />
			<ChecksAndEmails record={ record } inbox={ inbox } work={ work } />
			{ ! readOnly && (
				<Reply
					// A reply being written is to one submission: another starts its own.
					key={ record.id }
					record={ record }
					inbox={ inbox }
					work={ work }
					mailSettingsUrl={ mailSettingsUrl }
				/>
			) }
			<Notes
				key={ `notes-${ record.id }` }
				record={ record }
				inbox={ inbox }
				work={ work }
				readOnly={ readOnly }
			/>
			<History record={ record } />
			<TechnicalDetails record={ record } />
		</>
	);
}

/**
 * Why the last action in the pane did not happen, said in the pane.
 *
 * The inbox draws the same reason above its list, which the open pane covers: whoever pressed
 * the button saw it stop working and was told nothing (#306). The pane's controls are spread
 * over more than one screen of it, so the reason is also brought into view.
 *
 * @param {Object} props        Component props.
 * @param {string} props.reason What the server said.
 * @return {Element} The reason, announced.
 */
function PaneFailure( { reason } ) {
	const place = useRef( null );
	useEffect( () => {
		place.current.scrollIntoView( { block: 'nearest' } );
	}, [ reason ] );

	return (
		<div ref={ place } className="corex-pane__failure">
			<CorexErrorState scale="action" message={ reason } />
		</div>
	);
}

/**
 * Says a submission is in the trash, since when and by whom. What can be done with it there is at
 * the foot of the panel.
 *
 * @param {Object}  props
 * @param {Object}  props.record    The trashed submission.
 * @param {boolean} props.mayDelete Whether this person may delete it for good.
 * @return {import('react').ReactElement} The line.
 */
function TrashLine( { record, mayDelete } ) {
	return (
		<div className="corex-pane__trash" role="note">
			<p>
				<strong>{ __( 'In the trash.', 'corex' ) }</strong>{ ' ' }
				{ record.trashed_by_name &&
					sprintf(
						/* translators: %s: the name of the person who moved the submission to the trash. */
						__( 'Moved there by %s.', 'corex' ),
						record.trashed_by_name
					) }{ ' ' }
				<CorexTime
					value={ record.trashed_at }
					absent={ __( 'When was not recorded.', 'corex' ) }
				/>
			</p>
			<p className="corex-pane__muted">
				{ __(
					'Restore it to reply, add a note, or change its status or owner.',
					'corex'
				) }
			</p>
			{ ! mayDelete && (
				<p className="corex-pane__muted">{ cannotDeleteReason() }</p>
			) }
		</div>
	);
}

/**
 * How to reach the sender, through which form it came and when; under it, quietly, the
 * submission's number and whether it has been read.
 *
 * @param {Object} props
 * @param {Object} props.record The open submission.
 * @param {Object} props.inbox  The inbox's requests.
 * @param {Object} props.work   The pane's `{ pending, during }`.
 * @return {import('react').ReactElement} The two lines.
 */
function PaneHeader( { record, inbox, work } ) {
	const contact = contactOf( record );
	const read = Boolean( record.read_at );
	// Said once: under its own question where the form asked for it.
	const answered = answersOf( record ).some(
		( { value } ) => String( value ).trim() === contact.phone
	);
	const received = formatDateTime( record.created_at, 'full' );

	return (
		<div className="corex-pane__header">
			<p className="corex-pane__contact">
				{ contact.email && (
					<span>
						<a href={ `mailto:${ contact.email }` } translate="no">
							<bdi>{ contact.email }</bdi>
						</a>
					</span>
				) }
				{ contact.phone && ! answered && (
					<span>
						<a href={ `tel:${ contact.phoneHref }` }>
							<bdi dir="ltr">{ contact.phone }</bdi>
						</a>
					</span>
				) }
				<span>
					<bdi>
						{ record.flow ||
							record.form ||
							__( 'Unknown form', 'corex' ) }
					</bdi>
				</span>
				<span>
					{ shortMoment( record.created_at ) ||
						__( 'Date not recorded', 'corex' ) }
				</span>
			</p>
			<div className="corex-pane__state">
				<span>
					<bdi dir="ltr">{ `#${ record.id }` }</bdi>
				</span>
				{ received.isPresent && (
					<time dateTime={ received.machine }>
						{ received.human }
					</time>
				) }
				<span className="corex-pane__read">
					{ read ? __( 'Read', 'corex' ) : __( 'Unread', 'corex' ) }
				</span>
				{ ! record.trashed && (
					<Button
						variant="link"
						disabled={ work.pending !== '' }
						onClick={ () =>
							work.during( 'read', () =>
								inbox.update( record.id, {
									[ read ? 'mark_unread' : 'mark_read' ]:
										true,
									expected_updated_at: record.updated_at,
								} )
							)
						}
						{ ...workingProps( work.pending === 'read' ) }
					>
						{ read
							? __( 'Mark unread', 'corex' )
							: __( 'Mark read', 'corex' ) }
					</Button>
				) }
			</div>
		</div>
	);
}

/**
 * Where the submission stands and whose it is, side by side at the top (FR-030). In the trash they
 * are words: there is nothing to change until it is restored.
 *
 * @param {Object} props
 * @param {Object} props.record The open submission.
 * @param {Object} props.inbox  The inbox's requests.
 * @param {Object} props.work   The pane's `{ pending, during }`.
 * @return {import('react').ReactElement} The two.
 */
function StatusAndOwner( { record, inbox, work } ) {
	const owners = ownerOptions( record );
	const owner = ownerValue( record );
	const change = ( key, values ) =>
		work.during( key, () =>
			inbox.update( record.id, {
				...values,
				expected_updated_at: record.updated_at,
			} )
		);
	const fields = [
		{
			key: 'status',
			label: __( 'Status', 'corex' ),
			value: record.status,
			options: STATUS_OPTIONS,
			words: <StatusBadge status={ record.status } />,
			sent: ( status ) => ( { status } ),
		},
		{
			key: 'owner',
			label: __( 'Owner', 'corex' ),
			value: owner,
			options: owners,
			words: (
				<bdi>
					{ owners.find( ( { value } ) => value === owner )?.label }
				</bdi>
			),
			sent: assignmentOf,
		},
	];

	return (
		<div className="corex-pane__triage">
			{ fields.map( ( field ) => (
				<div key={ field.key } className="corex-field">
					<span>{ field.label }</span>
					{ record.trashed ? (
						<div>{ field.words }</div>
					) : (
						<CorexSelect
							label={ field.label }
							value={ field.value }
							options={ field.options }
							block
							disabled={ work.pending !== '' }
							onChange={ ( value ) =>
								change( field.key, field.sent( value ) )
							}
						/>
					) }
				</div>
			) ) }
		</div>
	);
}

function Answers( { record } ) {
	const answers = answersOf( record );

	return (
		<Section title={ __( 'Answers', 'corex' ) }>
			{ answers.length === 0 ? (
				<p className="corex-pane__muted">
					{ __( 'This submission holds no answers.', 'corex' ) }
				</p>
			) : (
				<Fields entries={ answers } contact={ contactOf( record ) } />
			) }
		</Section>
	);
}

function Notes( { record, inbox, work, readOnly = false } ) {
	const fieldId = useId();
	// What is being written is kept while the page is open, by the submission it is about.
	const [ note, setNote ] = useState( () => inbox.notes.get( record.id ) );
	const write = ( words ) => {
		inbox.notes.set( record.id, words );
		setNote( words );
	};
	const removed = record.retention_state === 'anonymized';
	useEffect( () => {
		if ( removed ) {
			setNote( '' );
		}
	}, [ removed ] );
	const notes = record.notes || [];

	return (
		<Section title={ __( 'Team notes', 'corex' ) }>
			{ notes.length > 0 && (
				<ul className="corex-pane__timeline">
					{ notes.map( ( item ) => (
						<li key={ item.id }>
							<bdi>{ item.body }</bdi>
							<small>
								<CorexTime
									value={ item.created_at }
									absent={ __( 'Not recorded', 'corex' ) }
								/>
							</small>
						</li>
					) ) }
				</ul>
			) }
			{ readOnly && notes.length === 0 && (
				<p className="corex-pane__muted">
					{ __( 'No notes were added.', 'corex' ) }
				</p>
			) }
			{ ! readOnly && (
				<>
					<div className="corex-field">
						<label htmlFor={ `${ fieldId }-note` }>
							{ __( 'Add a note for the team', 'corex' ) }
						</label>
						<textarea
							id={ `${ fieldId }-note` }
							value={ note }
							onChange={ ( event ) =>
								write( event.target.value )
							}
						/>
					</div>
					<div className="corex-pane__actions">
						<Button
							variant="secondary"
							disabled={ ! note.trim() || work.pending !== '' }
							onClick={ () =>
								work.during( 'note', async () => {
									if (
										await inbox.addNote( record.id, {
											body: note,
											visibility: 'corex-team',
										} )
									) {
										write( '' );
									}
								} )
							}
							{ ...workingProps( work.pending === 'note' ) }
						>
							{ __( 'Add note', 'corex' ) }
						</Button>
					</div>
				</>
			) }
		</Section>
	);
}

/**
 * Who did what, and when, open (FR-030). Which version of the form it was sent with is where it
 * began, so it is the last line.
 *
 * @param {Object} props
 * @param {Object} props.record The open submission.
 * @return {import('react').ReactElement|null} The history, or nothing when nothing was recorded.
 */
function History( { record } ) {
	const events = record.timeline || [];
	const version = formVersionLine( record );

	if ( events.length === 0 && version === '' ) {
		return null;
	}

	return (
		<Section title={ __( 'History', 'corex' ) }>
			<ul className="corex-pane__timeline corex-pane__history">
				{ events.map( ( event, index ) => (
					<li key={ event.id || index }>
						<bdi>{ historyLine( event, record ) }</bdi>
						<small>
							<CorexTime
								value={ event.created_at || event.occurred_at }
								absent={ __( 'Not recorded', 'corex' ) }
							/>
						</small>
					</li>
				) ) }
				{ version !== '' && <li>{ version }</li> }
			</ul>
		</Section>
	);
}

/**
 * A consent is kept as what was asked and what was answered: words, not its stored shape.
 * @param {Object} consent One stored consent.
 * @return {string} The words.
 */
const consentWords = ( consent ) =>
	[ consent?.statement, consent?.value ].filter( Boolean ).join( ' · ' );

function TechnicalDetails( { record } ) {
	const groups = technicalGroups( record );

	if ( groups.length === 0 ) {
		return (
			<p className="corex-pane__muted corex-pane__nothing">
				{ __(
					'No hidden fields, campaign data or consent record were stored with this submission.',
					'corex'
				) }
			</p>
		);
	}

	return (
		<details className="corex-pane__more">
			<summary>{ __( 'Technical details', 'corex' ) }</summary>
			{ groups.map( ( group ) => (
				<div key={ group.id } className="corex-pane__group">
					<h4>{ group.title }</h4>
					<Fields
						entries={ group.entries.map( ( [ key, value ] ) =>
							group.id === 'consent_snapshot'
								? {
										key,
										label: value?.label || key,
										value: consentWords( value ),
									}
								: { key, label: key, value }
						) }
					/>
				</div>
			) ) }
		</details>
	);
}
