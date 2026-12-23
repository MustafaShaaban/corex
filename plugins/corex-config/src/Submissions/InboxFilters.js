/**
 * The inbox's filters (spec 133, slice 5; US3): one row on a desktop, and on a phone the search box
 * with a button that opens the rest in place. Under them, how long submissions are kept.
 */
import { useEffect, useId, useRef, useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import CorexSelect from '../admin/components/CorexSelect.js';
import { STATUS_OPTIONS } from './badges.js';
import { filtersInUse } from './filters.js';
import { CUSTOM_RANGE, RECEIVED_OPTIONS } from './received.js';

/** How long the search box waits after the last key before it asks. */
const SEARCH_WAIT = 300;

/**
 * The forms to filter by. The value is the flow's id, because that is what a submission stores. A
 * form registered in code has no flow row, so it arrives with id 0 and is sent as `slug:<slug>`:
 * sending 0 would read as "all forms".
 *
 * @param {Array<Object>} flows The forms this site has.
 * @return {Array<Object>} Options, every form first.
 */
function formOptions( flows ) {
	return [
		{ value: '', label: __( 'All forms', 'corex' ) },
		...flows.map( ( flow ) => ( {
			value: flow.id > 0 ? String( flow.id ) : `slug:${ flow.slug }`,
			label: flow.name,
		} ) ),
	];
}

/**
 * The owners to filter by. An address can name one that owns nothing here now: it stays in the
 * list while it is chosen, because a filter in force must be seen to be.
 *
 * @param {Array<Object>} owners The owners the server found, each a code and a name.
 * @param {string}        chosen The owner chosen.
 * @return {Array<Object>} Options, any owner first.
 */
function ownerOptions( owners, chosen ) {
	const missing =
		chosen !== '' && ! owners.some( ( { value } ) => value === chosen );

	return [
		{ value: '', label: __( 'Any owner', 'corex' ) },
		...owners,
		...( missing
			? [ { value: chosen, label: __( 'Chosen owner', 'corex' ) } ]
			: [] ),
	];
}

function SearchBox( { value, onSearch } ) {
	const id = useId();
	const [ text, setText ] = useState( value );
	const waiting = useRef( 0 );
	// The filter can change without the box: "Clear filters" empties it.
	useEffect( () => {
		clearTimeout( waiting.current );
		setText( value );
	}, [ value ] );
	useEffect( () => () => clearTimeout( waiting.current ), [] );

	return (
		<div className="corex-inbox__search">
			<label className="screen-reader-text" htmlFor={ id }>
				{ __( 'Search submissions', 'corex' ) }
			</label>
			<span className="dashicons dashicons-search" aria-hidden="true" />
			<input
				id={ id }
				type="search"
				value={ text }
				onChange={ ( event ) => {
					const typed = event.target.value;
					setText( typed );
					clearTimeout( waiting.current );
					waiting.current = setTimeout(
						() => onSearch( typed ),
						SEARCH_WAIT
					);
				} }
				placeholder={ __( 'Names, emails, forms', 'corex' ) }
			/>
		</div>
	);
}

function CustomDates( { filters, update } ) {
	const id = useId();
	const field = ( key, label ) => (
		<div className="corex-inbox__date">
			<label htmlFor={ `${ id }-${ key }` }>{ label }</label>
			<input
				id={ `${ id }-${ key }` }
				type="date"
				value={ filters[ key ] }
				onChange={ ( event ) => update( key, event.target.value ) }
			/>
		</div>
	);

	return (
		<div
			className="corex-inbox__dates"
			role="group"
			aria-label={ __( 'Received between', 'corex' ) }
		>
			{ field( 'dateFrom', __( 'From', 'corex' ) ) }
			{ field( 'dateTo', __( 'To', 'corex' ) ) }
		</div>
	);
}

function Checkbox( { label, checked, onChange } ) {
	const id = useId();

	return (
		<span className="corex-inbox__check">
			<input
				id={ id }
				type="checkbox"
				checked={ checked }
				onChange={ ( event ) => onChange( event.target.checked ) }
			/>
			<label htmlFor={ id }>{ label }</label>
		</span>
	);
}

/**
 * The filters, and the line under them.
 *
 * @param {Object}                   props
 * @param {Object}                   props.filters The filters in force.
 * @param {Function}                 props.update  Changes one: its name and value.
 * @param {Array<Object>}            props.flows   The forms this site has; none without the forms add-on.
 * @param {Array<Object>}            props.owners  The owners to filter by: code and name.
 * @param {{text:string,url:string}} props.keeping How long these are kept, and where that is set
 *                                                 for whoever may open it.
 * @return {import('react').ReactElement} The filters.
 */
export default function InboxFilters( {
	filters,
	update,
	flows,
	owners,
	keeping,
} ) {
	const [ expanded, setExpanded ] = useState( false );
	const restId = useId();
	const checksId = useId();
	const inUse = filtersInUse( filters );

	return (
		<section
			className="corex-inbox__filters"
			data-expanded={ expanded ? 'true' : 'false' }
			aria-label={ __( 'Submission filters', 'corex' ) }
		>
			<div className="corex-inbox__filter-row">
				<SearchBox
					value={ filters.search }
					onSearch={ ( search ) => update( 'search', search ) }
				/>
				<button
					type="button"
					className="button corex-inbox__filters-toggle"
					aria-expanded={ expanded }
					aria-controls={ `${ restId } ${ checksId }` }
					onClick={ () => setExpanded( ! expanded ) }
				>
					{ inUse > 0
						? sprintf(
								/* translators: %d: how many filters are in use. */
								__( 'Filters, %d', 'corex' ),
								inUse
							)
						: __( 'Filters', 'corex' ) }
				</button>
				<div className="corex-inbox__filter-rest" id={ restId }>
					{ /* Without the forms add-on there is no form to choose (Principle IX). */ }
					{ flows.length > 0 && (
						<CorexSelect
							label={ __( 'Form', 'corex' ) }
							value={ filters.flow }
							options={ formOptions( flows ) }
							onChange={ ( flow ) => update( 'flow', flow ) }
							block
						/>
					) }
					<CorexSelect
						label={ __( 'Status', 'corex' ) }
						value={ filters.status }
						options={ [
							{ value: '', label: __( 'Any status', 'corex' ) },
							{
								value: 'open',
								label: __(
									'Open (new or in progress)',
									'corex'
								),
							},
							...STATUS_OPTIONS,
						] }
						onChange={ ( status ) => update( 'status', status ) }
						block
					/>
					<CorexSelect
						label={ __( 'Owner', 'corex' ) }
						value={ filters.owner }
						options={ ownerOptions( owners, filters.owner ) }
						onChange={ ( owner ) => update( 'owner', owner ) }
						block
					/>
					<CorexSelect
						label={ __( 'Received', 'corex' ) }
						value={ filters.received }
						options={ RECEIVED_OPTIONS }
						onChange={ ( range ) => update( 'received', range ) }
						block
					/>
				</div>
			</div>
			{ filters.received === CUSTOM_RANGE && (
				<CustomDates filters={ filters } update={ update } />
			) }
			<div className="corex-inbox__under">
				{ keeping.text !== '' && (
					<p className="corex-inbox__keeping">
						{ keeping.text }
						{ keeping.url !== '' && (
							<>
								{ ' ' }
								<a href={ keeping.url }>
									{ __( 'Data retention', 'corex' ) }
								</a>
							</>
						) }
					</p>
				) }
				<div className="corex-inbox__checks" id={ checksId }>
					<Checkbox
						label={ __( 'Include marked tests', 'corex' ) }
						checked={ filters.includeTest }
						onChange={ ( on ) => update( 'includeTest', on ) }
					/>
					<Checkbox
						label={ __( 'Unread only', 'corex' ) }
						checked={ filters.unread }
						onChange={ ( on ) => update( 'unread', on ) }
					/>
				</div>
			</div>
		</section>
	);
}
