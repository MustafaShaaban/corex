/**
 * The settings of a Query Loop of chosen records (spec 149, FR-001, FR-002, FR-005): its post type, a
 * search by title, and the chosen records in order, each with a button to move it up, move it down
 * and remove it. WordPress's own components only.
 *
 * Every change is said to a screen reader, and the keyboard stays where it was: on the button of a
 * record that moved, on the next record when one is removed, on the search when none is left.
 */
// eslint-disable-next-line import/no-extraneous-dependencies -- WordPress serves it; never bundled.
import { speak } from '@wordpress/a11y';
import {
	Button,
	ComboboxControl,
	Flex,
	FlexBlock,
	FlexItem,
	PanelBody,
	SelectControl,
} from '@wordpress/components';
import { useDebounce } from '@wordpress/compose';
import { useEffect, useMemo, useRef, useState } from '@wordpress/element';
import { __, _n, sprintf } from '@wordpress/i18n';

import { KEY, LIMIT, LOCK, chosenIn, moved } from './choice';
import { nameOf, useChosen, useListedTypes, useOffered } from './records';

/** The wait between the last key and the search, WordPress's own for its Query Loop. */
const TYPING = 250;

/** The keyboard's place when no record is left. */
const SEARCH = 'search';

/**
 * The records offered, each named so that two with one title can be told apart.
 *
 * @param {Array<Object>} records What the search found.
 * @return {Array<{label: string, value: number}>} The options of the search field.
 */
function options( records ) {
	const names = records.map( nameOf );

	return records.map( ( { id }, at ) => ( {
		value: id,
		label:
			names.indexOf( names[ at ] ) === names.lastIndexOf( names[ at ] )
				? names[ at ]
				: `${ names[ at ] } #${ id }`,
	} ) );
}

function PostType( { postType, locked, holds, onChange } ) {
	const types = useListedTypes();
	const known = types?.some( ( { slug } ) => slug === postType );
	let help;
	if ( locked ) {
		help = __( 'Set by the pattern this list came from.', 'corex' );
	} else if ( types && ! known ) {
		help = __(
			'This post type is not on the site any more. Choose another.',
			'corex'
		);
	} else if ( holds ) {
		help = __( 'Changing this empties the list.', 'corex' );
	}

	return (
		<SelectControl
			__next40pxDefaultSize
			__nextHasNoMarginBottom
			label={ __( 'Post type', 'corex' ) }
			help={ help }
			disabled={ locked || ! types }
			value={ postType }
			options={ [
				...( known ? [] : [ { value: postType, label: postType } ] ),
				...( types ?? [] ).map( ( { slug, labels } ) => ( {
					value: slug,
					label: labels.singular_name,
				} ) ),
			] }
			onChange={ onChange }
		/>
	);
}

/**
 * Keeps Enter from the search field while its list shows no marked record: WordPress's field would hand
 * over the record marked before the last keys were typed, and empty what was typed.
 *
 * @param {KeyboardEvent} event A key pressed in the search.
 */
function holdEnter( event ) {
	if (
		event.key === 'Enter' &&
		! event.target.hasAttribute( 'aria-activedescendant' )
	) {
		event.preventDefault();
	}
}

function Search( { postType, ids, onAdd } ) {
	const [ words, setWords ] = useState( '' );
	const { records, loading } = useOffered( postType, words, ids );
	// The same objects while they say the same: WordPress marks the first option again when they change,
	// and the site's records change as the canvas loads.
	const said = JSON.stringify( options( records ) );
	const offered = useMemo( () => JSON.parse( said ), [ said ] );

	return (
		<div onKeyDownCapture={ holdEnter }>
			<ComboboxControl
				__next40pxDefaultSize
				__nextHasNoMarginBottom
				label={ __( 'Add a record', 'corex' ) }
				help={ sprintf(
					// translators: %d: the most records a list can hold.
					__(
						'Search by title. A list holds up to %d records.',
						'corex'
					),
					LIMIT
				) }
				value={ null }
				options={ offered }
				isLoading={ loading }
				// Opened by typing, an arrow or a click. Opening on focus would speak over what was just
				// removed, and put the next Enter on a record nobody asked for.
				expandOnFocus={ false }
				onFilterValueChange={ useDebounce( setWords, TYPING ) }
				onChange={ ( id ) => {
					const option = offered.find(
						( { value } ) => value === id
					);
					if ( option ) {
						setWords( '' );
						onAdd( option );
					}
				} }
			/>
		</div>
	);
}

