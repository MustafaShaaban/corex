/* eslint-disable jsx-a11y/no-interactive-element-to-noninteractive-role, jsx-a11y/no-redundant-roles --
   the roles are what a table laid out as cards on a phone would otherwise lose. */
/**
 * The inbox's list, and the trash's (spec 133, slice 5; US3): a table on a desktop, a card per
 * submission on a phone, from the same markup. The roles are written out because a table laid out as
 * cards is no longer a table to a screen reader without them.
 */
import { __, sprintf } from '@wordpress/i18n';
import { formatDateTime } from '../admin/adminDateTime.js';
import { DELIVERY_META, StatusBadge } from './badges.js';
import { VIEW_TRASH, deletesAt, toggleSubmission } from './inbox.js';
import { shortMoment } from './received.js';

/** The detail pane's id, so the row that opened it can say which element it controls. */
export const DETAIL_ID = 'corex-submission-detail';

/** What went wrong with a notification is said on the row. That one went out is not news. */
const TROUBLE = [ 'failed', 'rejected', 'bounced' ];

const headings = ( trash ) => [
	{ key: 'from', label: __( 'From', 'corex' ) },
	{ key: 'message', label: __( 'Form and message', 'corex' ) },
	{ key: 'status', label: __( 'Status', 'corex' ) },
	...( trash
		? [
				{ key: 'trashed', label: __( 'Moved to trash', 'corex' ) },
				{ key: 'deleted', label: __( 'Deleted for good', 'corex' ) },
			]
		: [
				{ key: 'owner', label: __( 'Owner', 'corex' ) },
				{ key: 'received', label: __( 'Received', 'corex' ) },
			] ),
];

/**
 * A moment said short, with the whole of it for a screen reader. To the eye the whole date is in
 * the submission itself, one press away.
 *
 * @param {Object}             props
 * @param {string|number|null} props.value The stored moment.
 * @return {import('react').ReactElement} The moment.
 */
function ShortTime( { value } ) {
	const full = formatDateTime( value, 'full' );
	if ( ! full.isPresent ) {
		return <span>{ __( 'Not recorded', 'corex' ) }</span>;
	}

	return (
		<time dateTime={ full.machine }>
			<span aria-hidden="true">{ shortMoment( value ) }</span>
			<span className="screen-reader-text">{ full.human }</span>
		</time>
	);
}

function rowClassName( item, openId ) {
	return [
		item.read_at ? '' : 'is-unread',
		item.id === openId ? 'is-open' : '',
	]
		.filter( Boolean )
		.join( ' ' );
}

/**
 * Who sent it: the row's one control. Its hit area is stretched over the whole row in the
 * stylesheet, so any cell opens the submission and the keyboard still meets one stop per row.
 *
 * @param {Object}   props
 * @param {Object}   props.item   The submission.
 * @param {boolean}  props.isOpen Whether its detail is open.
 * @param {Function} props.onOpen Opens it.
 * @return {import('react').ReactElement} The control.
 */
function Sender( { item, isOpen, onOpen } ) {
	const email = item.submitter_email || '';
	const sender = item.submitter_name || email;
	const under = email || `#${ item.id }`;

	return (
		<button
			type="button"
			className="corex-inbox__row-button"
			data-submission={ item.id }
			aria-expanded={ isOpen }
			aria-controls={ DETAIL_ID }
			onClick={ onOpen }
		>
			{ ! item.read_at && (
				<>
					<span className="corex-inbox__unread" aria-hidden="true" />
					<span className="screen-reader-text">
						{ __( 'Unread', 'corex' ) }{ ' ' }
					</span>
				</>
			) }
			<strong dir="auto" translate={ sender === '' ? undefined : 'no' }>
				{ sender || __( 'Anonymous', 'corex' ) }
			</strong>
			{ item.is_test && <em>{ __( 'Test', 'corex' ) }</em> }
			{ under !== sender && (
				<small dir="auto" translate="no">
					{ under }
				</small>
			) }
		</button>
	);
}

function Message( { item } ) {
	const trouble = TROUBLE.includes( item.delivery?.status )
		? DELIVERY_META[ item.delivery.status ].label
		: '';

	return (
		<>
			<span className="corex-inbox__form-line">
				<span className="corex-inbox__form" dir="auto" translate="no">
					{ item.flow || item.form }
				</span>
			</span>
			{ item.message !== '' && (
				<span className="corex-inbox__message">
					<span dir="auto" translate="no">
						{ item.message }
					</span>
				</span>
			) }
			{ trouble !== '' && (
				<small className="corex-inbox__trouble">
					<span
						className="dashicons dashicons-warning"
						aria-hidden="true"
					/>
					{ trouble }
				</small>
			) }
		</>
	);
}

