/**
 * The search in the top bar (spec 133, FR-021).
 */
import { createRoot } from '@wordpress/element';
// eslint-disable-next-line import/no-extraneous-dependencies
import { act } from 'react';
import apiFetch from '@wordpress/api-fetch';
import { dispatch, select } from '@wordpress/data';
import { asCommands, enableSearch, useCorexResults } from '../search.js';

jest.mock(
	'@wordpress/api-fetch',
	() => ( { __esModule: true, default: jest.fn() } ),
	{ virtual: true }
);
jest.mock(
	'@wordpress/data',
	() => ( { dispatch: jest.fn(), select: jest.fn() } ),
	{ virtual: true }
);
jest.mock(
	'@wordpress/url',
	() => ( {
		addQueryArgs: ( path, args ) =>
			`${ path }?${ new URLSearchParams( args ) }`,
	} ),
	{ virtual: true }
);

const LOGO = {
	id: 'setting-logo',
	label: 'Settings > Brand > Admin logo',
	url: '/logo',
};

test( 'two entries that read the same stay two, and one found by other words stays found', () => {
	const twice = [
		{ id: 'submission-1', label: 'Inbox > Salma, 1 October', url: '/1' },
		{ id: 'submission-2', label: 'Inbox > Salma, 1 October', url: '/2' },
	];

	const texts = asCommands( twice, 'salma@example.com', jest.fn() ).map(
		( command ) => command.searchLabel
	);

	expect( new Set( texts ).size ).toBe( 2 );
	expect( texts[ 0 ] ).toContain( 'salma@example.com' );
} );

test( 'an entry closes the palette, opens its address, and leaves the recent list to WordPress', () => {
	const go = jest.fn();
	const close = jest.fn();
	const set = jest.fn();
	const recent = [ 'corex/setting-logo', 'core/add-new-post' ];
	select.mockReturnValue( { get: () => recent } );
	dispatch.mockReturnValue( { set } );

	asCommands( [ LOGO ], 'logo', go )[ 0 ].callback( { close } );

	expect( close ).toHaveBeenCalled();
	expect( go ).toHaveBeenCalledWith( '/logo' );
	expect( set ).toHaveBeenCalledWith( 'core/commands', 'recentlyUsed', [
		'core/add-new-post',
	] );
} );

test( 'a site without the palette shows no search', () => {
	select.mockReturnValue( undefined );
	document.body.innerHTML = '<button data-corex-search>Search</button>';

	enableSearch();

	expect( document.querySelector( '[data-corex-search]' ).hidden ).toBe(
		true
	);
} );

test( 'the button opens the palette, which has the results of CoreX', () => {
	const palette = { registerCommandLoader: jest.fn(), open: jest.fn() };
	select.mockReturnValue( {} );
	dispatch.mockReturnValue( palette );
	document.body.innerHTML = '<button data-corex-search>Search</button>';

	enableSearch();
	document.querySelector( '[data-corex-search]' ).click();

	expect( palette.registerCommandLoader.mock.calls[ 0 ][ 0 ].hook ).toBe(
		useCorexResults
	);
	expect( palette.open ).toHaveBeenCalledTimes( 1 );
} );

describe( 'what is typed', () => {
	let root;
	let shown;

	function Palette( { search } ) {
		shown = useCorexResults( { search } );
		return null;
	}
	const type = ( search ) =>
		act( async () => root.render( <Palette search={ search } /> ) );
	const wait = ( time ) =>
		act( async () => jest.advanceTimersByTimeAsync( time ) );

	beforeEach( () => {
		global.IS_REACT_ACT_ENVIRONMENT = true;
		jest.useFakeTimers();
		apiFetch.mockReset().mockResolvedValue( [ LOGO ] );
		root = createRoot( document.createElement( 'div' ) );
	} );
	afterEach( () => {
		act( () => root.unmount() );
		jest.useRealTimers();
	} );

	test( 'is asked once, when the person stops typing', async () => {
		await type( 'lo' );
		await wait( 100 );
		await type( 'logo' );
		expect( shown.isLoading ).toBe( true );
		await wait( 300 );

		expect( apiFetch.mock.calls.map( ( [ { path } ] ) => path ) ).toEqual( [
			'/corex/v1/admin-search?query=logo',
		] );
		expect( shown.isLoading ).toBe( false );
		expect( shown.commands.map( ( { label } ) => label ) ).toEqual( [
			LOGO.label,
		] );
	} );

	test( 'is not asked for one character', async () => {
		await type( 'l' );
		await wait( 300 );

		expect( apiFetch ).not.toHaveBeenCalled();
		expect( shown ).toEqual( { commands: [], isLoading: false } );
	} );

	test( 'never shows the answer to older words', async () => {
		let answerOld;
		apiFetch.mockReturnValueOnce(
			new Promise( ( done ) => {
				answerOld = done;
			} )
		);
		await type( 'logo' );
		await wait( 300 );
		apiFetch.mockResolvedValue( [] );
		await type( 'mail' );
		await wait( 300 );
		await act( async () => answerOld( [ LOGO ] ) );

		expect( shown ).toEqual( { commands: [], isLoading: false } );
	} );

	test( 'leaves the palette with its screens when the server does not answer', async () => {
		apiFetch.mockRejectedValue( new Error( 'offline' ) );
		await type( 'logo' );
		await wait( 300 );

		expect( shown ).toEqual( { commands: [], isLoading: false } );
	} );
} );
