/**
 * Jest: the settings of a Query Loop of chosen records (spec 149, FR-001, FR-002, FR-005), over a
 * stand-in for the site's records. WordPress's components are plain elements here, because Jest cannot
 * load the real ones; `tests/e2e/chosen-records.spec.js` works them, and reads the canvas and the page.
 */
// React comes from the root's devDependencies.
// eslint-disable-next-line import/no-extraneous-dependencies
import { act } from 'react';
// eslint-disable-next-line import/no-extraneous-dependencies
import { createRoot } from 'react-dom/client';
import { useState } from '@wordpress/element';

import { ChosenRecordsPanel } from './panel';

const mockSpoken = [];
const mockAsked = [];
const mockOffered = [];
let mockLoading = false;
let mockMarked;

const mockSite = [
	{ id: 1, title: { rendered: 'One' } },
	{ id: 2, title: { rendered: '<em>Two</em> &amp; more' } },
	{ id: 3, title: { rendered: '' } },
	{ id: 4, title: { rendered: 'Draft four' }, status: 'draft' },
	{ id: 5, title: { rendered: 'Locked' }, content: { protected: true } },
	{ id: 6, title: { rendered: 'Same' } },
	{ id: 7, title: { rendered: 'Same' } },
	{ id: 8, title: { rendered: 'Eight' }, status: 'pending' },
	{ id: 9, title: { rendered: 'Nine' }, status: 'private' },
	{ id: 10, title: { rendered: 'Ten' }, status: 'future' },
	{ id: 11, title: { rendered: 'Eleven' }, status: 'trash' },
];

const mockTypes = [
	{ slug: 'post', viewable: true, labels: { singular_name: 'Post' } },
	{ slug: 'story', viewable: true, labels: { singular_name: 'Story' } },
	{ slug: 'attachment', viewable: true, labels: { singular_name: 'Media' } },
	{ slug: 'wp_block', viewable: false, labels: { singular_name: 'Pattern' } },
];

jest.mock(
	'@wordpress/components',
	() => {
		const { forwardRef } = jest.requireActual( 'react' );
		const Plain = ( { children } ) => <div>{ children }</div>;

		return {
			PanelBody: Plain,
			FlexBlock: Plain,
			FlexItem: Plain,
			Flex: forwardRef( ( { children }, ref ) => (
				<div ref={ ref }>{ children }</div>
			) ),
			Button: forwardRef( ( { label, disabled, onClick }, ref ) => (
				<button
					ref={ ref }
					aria-label={ label }
					aria-disabled={ disabled }
					onClick={ disabled ? undefined : onClick }
				/>
			) ),
			SelectControl: ( { help, options, value, disabled, onChange } ) => (
				<div>
					<select
						value={ value }
						disabled={ disabled }
						onChange={ ( event ) => onChange( event.target.value ) }
					>
						{ options.map( ( option ) => (
							<option key={ option.value } value={ option.value }>
								{ option.label }
							</option>
						) ) }
					</select>
					{ help }
				</div>
			),
			// As WordPress's: Enter hands over the option marked last, though the list no longer shows it, and
			// says "Item selected." after that; an option is named on the field only while the list shows it.
			ComboboxControl: ( {
				options,
				onChange,
				onFilterValueChange,
				expandOnFocus = true,
			} ) => (
				<div ref={ () => mockOffered.push( options ) }>
					<input
						role="combobox"
						aria-expanded={ expandOnFocus }
						aria-controls="offered"
						aria-activedescendant={ mockMarked }
						onInput={ ( event ) =>
							onFilterValueChange( event.target.value )
						}
						onKeyDown={ ( event ) => {
							if ( ! event.defaultPrevented ) {
								onChange( 2 );
								mockSpoken.push( 'Item selected.' );
							}
						} }
					/>
					<div id="offered">
						{ options.map( ( option ) => (
							<button
								key={ option.value }
								data-offered
								onClick={ () => onChange( option.value ) }
							>
								{ option.label }
							</button>
						) ) }
					</div>
				</div>
			),
		};
	},
	{ virtual: true }
);
jest.mock( '@wordpress/compose', () => ( { useDebounce: ( run ) => run } ), {
	virtual: true,
} );
jest.mock( '@wordpress/a11y', () => ( {
	speak: ( said ) => mockSpoken.push( said ),
} ) );
/** The store the panel reads the site from. */
const mockCore = {
	getPostTypes: () => mockTypes,
	hasFinishedResolution: () => ! mockLoading,
	getEntityRecords: ( _kind, _type, query ) => {
		mockAsked.push( query );
		if ( mockLoading ) {
			return null;
		}
		const include = query.include?.split( ',' ).map( Number );

		return mockSite.filter(
			( { id, status = 'publish' } ) =>
				( query.status ?? 'publish' ).includes( status ) &&
				( ! include || include.includes( id ) ) &&
				! query.exclude?.includes( id )
		);
	},
};
jest.mock( '@wordpress/core-data', () => ( { store: 'core' } ), {
	virtual: true,
} );
jest.mock( '@wordpress/data', () => ( {
	useSelect: ( map ) => map( () => mockCore ),
} ) );