/**
 * What becomes of a submission in the trash. On a phone each fact carries its column's name, which
 * a card has no other place for.
 *
 * @param {Object} props
 * @param {Object} props.item      The submission.
 * @param {number} props.trashDays How many days the trash keeps one; 0 for no limit.
 * @return {import('react').ReactElement} Its two cells.
 */
function TrashCells( { item, trashDays } ) {
	const goes = deletesAt( item.trashed_at, trashDays );

	return (
		<>
			<td role="cell" className="is-trashed">
				<span className="corex-inbox__cell-name" aria-hidden="true">
					{ __( 'Moved to trash', 'corex' ) }
				</span>
				<ShortTime value={ item.trashed_at } />
				{ item.trashed_by_name && (
					<small dir="auto" translate="no">
						{ item.trashed_by_name }
					</small>
				) }
			</td>
			<td role="cell" className="is-deleted">
				<span className="corex-inbox__cell-name" aria-hidden="true">
					{ __( 'Deleted for good', 'corex' ) }
				</span>
				{ goes === '' ? (
					<span>{ __( 'When someone deletes it', 'corex' ) }</span>
				) : (
					<ShortTime value={ goes } />
				) }
			</td>
		</>
	);
}

/**
 * @param {Object}   props
 * @param {string}   props.view     The view shown.
 * @param {Object}   props.state    The inbox's state.
 * @param {Function} props.onSelect Takes the ids now chosen.
 * @param {Function} props.onOpen   Opens a submission by its id.
 * @return {import('react').ReactElement} The list.
 */
export default function InboxTable( { view, state, onSelect, onOpen } ) {
	const trash = view === VIEW_TRASH;
	const openId = state.drawer.open ? state.drawer.id : 0;
	const ids = state.items.map( ( item ) => item.id );
	const all = ids.every( ( id ) => state.selectedIds.includes( id ) );

	return (
		<div className="corex-inbox__table-wrap">
			<table
				role="table"
				className={ `corex-inbox__table${ trash ? ' is-trash' : '' }` }
				aria-label={
					trash
						? __( 'Submissions in the trash', 'corex' )
						: __( 'Submissions', 'corex' )
				}
			>
				<thead role="rowgroup">
					<tr role="row">
						<th
							role="columnheader"
							scope="col"
							className="corex-inbox__select-cell"
						>
							<label
								className="corex-inbox__select"
								htmlFor="corex-select-page"
							>
								<input
									id="corex-select-page"
									type="checkbox"
									checked={ all }
									onChange={ () =>
										onSelect( all ? [] : ids )
									}
								/>
								<span className="corex-inbox__select-words">
									{ __( 'Select page', 'corex' ) }
								</span>
							</label>
						</th>
						{ headings( trash ).map( ( { key, label } ) => (
							<th
								key={ key }
								role="columnheader"
								scope="col"
								className={ `is-${ key }` }
							>
								{ label }
							</th>
						) ) }
					</tr>
				</thead>
				<tbody role="rowgroup">
					{ state.items.map( ( item ) => (
						<tr
							key={ item.id }
							role="row"
							className={ rowClassName( item, openId ) }
							aria-current={
								item.id === openId ? 'true' : undefined
							}
						>
							<td
								role="cell"
								className="corex-inbox__select-cell"
							>
								<label
									className="corex-inbox__select"
									htmlFor={ `corex-select-${ item.id }` }
								>
									<input
										id={ `corex-select-${ item.id }` }
										type="checkbox"
										checked={ state.selectedIds.includes(
											item.id
										) }
										onChange={ () =>
											onSelect(
												toggleSubmission(
													state.selectedIds,
													item.id
												)
											)
										}
									/>
									<span className="screen-reader-text">
										{ sprintf(
											/* translators: %d: submission ID. */
											__(
												'Select submission %d',
												'corex'
											),
											item.id
										) }
									</span>
								</label>
							</td>
							<td role="cell" className="is-from">
								<Sender
									item={ item }
									isOpen={ item.id === openId }
									onOpen={ () => onOpen( item.id ) }
								/>
							</td>
							<td role="cell" className="is-message">
								<Message item={ item } />
							</td>
							<td role="cell" className="is-status">
								<StatusBadge status={ item.status } />
							</td>
							{ trash ? (
								<TrashCells
									item={ item }
									trashDays={ state.trashDays }
								/>
							) : (
								<>
									<td role="cell" className="is-owner">
										<bdi>{ item.owner_name }</bdi>
									</td>
									<td role="cell" className="is-received">
										<ShortTime value={ item.created_at } />
									</td>
								</>
							) }
						</tr>
					) ) }
				</tbody>
			</table>
		</div>
	);
}