function Row( { record, first, last, onMove, onRemove, button } ) {
	const { id, name, problem } = record;
	const actions = [
		{
			action: 'up',
			icon: 'arrow-up-alt2',
			// translators: %s: a record's title.
			label: sprintf( __( 'Move “%s” up', 'corex' ), name ),
			disabled: first,
			onClick: () => onMove( record, -1 ),
		},
		{
			action: 'down',
			icon: 'arrow-down-alt2',
			// translators: %s: a record's title.
			label: sprintf( __( 'Move “%s” down', 'corex' ), name ),
			disabled: last,
			onClick: () => onMove( record, 1 ),
		},
		{
			action: 'remove',
			icon: 'no-alt',
			// translators: %s: a record's title.
			label: sprintf( __( 'Remove “%s”', 'corex' ), name ),
			disabled: false,
			onClick: () => onRemove( record ),
		},
	];

	return (
		<li>
			<Flex gap={ 1 }>
				<FlexBlock style={ { overflowWrap: 'anywhere' } }>
					{ name }
					{ problem && <div>{ problem }</div> }
				</FlexBlock>
				<FlexItem>
					{ actions.map( ( { action, ...props } ) => (
						<Button
							key={ action }
							ref={ button( id, action ) }
							size="small"
							// At the end of the list the keyboard stays on the button.
							accessibleWhenDisabled
							{ ...props }
						/>
					) ) }
				</FlexItem>
			</Flex>
		</li>
	);
}

export function ChosenRecordsPanel( { query, setQuery } ) {
	const { postType = 'post' } = query;
	const ids = useMemo( () => chosenIn( query ), [ query ] );
	const { records, remember } = useChosen( postType, ids );

	const panel = useRef();
	const buttons = useRef( {} );
	const goTo = useRef( null );
	const toSay = useRef( null );
	const button = ( id, action ) => ( element ) => {
		buttons.current[ `${ id } ${ action }` ] = element;
	};

	// After the change is drawn: a moved row takes its button, and the keyboard with it. What changed is
	// said last, or WordPress's own "Item selected." would take its place.
	useEffect( () => {
		if ( goTo.current ) {
			const place =
				goTo.current === SEARCH
					? panel.current?.querySelector( '[role="combobox"]' )
					: buttons.current[ goTo.current ];
			goTo.current = null;
			place?.focus();
		}
		if ( toSay.current ) {
			speak( toSay.current );
			toSay.current = null;
		}
	}, [ query ] );

	const choose = ( next, place, said ) => {
		goTo.current = place;
		toSay.current = said;
		setQuery( { [ KEY ]: next } );
	};

	const add = ( { value: id, label } ) => {
		const next = [ ...ids, id ];
		remember( id, label );
		choose(
			next,
			// The search leaves the panel with the last record it can add.
			next.length < LIMIT ? null : `${ id } remove`,
			sprintf(
				// translators: 1: a record's title, 2: how many records are chosen.
				_n(
					'“%1$s” added. %2$d record chosen.',
					'“%1$s” added. %2$d records chosen.',
					next.length,
					'corex'
				),
				label,
				next.length
			)
		);
	};

	const move = ( { id, name }, step ) => {
		const next = moved( ids, id, step );
		choose(
			next,
			`${ id } ${ step < 0 ? 'up' : 'down' }`,
			sprintf(
				// translators: 1: a record's title, 2: its new place, 3: how many records are chosen.
				__( '“%1$s” is now number %2$d of %3$d.', 'corex' ),
				name,
				next.indexOf( id ) + 1,
				next.length
			)
		);
	};

	const remove = ( { id, name } ) => {
		const at = ids.indexOf( id );
		const next = ids.filter( ( other ) => other !== id );
		const neighbour = next[ Math.min( at, next.length - 1 ) ];
		choose(
			next,
			neighbour ? `${ neighbour } remove` : SEARCH,
			// translators: %s: a record's title.
			sprintf( __( '“%s” removed.', 'corex' ), name )
		);
	};

	const changeType = ( type ) => {
		setQuery( { postType: type, [ KEY ]: [] } );
		if ( ids.length ) {
			speak( __( 'The list is empty.', 'corex' ) );
		}
	};

	return (
		<PanelBody title={ __( 'Chosen records', 'corex' ) }>
			<Flex ref={ panel } direction="column" gap={ 4 }>
				{ /* On its own, or the sidebar adds its space under a field to the panel's. */ }
				<div>
					<PostType
						postType={ postType }
						locked={ Boolean( query[ LOCK ] ) }
						holds={ ids.length > 0 }
						onChange={ changeType }
					/>
				</div>
				{ ids.length < LIMIT ? (
					<Search
						key={ postType }
						postType={ postType }
						ids={ ids }
						onAdd={ add }
					/>
				) : (
					<div>
						{ sprintf(
							// translators: %d: the most records a list can hold.
							__(
								'The list holds %d records, the most it can. Remove one to add another.',
								'corex'
							),
							LIMIT
						) }
					</div>
				) }
				{ ids.length > 0 ? (
					<ol style={ { marginBlock: 0 } }>
						{ records.map( ( record, at ) => (
							<Row
								key={ record.id }
								record={ record }
								first={ at === 0 }
								last={ at === records.length - 1 }
								onMove={ move }
								onRemove={ remove }
								button={ button }
							/>
						) ) }
					</ol>
				) : (
					<div>
						{ __(
							'Choose the records to show. Until you do, the page shows what the “No results” block says.',
							'corex'
						) }
					</div>
				) }
			</Flex>
		</PanelBody>
	);
}