let root;
let container;
let query;

/** The panel over a loop's query that it can change, as the block's attributes would. */
function Loop() {
	const [ state, setState ] = useState( query );
	query = state;

	return (
		<ChosenRecordsPanel
			query={ state }
			setQuery={ ( changes ) => setState( { ...state, ...changes } ) }
		/>
	);
}

const draw = ( ids, more = {} ) => {
	query = { postType: 'post', corexChosen: ids, ...more };
	act( () => root.render( <Loop /> ) );
};
const button = ( name ) =>
	container.querySelector( `button[aria-label="${ name }"]` );
const press = ( name ) => {
	button( name ).focus();
	act( () => button( name ).click() );
};
const rows = () =>
	[ ...container.querySelectorAll( 'ol > li' ) ].map(
		( row ) => row.textContent
	);
const search = () => container.querySelector( '[role="combobox"]' );
const offered = () => [ ...container.querySelectorAll( '[data-offered]' ) ];
const offeredNames = () => offered().map( ( { textContent } ) => textContent );

beforeEach( () => {
	global.IS_REACT_ACT_ENVIRONMENT = true;
	mockSpoken.length = 0;
	mockAsked.length = 0;
	mockOffered.length = 0;
	mockLoading = false;
	mockMarked = undefined;
	container = document.body.appendChild( document.createElement( 'div' ) );
	root = createRoot( container );
} );

afterEach( () => {
	act( () => root.unmount() );
	container.remove();
} );

test( 'FR-002: lists the chosen records in order, by title without markup', () => {
	draw( [ 2, 3, 1 ] );

	expect( rows() ).toEqual( [ 'Two & more', '(no title)', 'One' ] );
} );

test( 'FR-002: moves a record, says its new place, and keeps the keyboard on its button', () => {
	draw( [ 1, 2, 3 ] );
	press( 'Move “One” down' );

	expect( query.corexChosen ).toEqual( [ 2, 1, 3 ] );
	expect( mockSpoken ).toEqual( [ '“One” is now number 2 of 3.' ] );
	expect( document.activeElement ).toBe( button( 'Move “One” down' ) );

	press( 'Move “One” down' );
	expect( document.activeElement ).toBe( button( 'Move “One” down' ) );
	expect( button( 'Move “One” down' ).getAttribute( 'aria-disabled' ) ).toBe(
		'true'
	);
} );

test( 'FR-002: removes a record and moves the keyboard to the next one, then the last, then the search', () => {
	draw( [ 1, 2, 6 ] );

	press( 'Remove “Two & more”' );
	expect( query.corexChosen ).toEqual( [ 1, 6 ] );
	expect( mockSpoken ).toEqual( [ '“Two & more” removed.' ] );
	expect( document.activeElement ).toBe( button( 'Remove “Same”' ) );

	press( 'Remove “Same”' );
	expect( document.activeElement ).toBe( button( 'Remove “One”' ) );

	press( 'Remove “One”' );
	expect( query.corexChosen ).toEqual( [] );
	expect( document.activeElement ).toBe( search() );
} );

test( 'FR-002: offers what is not chosen yet and can be shown, telling apart two of one title', () => {
	draw( [ 1 ] );

	expect( offeredNames() ).toEqual( [
		'Two & more',
		'(no title)',
		'Same #6',
		'Same #7',
	] );
} );

test( 'FR-002: adds the record picked at the end, and says so', () => {
	draw( [ 1 ] );
	act( () => offered()[ 0 ].click() );

	expect( query.corexChosen ).toEqual( [ 1, 2 ] );
	expect( mockSpoken ).toEqual( [ '“Two & more” added. 2 records chosen.' ] );
} );

test( 'FR-002: counts one record as one', () => {
	draw( [] );
	act( () => offered()[ 0 ].click() );

	expect( mockSpoken ).toEqual( [ '“One” added. 1 record chosen.' ] );
} );

test( 'FR-002: the keyboard goes to the record that filled the list, whose search is gone', () => {
	draw( Array.from( { length: 99 }, ( _, at ) => at + 100 ) );
	act( () => offered()[ 0 ].click() );

	expect( search() ).toBeNull();
	expect( document.activeElement ).toBe( button( 'Remove “One”' ) );
} );

test( 'FR-003: lists what the page lists of a choice written by hand: each record once, the first hundred', () => {
	draw( [ 1, 1, ...Array.from( { length: 101 }, ( _, at ) => at + 1 ) ] );

	expect( rows() ).toHaveLength( 100 );
} );

