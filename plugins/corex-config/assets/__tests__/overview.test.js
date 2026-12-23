/**
 * The form filter of the Overview's Submissions card, in place (spec 133, FR-033).
 *
 * `overview.js` is a build-free IIFE, so it is loaded by evaluating the file against a real DOM, as
 * `visitor-messages.test.js` does. The markup is the shape `SubmissionsCard` renders.
 */
const fs = require( 'fs' );
const path = require( 'path' );

const SCRIPT = path.join( __dirname, '..', 'overview.js' );
const FAILED = 'The numbers could not be loaded. These are still for: %s.';

/**
 * The page for one form, as the server draws it.
 *
 * @param {string} form  The chosen form, '' for all of them.
 * @param {number} total Its submissions.
 */
function page( form, total ) {
	const option = ( value, text ) =>
		`<option value="${ value }"${
			value === form ? ' selected' : ''
		}>${ text }</option>`;

	return `
		<nav class="corex-overview-period"><a href="/admin.php?period=7&form=${ form }">7 days</a></nav>
		<section data-card="submissions">
			<form method="get" action="/admin.php" data-overview-filter>
				<input type="hidden" name="page" value="corex-settings">
				<input type="hidden" name="period" value="30">
				<select name="form">
					${ option( '', 'All forms' ) }
					${ option( 'contact', 'Contact' ) }
					${ option( 'quote', 'Quote' ) }
				</select>
				<button type="submit" data-overview-show>Show</button>
			</form>
			<p data-overview-problem hidden></p>
			<div data-overview-said="${ total } submissions in the last 30 days">
				<strong>${ total }</strong>
			</div>
		</section>
		<p role="status" data-overview-status></p>`;
}

const card = () => document.querySelector( '[data-card="submissions"]' );
const select = () => card().querySelector( 'select' );
const total = () => card().querySelector( 'strong' ).textContent;
const problem = () => card().querySelector( '[data-overview-problem]' );
const status = () =>
	document.querySelector( '[data-overview-status]' ).textContent;
const settle = () => new Promise( ( done ) => setTimeout( done, 0 ) );

/**
 * Choose a form, as a person would.
 *
 * @param {string} form The form.
 */
function choose( form ) {
	select().focus();
	select().value = form;
	select().dispatchEvent( new window.Event( 'change', { bubbles: true } ) );
}

const answers = ( html, ok = true ) => ( {
	ok,
	text: () => Promise.resolve( html ),
} );

describe( 'the Submissions filter (spec 133, FR-033)', () => {
	beforeEach( () => {
		document.body.innerHTML = page( '', 223 );
		window.corexOverview = { failed: FAILED };
		window.fetch = jest.fn();
		window.history.replaceState( null, '', '/admin.php' );
		new Function( fs.readFileSync( SCRIPT, 'utf8' ) )();
	} );

	it( 'asks for the same page, and puts only the new card in place', async () => {
		window.fetch.mockResolvedValue( answers( page( 'contact', 41 ) ) );
		choose( 'contact' );

		expect( card().getAttribute( 'aria-busy' ) ).toBe( 'true' );
		await settle();

		expect( window.fetch.mock.calls[ 0 ][ 0 ] ).toBe(
			'/admin.php?page=corex-settings&period=30&form=contact'
		);
		expect( total() ).toBe( '41' );
		expect( card().hasAttribute( 'aria-busy' ) ).toBe( false );
		expect( document.querySelectorAll( 'nav' ) ).toHaveLength( 1 );
	} );

	it( 'takes the Show button away, from the new card too', async () => {
		expect( card().querySelector( 'button' ) ).toBeNull();

		window.fetch.mockResolvedValue( answers( page( 'contact', 41 ) ) );
		choose( 'contact' );
		await settle();

		expect( card().querySelector( 'button' ) ).toBeNull();
	} );

	it( 'keeps the focus, says the total and carries the form in every address', async () => {
		window.fetch.mockResolvedValue( answers( page( 'contact', 41 ) ) );
		choose( 'contact' );
		await settle();

		expect( document.activeElement ).toBe( select() );
		expect( status() ).toBe( '41 submissions in the last 30 days' );
		expect( window.location.search ).toBe(
			'?page=corex-settings&period=30&form=contact'
		);
		expect( document.querySelector( 'nav a' ).getAttribute( 'href' ) ).toBe(
			'/admin.php?period=7&form=contact'
		);
	} );

	it( 'filters again from the new card', async () => {
		window.fetch.mockResolvedValueOnce( answers( page( 'contact', 41 ) ) );
		choose( 'contact' );
		await settle();
		window.fetch.mockResolvedValueOnce( answers( page( 'quote', 7 ) ) );
		choose( 'quote' );
		await settle();

		expect( total() ).toBe( '7' );
	} );

	it.each( [
		[ 'the network is down', () => Promise.reject( new Error( 'down' ) ) ],
		[ 'the server refuses', () => Promise.resolve( answers( '', false ) ) ],
		[
			'the session has ended',
			() => Promise.resolve( answers( '<form id="loginform"></form>' ) ),
		],
	] )( 'says so and names the form still shown when %s', async ( _, how ) => {
		window.fetch.mockImplementation( how );
		choose( 'contact' );
		await settle();

		expect( total() ).toBe( '223' );
		expect( select().value ).toBe( '' );
		expect( problem().hidden ).toBe( false );
		expect( problem().textContent ).toBe(
			'The numbers could not be loaded. These are still for: All forms.'
		);
		expect( status() ).toBe( problem().textContent );
		expect( card().hasAttribute( 'aria-busy' ) ).toBe( false );
		expect( window.location.search ).toBe( '' );
	} );

	it( 'shows the last form chosen when an earlier answer comes late', async () => {
		let late;
		window.fetch
			.mockReturnValueOnce( new Promise( ( done ) => ( late = done ) ) )
			.mockResolvedValueOnce( answers( page( 'quote', 7 ) ) );
		choose( 'contact' );
		choose( 'quote' );
		await settle();
		late( answers( page( 'contact', 41 ) ) );
		await settle();

		expect( total() ).toBe( '7' );
		expect( select().value ).toBe( 'quote' );
	} );
} );
