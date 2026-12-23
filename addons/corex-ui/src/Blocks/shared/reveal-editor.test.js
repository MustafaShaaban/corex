/**
 * Jest: the "Reveal" setting in the editor (spec 149 slice 6; FR-050 to FR-052a, FR-054). WordPress's components are plain
 * elements here, because Jest cannot load the real ones; `tests/e2e/reveal.spec.js` works them on the canvas.
 */
// React comes from the root's devDependencies.
// eslint-disable-next-line import/no-extraneous-dependencies
import { act } from 'react';
// eslint-disable-next-line import/no-extraneous-dependencies
import { createRoot } from 'react-dom/client';

const mockFilters = {};
let mockParents;
let mockCount;
let mockMode;

jest.mock(
	'@wordpress/block-editor',
	() => ( {
		InspectorControls: ( { children } ) => <aside>{ children }</aside>,
		store: {},
		useBlockEditingMode: () => mockMode,
	} ),
	{ virtual: true }
);
jest.mock(
	'@wordpress/components',
	() => ( {
		PanelBody: ( { title, initialOpen, children } ) => (
			<section aria-label={ title } data-open={ String( initialOpen ) }>
				{ children }
			</section>
		),
		SelectControl: ( { value, options, onChange } ) => (
			<select
				value={ value }
				onChange={ ( event ) => onChange( event.target.value ) }
			>
				{ options.map( ( option ) => (
					<option key={ option.value } value={ option.value }>
						{ option.label }
					</option>
				) ) }
			</select>
		),
		ToggleControl: ( { label, help, checked, onChange } ) => (
			<input
				type="checkbox"
				aria-label={ label }
				title={ help }
				checked={ checked }
				onChange={ ( event ) => onChange( event.target.checked ) }
			/>
		),
	} ),
	{ virtual: true }
);
jest.mock(
	'@wordpress/data',
	() => ( {
		useSelect: ( ask ) =>
			ask( () => ( {
				getBlockCount: () => mockCount,
				getBlockParentsByBlockName: ( _id, names ) =>
					mockParents.filter( ( name ) => names.includes( name ) ),
			} ) ),
	} ),
	{ virtual: true }
);
jest.mock(
	'@wordpress/hooks',
	() => ( {
		addFilter: ( hook, _name, filter ) => ( mockFilters[ hook ] = filter ),
	} ),
	{ virtual: true }
);
jest.mock( '@wordpress/i18n', () => ( { __: ( text ) => text } ), {
	virtual: true,
} );

const setAttributes = jest.fn();
let root;
let page;

const BlockEdit = () => <p>The block</p>;

function draw( corexReveal, more = {} ) {
	const Edit = mockFilters[ 'editor.BlockEdit' ]( BlockEdit );
	act( () =>
		root.render(
			<Edit
				name="core/group"
				clientId="1"
				isSelected
				attributes={ { corexReveal } }
				setAttributes={ setAttributes }
				{ ...more }
			/>
		)
	);
}
const labels = () =>
	[ ...page.querySelectorAll( 'input' ) ].map(
		( { ariaLabel, attributes } ) =>
			ariaLabel ?? attributes[ 'aria-label' ].value
	);
const press = ( label ) =>
	act( () => page.querySelector( `[aria-label="${ label }"]` ).click() );

beforeAll( () => {
	window.IS_REACT_ACT_ENVIRONMENT = true;
	window.corexRevealBlocks = {
		all: [
			'core/group',
			'core/cover',
			'core/image',
			'corex/modal',
			'acme/card',
		],
		closed: [ 'corex/carousel', 'corex/modal' ],
		withoutTurns: [ 'corex/carousel', 'corex/modal' ],
		pictures: [ 'core/image' ],
		withPicture: [ 'core/cover' ],
	};
	require( './reveal-editor.js' );
} );

beforeEach( () => {
	mockParents = [];
	mockCount = 2;
	mockMode = 'default';
	setAttributes.mockClear();
	page = document.createElement( 'div' );
	root = createRoot( page );
} );

afterEach( () => act( () => root.unmount() ) );