test( 'FR-002: searches the titles of published records of the post type', () => {
	draw( [ 1 ] );
	act( () => {
		search().value = 'tw';
		search().dispatchEvent( new Event( 'input', { bubbles: true } ) );
	} );

	expect( mockAsked.at( -1 ) ).toMatchObject( {
		context: 'view',
		search: 'tw',
		search_columns: [ 'post_title' ],
		exclude: [ 1 ],
	} );
	expect( mockAsked.at( -1 ) ).not.toHaveProperty( 'status' );
} );

test( 'FR-002: keeps the options it handed over while they say the same, or WordPress marks the first again', () => {
	draw( [ 1 ] );
	act( () => root.render( <Loop again /> ) );

	expect( mockOffered.length ).toBeGreaterThan( 1 );
	expect( mockOffered.at( -1 ) ).toBe( mockOffered[ 0 ] );
} );

const enter = () =>
	act( () =>
		search().dispatchEvent(
			new window.KeyboardEvent( 'keydown', {
				key: 'Enter',
				bubbles: true,
				cancelable: true,
			} )
		)
	);

test( 'FR-002: Enter while the list shows no marked record adds nothing and says nothing', () => {
	draw( [ 1 ] );
	enter();

	expect( query.corexChosen ).toEqual( [ 1 ] );
	expect( mockSpoken ).toEqual( [] );
} );

test( 'FR-002: Enter on the marked record adds it, and what was added is the last thing said', () => {
	mockMarked = 'offered-0';
	draw( [ 1 ] );
	enter();

	expect( query.corexChosen ).toEqual( [ 1, 2 ] );
	expect( mockSpoken.at( -1 ) ).toBe(
		'“Two & more” added. 2 records chosen.'
	);
} );

test( 'FR-002: the search does not open by itself when the keyboard comes back to it', () => {
	draw( [ 1 ] );
	press( 'Remove “One”' );

	expect( document.activeElement ).toBe( search() );
	expect( search().getAttribute( 'aria-expanded' ) ).toBe( 'false' );
} );

test( 'FR-002: a record just added keeps its name while the site answers', () => {
	draw( [ 1 ] );
	act( () => {
		mockLoading = true;
		offered()[ 0 ].click();
	} );

	expect( rows() ).toEqual( [ 'One', 'Two & more' ] );
} );

test( 'FR-005: names the records the page leaves out, says why, and lets them be removed', () => {
	draw( [ 1, 4, 5, 99 ] );

	expect( rows() ).toEqual( [
		'One',
		'Draft fourNot shown: it is not published.',
		'LockedNot shown: it has a password.',
		'Record 99Not shown: it was deleted, or is of another type.',
	] );

	press( 'Remove “Record 99”' );
	expect( query.corexChosen ).toEqual( [ 1, 4, 5 ] );
} );

test( 'FR-005: says "not published" of a pending, private, scheduled and trashed record', () => {
	draw( [ 8, 9, 10, 11 ] );

	expect( rows() ).toEqual(
		[ 'Eight', 'Nine', 'Ten', 'Eleven' ].map(
			( name ) => `${ name }Not shown: it is not published.`
		)
	);
} );

test( 'FR-005: calls no record missing while the site is still answering', () => {
	mockLoading = true;
	draw( [ 1 ] );

	expect( rows() ).toEqual( [ 'Record 1Loading its title…' ] );
} );

test( 'FR-003: with nothing chosen, says what the page shows and asks for no record by id', () => {
	draw( [] );

	expect( container.textContent ).toContain( 'Choose the records to show.' );
	expect( mockAsked.filter( ( { include } ) => include ) ).toEqual( [] );
} );

test( 'FR-001: a new post type empties the list; a pattern may lock it', () => {
	draw( [ 1 ] );
	const type = () => container.querySelector( 'select' );
	expect( [ ...type().options ].map( ( { value } ) => value ) ).toEqual( [
		'post',
		'story',
	] );

	act( () => {
		type().value = 'story';
		type().dispatchEvent( new Event( 'change', { bubbles: true } ) );
	} );
	expect( query ).toMatchObject( { postType: 'story', corexChosen: [] } );
	expect( mockSpoken ).toEqual( [ 'The list is empty.' ] );
} );

test( 'FR-001: a pattern may lock the post type', () => {
	draw( [ 1 ], { corexLockPostType: true } );

	expect( container.querySelector( 'select' ).disabled ).toBe( true );
} );

test( 'FR-001: says when the post type is gone from the site', () => {
	draw( [ 1 ], { postType: 'gone' } );

	expect( container.querySelector( 'select' ).value ).toBe( 'gone' );
	expect( container.textContent ).toContain( 'not on the site any more' );
} );

test( 'FR-003: a full list says so in place of the search', () => {
	draw( Array.from( { length: 100 }, ( _, at ) => at + 1 ) );

	expect( search() ).toBeNull();
	expect( container.textContent ).toContain( 'The list holds 100 records' );
} );
