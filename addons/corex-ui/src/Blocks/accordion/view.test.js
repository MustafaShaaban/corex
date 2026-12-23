/**
 * Jest: an accordion that always keeps one open, as a visitor's browser makes it (spec 136 slice 10a, User Story 4
 * criterion 9; FR-042), over jsdom. The page prints one item open; this script refuses the press that would close it and
 * says so to assistive technology.
 *
 * jsdom does not close the other items of a `name`, so a test that moves the open item moves it by hand, as a browser
 * does. Real presses, keys, links and the accessibility tree are in `tests/e2e/accordion.spec.js`.
 */

/**
 * The markup `AccordionItemMarkup` prints.
 *
 * @param {string}  question The question's markup.
 * @param {boolean} [open]   Whether the page prints it open.
 * @param {string}  [answer] The answer's markup.
 * @return {string} The item.
 */
const item = ( question, open = false, answer = '<p>Answer</p>' ) =>
	`<details class="corex-accordion__item"${ open ? ' open' : '' }>` +
	`<summary class="corex-accordion__summary"><span class="corex-accordion__question">${ question }</span></summary>` +
	`<div class="corex-accordion__content">${ answer }</div></details>`;

const accordion = ( items, keepsOneOpen = true ) =>
	`<div class="corex-accordion"${
		keepsOneOpen ? ' data-corex-accordion-keep-open' : ''
	}>${ items }</div>`;

function load( html ) {
	document.body.innerHTML = html;
	jest.resetModules();
	require( './view.js' );
}

const items = () => [ ...document.querySelectorAll( 'details' ) ];

/**
 * Presses a question, or what is inside it. A key does the same: the browser turns Enter and Space into a click.
 *
 * @param {Element} target What is pressed.
 * @return {boolean} Whether the press was refused.
 */
const isRefused = ( target ) =>
	! target.dispatchEvent(
		new window.MouseEvent( 'click', { bubbles: true, cancelable: true } )
	);

const question = ( details ) => details.querySelector( 'summary' );

const unavailable = () =>
	items().map( ( details ) =>
		question( details ).getAttribute( 'aria-disabled' )
	);

/** Lets the mutation observer say what changed. */
const settled = () => Promise.resolve();

test( 'FR-042: pressing the open question is refused, on its words too, and another question is free to open', () => {
	load( accordion( item( 'One', true ) + item( 'Two' ) ) );
	const [ one, two ] = items();

	expect( isRefused( question( one ) ) ).toBe( true );
	expect( isRefused( one.querySelector( 'span' ) ) ).toBe( true );
	expect( one.open ).toBe( true );
	expect( isRefused( question( two ) ) ).toBe( false );
} );

test( 'FR-042: the open question is unavailable, and that moves when another item opens, by a press, a link or a search', async () => {
	load( accordion( item( 'One', true ) + item( 'Two' ) ) );
	const [ one, two ] = items();
	expect( unavailable() ).toEqual( [ 'true', null ] );

	two.open = true;
	one.open = false;
	await settled();

	expect( unavailable() ).toEqual( [ null, 'true' ] );
	expect( isRefused( question( two ) ) ).toBe( true );
	expect( isRefused( question( one ) ) ).toBe( false );
} );

test( 'FR-042: when a script of the site closes the open item, no question is unavailable and any can be opened', async () => {
	load( accordion( item( 'One', true ) + item( 'Two' ) ) );
	const [ one ] = items();

	one.open = false;
	// At once, before the attribute has moved.
	expect( isRefused( question( one ) ) ).toBe( false );
	one.open = false;
	await settled();

	expect( unavailable() ).toEqual( [ null, null ] );
} );

test( 'FR-042: in a browser that leaves several open, only the last one open is held', async () => {
	load( accordion( item( 'One', true ) + item( 'Two' ) ) );
	const [ one, two ] = items();

	two.open = true;
	await settled();
	expect( unavailable() ).toEqual( [ null, null ] );

	expect( isRefused( question( one ) ) ).toBe( false );
	one.open = false;
	await settled();
	expect( unavailable() ).toEqual( [ null, 'true' ] );
} );

test.each( [
	[ 'a link', '<a href="#plans"><b>the plans</b></a>' ],
	[ 'a button', '<button type="button"><b>More</b></button>' ],
	[ 'a tick box', '<input type="checkbox" class="pressed">' ],
	[ 'a label', '<label><b>Agree</b></label>' ],
	[ 'a list to choose from', '<select class="pressed"></select>' ],
	[ 'a text box', '<textarea class="pressed"></textarea>' ],
] )( 'FR-042: %s in the open question still works', ( _name, control ) => {
	load( accordion( item( `See ${ control }`, true ) ) );

	expect( isRefused( document.querySelector( 'b, .pressed' ) ) ).toBe(
		false
	);
} );

test( 'FR-042: a script that runs before the page is read waits for its accordions', () => {
	const state = jest
		.spyOn( document, 'readyState', 'get' )
		.mockReturnValue( 'loading' );
	load( '' );
	document.body.innerHTML = accordion( item( 'One', true ) );
	expect( unavailable() ).toEqual( [ null ] );

	document.dispatchEvent( new window.Event( 'DOMContentLoaded' ) );

	expect( unavailable() ).toEqual( [ 'true' ] );
	state.mockRestore();
} );

test( 'FR-042: two accordions, and one inside an answer, each keep their own', () => {
	const inner = accordion( item( 'Inner', true ) + item( 'Inner two' ) );
	load(
		accordion( item( 'Outer', true, inner ) + item( 'Outer two' ) ) +
			accordion( item( 'Other', true ) )
	);

	expect( unavailable() ).toEqual( [ 'true', 'true', null, null, 'true' ] );
	expect( items().map( ( each ) => isRefused( question( each ) ) ) ).toEqual(
		[ true, true, false, false, true ]
	);
} );

test( 'FR-042: an accordion without the setting is left as it is, beside one that has it and inside its answer', () => {
	const free = accordion( item( 'Free', true ), false );
	const nativeDetails = '<details open><summary>Native</summary></details>';
	load(
		free +
			accordion(
				item( 'Kept', true, free + nativeDetails ) + item( 'Two' )
			)
	);

	expect( unavailable() ).toEqual( [ null, 'true', null, null, null ] );
	expect( items().map( ( each ) => isRefused( question( each ) ) ) ).toEqual(
		[ false, true, false, false, false ]
	);
} );