describe( 'FR-050, FR-051: the attribute', () => {
	const add = ( ...given ) =>
		mockFilters[ 'blocks.registerBlockType' ]( ...given );

	test( "is added beside a listed block's own, a site's block too, with no default", () => {
		const settings = { title: 'Card', attributes: { tag: {} } };

		expect( add( settings, 'acme/card' ) ).toEqual( {
			title: 'Card',
			attributes: { tag: {}, corexReveal: { type: 'object' } },
		} );
		expect( settings.attributes ).toEqual( { tag: {} } );
	} );

	test( 'is not on a block that is not listed', () => {
		const settings = { attributes: {} };

		expect( add( settings, 'core/paragraph' ) ).toBe( settings );
	} );
} );

describe( 'FR-050, FR-052a: the panel', () => {
	test( 'is one, closed, with one control and none chosen', () => {
		draw();

		expect( page.querySelectorAll( 'section' ) ).toHaveLength( 1 );
		expect( page.querySelector( 'section' ).dataset.open ).toBe( 'false' );
		expect( page.querySelector( 'select' ).value ).toBe( '' );
		expect(
			[ ...page.querySelectorAll( 'option' ) ].map(
				( { textContent } ) => textContent
			)
		).toEqual( [ 'None', 'Fade', 'Fade and rise' ] );
		expect( labels() ).toEqual( [] );
	} );

	test.each( [
		[ 'core/group', false ],
		[ 'core/cover', true ],
	] )(
		'the line on a picture that stays still: %s, %s',
		( name, isThere ) => {
			draw( { effect: 'rise' }, { name } );
			const help = page
				.querySelector( '[aria-label="Also when the page opens"]' )
				.getAttribute( 'title' );

			expect( help ).toContain( 'A block already on screen' );
			expect( help.includes( 'picture' ) ).toBe( isThere );
		}
	);

	test( 'with a movement it offers the other two, both off', () => {
		draw( { effect: 'rise' } );

		expect( labels() ).toEqual( [
			'Inner blocks one after another',
			'Also when the page opens',
		] );
		expect( page.querySelectorAll( ':checked:not(option)' ) ).toHaveLength(
			0
		);
	} );

	test( 'keeps what is on and nothing else', () => {
		draw( { effect: 'fade', open: true } );
		press( 'Inner blocks one after another' );
		expect( setAttributes ).toHaveBeenLastCalledWith( {
			corexReveal: { effect: 'fade', inner: true, open: true },
		} );

		press( 'Also when the page opens' );
		expect( setAttributes ).toHaveBeenLastCalledWith( {
			corexReveal: { effect: 'fade' },
		} );
	} );

	test( 'with none chosen the block has no setting at all', () => {
		draw( { effect: 'fade', inner: true, open: true } );
		const select = page.querySelector( 'select' );
		act( () => {
			select.value = '';
			select.dispatchEvent(
				new window.Event( 'change', { bubbles: true } )
			);
		} );

		expect( setAttributes ).toHaveBeenLastCalledWith( {
			corexReveal: undefined,
		} );
	} );

	test( 'a block with none inside has nothing to come one after another', () => {
		mockCount = 0;
		draw( { effect: 'fade' } );

		expect( labels() ).toEqual( [ 'Also when the page opens' ] );
	} );

	test( 'a picture does not move as the page opens, and what a modal holds has no turns', () => {
		mockCount = 0;
		draw( { effect: 'fade' }, { name: 'core/image' } );
		expect( labels() ).toEqual( [] );

		mockCount = 2;
		draw( { effect: 'fade' }, { name: 'corex/modal' } );
		expect( labels() ).toEqual( [ 'Also when the page opens' ] );
	} );

	test.each( [
		[
			'inside a carousel (FR-054)',
			() => ( mockParents = [ 'core/group', 'corex/carousel' ] ),
			{},
		],
		[
			'where only the content is edited',
			() => ( mockMode = 'contentOnly' ),
			{},
		],
		[ 'on a block that is not selected', () => {}, { isSelected: false } ],
		[ 'on one that is not listed', () => {}, { name: 'core/paragraph' } ],
	] )(
		'is not there %s; the block is drawn as it was',
		( _where, set, more ) => {
			set();
			draw( { effect: 'fade' }, more );

			expect( page.innerHTML ).toBe( '<p>The block</p>' );
		}
	);
} );
