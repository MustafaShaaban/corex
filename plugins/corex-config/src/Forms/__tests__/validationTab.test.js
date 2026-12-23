/**
 * The Validation tab edits a field's rules one a line (spec 138, FR-002, gap G-065 e): a comma
 * belongs to its rule, and opening the tab changes nothing.
 *
 * The draft is held by the editor's own reducer, so "unsaved" here is what the screen says.
 */
import { createRoot, useReducer } from '@wordpress/element';
// eslint-disable-next-line import/no-extraneous-dependencies
import { act } from 'react';

import {
	flowReducer,
	initialFlowState,
	isDirty,
	updateConfiguration,
} from '../flowEditor.js';
import { ValidationTab } from '../tabs/ValidationTab.js';

let state;
let send;
let writes;
let container;
let root;

function Host( { draft } ) {
	const [ current, dispatch ] = useReducer(
		flowReducer,
		flowReducer( initialFlowState, { type: 'selected', payload: draft } )
	);
	state = current;
	send = dispatch;

	return (
		<ValidationTab
			draft={ current.draft }
			rules={ [ 'required', 'required_if', 'email' ] }
			onChange={ ( validation ) => {
				writes.push( validation );
				dispatch( {
					type: 'draft_changed',
					payload: updateConfiguration(
						current.draft,
						'validation',
						validation
					),
				} );
			} }
		/>
	);
}

/**
 * Opens the tab on a form with one field, "Company".
 *
 * @param {string[]} [saved] The rules the field was saved with; none leaves the field unnamed.
 */
function open( saved ) {
	const draft = {
		flow: { id: 7 },
		version: { version_number: 1, checksum: 'abc' },
		configuration: {
			schema: [
				{ uuid: 'u1', key: 'company', label: 'Company', type: 'text' },
			],
			validation: saved ? { company: saved } : {},
		},
	};
	act( () => root.render( <Host draft={ draft } /> ) );
}

const field = () => container.querySelector( '#corex-validation-u1' );
const rules = () => state.draft.configuration.validation.company;

function enter( value ) {
	act( () => {
		const { set } = Object.getOwnPropertyDescriptor(
			Object.getPrototypeOf( field() ),
			'value'
		);
		set.call( field(), value );
		field().dispatchEvent( new Event( 'input', { bubbles: true } ) );
	} );
}

/**
 * Types at the end of the field, a character at a time, each added to what the field shows after
 * the one before it, as a keyboard does.
 *
 * @param {string} text What is typed.
 */
function type( text ) {
	for ( const character of text ) {
		enter( field().value + character );
	}
}

beforeEach( () => {
	global.IS_REACT_ACT_ENVIRONMENT = true;
	writes = [];
	container = document.createElement( 'div' );
	document.body.appendChild( container );
	root = createRoot( container );
} );

afterEach( () => {
	act( () => root.unmount() );
	container.remove();
} );

describe( 'the rules of a field (FR-002)', () => {
	it( 'shows saved rules one a line, a rule with commas whole, and writes nothing on opening', () => {
		open( [ 'required_if:type,company', 'max:80' ] );

		expect( field().tagName ).toBe( 'TEXTAREA' );
		expect( field().value ).toBe( 'required_if:type,company\nmax:80' );
		expect( writes ).toEqual( [] );
		expect( isDirty( state ) ).toBe( false );
	} );

	it( 'keeps a rule with commas whole when another rule is typed after it', () => {
		open( [ 'required_if:type,company' ] );
		type( '\nmax:80' );

		expect( rules() ).toEqual( [ 'required_if:type,company', 'max:80' ] );
	} );

	it( 'takes rules typed from nothing, with the new line and the space a person types', () => {
		open();
		type( 'required_if:type,company\n\npattern:^a b,c$' );

		expect( field().value ).toBe(
			'required_if:type,company\n\npattern:^a b,c$'
		);
		expect( rules() ).toEqual( [
			'required_if:type,company',
			'pattern:^a b,c$',
		] );
	} );

	it( 'counts a new line with nothing on it as no change', () => {
		open( [ 'required' ] );
		type( '\n' );

		expect( field().value ).toBe( 'required\n' );
		expect( writes ).toEqual( [] );
		expect( isDirty( state ) ).toBe( false );
	} );

	it( 'reads pasted Windows lines, blank lines and spaces round a rule', () => {
		open();
		enter( '  required \r\n\r\n\tmime:image/png,image/jpeg\r\n' );

		expect( rules() ).toEqual( [
			'required',
			'mime:image/png,image/jpeg',
		] );
	} );

	it( 'shows what the server kept when a save answers with other rules', () => {
		open( [ 'required' ] );
		type( '\nmax:  80' );
		act( () =>
			send( {
				type: 'selected',
				payload: updateConfiguration( state.draft, 'validation', {
					company: [ 'required', 'max: 80' ],
				} ),
			} )
		);

		expect( field().value ).toBe( 'required\nmax: 80' );
		expect( isDirty( state ) ).toBe( false );
	} );

	it( 'says how to write rules, tied to the field, and names the known ones', () => {
		open();
		const help = document.getElementById(
			field().getAttribute( 'aria-describedby' )
		);

		expect( help.textContent ).toContain( 'one rule per line' );
		expect(
			[ ...container.querySelectorAll( 'code' ) ].map(
				( name ) => name.textContent
			)
		).toEqual( [ 'required', 'required_if', 'email' ] );
	} );
} );
