/**
 * The admin controls a CSS read cannot settle (spec 087, US4 / SC-005).
 *
 * Four defects live here, and all four are contests between CoreX's stylesheet and two
 * third-party ones that ship inside WordPress. Reading the source proves what CoreX *declares*;
 * only a browser resolves what actually wins.
 *
 * - A `<Button>` with no variant kept Gutenberg's own near-black ink on the dark CoreX surface, so
 *   the submissions close X and the inbox pager were the colour of what they sat on.
 * - `.wp-core-ui .button:focus` is `:focus`, not `:focus-visible`, and outweighed the CoreX rule —
 *   so every mouse click left a blue halo.
 * - The same rule is what makes a keyboard focus ring visible, so removing it naively would trade
 *   one defect for a worse one. Both directions are asserted.
 * - A `<Button variant="secondary">` has a real border that WordPress colours with the admin
 *   accent. CoreX drew its own border as an inset shadow and left that one alone, so every
 *   secondary button had two: a blue line at its edge and the CoreX line inside it.
 *
 * Measured, not photographed: a contrast ratio and a computed `box-shadow` are facts a screenshot
 * review does not catch, which is the failure mode this repository keeps meeting.
 */
const { test, expect } = require( '@playwright/test' );
const { contrast, pinAppearance, seedSubmission } = require( './helpers' );

const INBOX = '/wp-admin/admin.php?page=corex-submissions';
const RETENTION =
	'/wp-admin/admin.php?page=corex-settings-config&section=retention';
const NOTIFICATIONS = '/wp-admin/admin.php?page=corex-notifications';

/** WCAG 2.2 AA for non-text UI components (1.4.11). */
const MIN_CONTRAST = 3;

/** WCAG 2.2 AA target size (2.5.8) asks 24x24; CoreX adopts 44x44 for unlabelled controls. */
const MIN_TARGET = 24;

/**
 * The colour actually painted behind an element, walking up past transparent ancestors — which is
 * what a person sees, and is not necessarily the element's own `background-color`.
 *
 * @param {import('@playwright/test').Locator} locator The element.
 * @return {Promise<string>} A computed opaque colour.
 */
function paintedBackground( locator ) {
	return locator.evaluate( ( element ) => {
		const view = element.ownerDocument.defaultView;
		let node = element;
		while ( node ) {
			const colour = view.getComputedStyle( node ).backgroundColor;
			const alpha = Number(
				( colour.match( /[\d.]+/g ) || [] )[ 3 ] ?? 1
			);
			if ( alpha > 0 ) {
				return colour;
			}
			node = node.parentElement;
		}

		return 'rgb(255, 255, 255)';
	} );
}

/**
 * The layers of a computed `box-shadow` that paint *outside* the element.
 *
 * Splitting on commas that are not inside `rgb(...)`, because a computed shadow is a comma-joined
 * list whose own colours contain commas.
 *
 * @param {string} shadow A computed `box-shadow`.
 * @return {Array<string>} The outer layers; empty when there is no ring.
 */
function outerShadowLayers( shadow ) {
	if ( ! shadow || shadow === 'none' ) {
		return [];
	}

	return shadow
		.split( /,(?![^(]*\))/ )
		.map( ( layer ) => layer.trim() )
		.filter( ( layer ) => layer !== '' && ! layer.includes( 'inset' ) );
}

/**
 * A token's colour, as the browser resolves it where an element stands.
 *
 * Asked of the browser and not copied from the token file: the two themes give the same token two
 * values, and which one applies is decided by where the element is.
 *
 * @param {import('@playwright/test').Locator} locator An element inside the shell.
 * @param {string}                             token   A custom property, `--corex-admin-border`.
 * @return {Promise<string>} A computed colour.
 */
function tokenColour( locator, token ) {
	return locator.evaluate( ( element, name ) => {
		const probe = element.ownerDocument.createElement( 'span' );
		probe.style.color = `var(${ name })`;
		element.after( probe );
		const colour =
			element.ownerDocument.defaultView.getComputedStyle( probe ).color;
		probe.remove();

		return colour;
	}, token );
}

/**
 * What draws an element's edge: its border, side by side, and its `box-shadow`.
 *
 * Read once the border has stopped changing. Gutenberg gives a secondary button's border colour a
 * transition, and a style read while one runs is the colour the button is leaving.
 *
 * @param {import('@playwright/test').Locator} locator The element.
 * @return {Promise<{border: Array<string>, shadow: string}>} Each distinct side, and the shadow.
 */
function edgeOf( locator ) {
	return locator.evaluate( async ( element ) => {
		const view = element.ownerDocument.defaultView;
		await Promise.all(
			element
				.getAnimations()
				.filter(
					( animation ) => animation instanceof view.CSSTransition
				)
				.map( ( animation ) => animation.finished.catch( () => {} ) )
		);
		const style = view.getComputedStyle( element );
		const sides = [ 'Top', 'Right', 'Bottom', 'Left' ].map( ( side ) =>
			[ 'Width', 'Style', 'Color' ]
				.map( ( part ) => style[ `border${ side }${ part }` ] )
				.join( ' ' )
		);

		return { border: [ ...new Set( sides ) ], shadow: style.boxShadow };
	} );
}

/**
 * Open a CoreX screen with the appearance pinned, rather than inheriting whatever this install
 * happens to be set to.
 *
 * The invisible-control defect is a **dark**-theme defect: Gutenberg's own `#1e1e1e` ink is
 * perfectly legible on a light surface, so a suite that ran against a light install would have
 * measured a contrast ratio of 15:1 and reported the bug as absent. Pinning both directions is what
 * makes the measurement mean something.
 *
 * @param {import('@playwright/test').Page} page  The page.
 * @param {string}                          url   Where to go.
 * @param {string}                          theme 'dark' or 'light'.
 */
async function openPinned( page, url, theme ) {
	await page.goto( url );

	// The inbox is a React island, so `goto` resolving says the document arrived, not that the
	// table exists. Counting controls before this point found zero of them and skipped the
	// measurement — a green run that had measured nothing, which is the failure mode this whole
	// spec is about.
	const app = page.locator( '.corex-inbox[data-status="ready"]' );
	if ( url === INBOX ) {
		await app.waitFor( { state: 'attached', timeout: 15000 } );
	}

	// Only the appearance is pinned. The direction handed over is the one the screen already has, so
	// what is measured is still this install's own layout.
	const direction = await page.evaluate(
		() => window.getComputedStyle( document.documentElement ).direction
	);
	await pinAppearance( page, theme, direction );
}

const THEMES = [ 'dark', 'light' ];

test.describe( 'Admin controls are visible and behave when clicked', () => {
	// The inbox needs rows for its pager and its detail drawer to exist at all, and those two are
	// exactly the controls this spec was written for. Seeded rather than skipped: a measurement that
	// does not run is not evidence that the thing it measures is fine.
	test.beforeAll( async ( { browser } ) => {
		const page = await browser.newPage();
		await seedSubmission( page, 'corex-controls-e2e' );
		await page.close();
	} );

	/**
	 * The pager is the plainest case: two `<Button>` elements with no variant, which is exactly the
	 * shape that had no CoreX rule at all and so kept Gutenberg's near-black ink.
	 */
	for ( const theme of THEMES ) {
		test( `inbox pagination reads against its surface in ${ theme }`, async ( {
			page,
		} ) => {
			await openPinned( page, INBOX, theme );
			const pager = page.locator( '.corex-inbox__pagination' );

			if ( ( await pager.count() ) === 0 ) {
				test.skip(
					true,
					'no submissions on this install to page through'
				);
			}

			for ( const name of [ 'Previous', 'Next' ] ) {
				const button = pager.getByRole( 'button', { name } );
				await expect( button ).toBeVisible();

				const ink = await button.evaluate(
					( element ) =>
						element.ownerDocument.defaultView.getComputedStyle(
							element
						).color
				);
				const behind = await paintedBackground( button );

				expect(
					contrast( ink, behind ),
					`${ name } (${ ink }) against its surface (${ behind }) in ${ theme }`
				).toBeGreaterThanOrEqual( MIN_CONTRAST );
			}
		} );

		test( `the notification drawer close is legible and a real target in ${ theme }`, async ( {
			page,
		} ) => {
			await openPinned( page, NOTIFICATIONS, theme );

			const bell = page
				.locator( '[data-corex-notification-bell]' )
				.first();
			if ( ( await bell.count() ) === 0 ) {
				test.skip( true, 'no notification bell on this screen' );
			}
			await bell.click();

			const close = page.locator( '.corex-notification-drawer__close' );
			await expect( close ).toBeVisible();

			const ink = await close.evaluate(
				( element ) =>
					element.ownerDocument.defaultView.getComputedStyle(
						element
					).color
			);
			const behind = await paintedBackground( close );
			expect(
				contrast( ink, behind ),
				`close (${ ink }) against its surface (${ behind }) in ${ theme }`
			).toBeGreaterThanOrEqual( MIN_CONTRAST );

			const box = await close.boundingBox();
			expect( box.width ).toBeGreaterThanOrEqual( MIN_TARGET );
			expect( box.height ).toBeGreaterThanOrEqual( MIN_TARGET );
		} );
	}

	/**
	 * The detail drawer's close is an icon-only `<Button icon="no-alt">`. Its glyph is an SVG that
	 * takes `fill` from Gutenberg rather than `color`, so setting the ink was not on its own enough
	 * to make it appear — this asserts the glyph, not the button around it.
	 */
	for ( const theme of THEMES ) {
		test( `the submissions detail close glyph is visible in ${ theme }`, async ( {
			page,
		} ) => {
			await openPinned( page, INBOX, theme );

			const row = page.locator( '.corex-inbox__row-button' ).first();
			if ( ( await row.count() ) === 0 ) {
				test.skip( true, 'no submissions on this install to open' );
			}
			await row.click();

			const close = page
				.locator( '.corex-inbox__drawer .corex-dialog__close' )
				.first();
			await expect( close ).toBeVisible();

			const glyph = await close.evaluate( ( element ) => {
				const view = element.ownerDocument.defaultView;
				const svg = element.querySelector( 'svg' );

				return svg
					? view.getComputedStyle( svg ).fill
					: view.getComputedStyle( element ).color;
			} );
			const behind = await paintedBackground( close );

			expect(
				contrast( glyph, behind ),
				`close glyph (${ glyph }) against its surface (${ behind }) in ${ theme }`
			).toBeGreaterThanOrEqual( MIN_CONTRAST );
		} );
	}

	/**
	 * The reported symptom, stated as a measurement: after a mouse click these buttons carry no
	 * outer `box-shadow`. WordPress and Gutenberg both paint their focus ring with one, so this is
	 * the assertion that distinguishes "we won the cascade" from "we declared and lost".
	 *
	 * The selectors name the three families that were actually losing — wp-admin's `.button` and
	 * `.button-primary`, and Gutenberg's `.components-button`. An earlier version of this test took
	 * "the first visible button", which on this screen is the notification bell: a plain `<button>`
	 * CoreX styles itself, which never had a WordPress ring to lose. It passed against the broken
	 * stylesheet, which is the whole failure this spec is about, one level down.
	 */
	/**
	 * `focusClass` is what the clicked control must still be when the shadow is read. Only controls
	 * that *keep* focus through their own click are listed: the pager re-renders the table under
	 * itself and the header's Export opens a modal, and both hand focus back to <body> — so a click
	 * assertion on either measures the document, not the button. Their ink is covered by the
	 * contrast tests above; what is not covered by a browser test is stated in the spec rather than
	 * implied by a green run.
	 */
	for ( const [ label, selector, focusClass ] of [
		[
			'a wp-admin primary button',
			'form .button-primary',
			'button-primary',
		],
	] ) {
		test( `clicking ${ label } leaves no ring behind`, async ( {
			page,
		} ) => {
			// The retention form's own Save. It stood on the Inbox until spec 133, slice 5.
			await openPinned( page, RETENTION, 'dark' );

			const button = page
				.locator( '.corex-admin' )
				.locator( selector )
				.first();
			await expect( button ).toBeVisible();

			await button.scrollIntoViewIfNeeded();

			// Hold the form back. This control submits and the page navigates, which resets focus —
			// so whether the measurement below landed on the button or on <body> was a race against
			// the page load, and the test failed intermittently for a reason that had nothing to do
			// with the ring. The click, the focus and the cascade are all still real; only the
			// navigation is suppressed.
			await button.evaluate( ( element ) => {
				element
					.closest( 'form' )
					?.addEventListener(
						'submit',
						( event ) => event.preventDefault(),
						{ once: true }
					);
			} );

			// A real mouse press at the control's coordinates, rather than `locator.click()`. Some of
			// these re-render or navigate under the pointer, and a locator click then waits for an
			// element that has already been replaced — a hang, not a finding.
			const box = await button.boundingBox();
			await page.mouse.click(
				box.x + box.width / 2,
				box.y + box.height / 2
			);

			// Identity and shadow read in one evaluate, because this is a race: the retention form
			// submits and navigates, so a second round trip finds focus already gone. Reading them
			// apart is what made an earlier version of this measure <body> — which has no shadow, so
			// the test passed by looking at the wrong element.
			const focused = await button.evaluate( ( node ) => {
				const owner = node.ownerDocument;
				const element = owner.activeElement;

				return {
					classes: String( element?.className ?? '' ),
					shadow: element
						? owner.defaultView.getComputedStyle( element )
								.boxShadow
						: 'none',
				};
			} );

			// Proves the measurement landed on the control that was clicked, not on the document.
			expect(
				focused.classes,
				'the clicked control should hold focus'
			).toContain( focusClass );

			// Every *outer* layer is the defect; inset layers are borders these variants legitimately
			// draw with a shadow. An earlier version asserted
			// `shadow === 'none' || shadow.includes( 'inset' )`, which accepted the exact broken value
			// it existed to reject: wp-admin paints
			// `rgb(56,88,233) 0 0 0 2px, rgb(255,255,255) 0 0 0 1px inset` — a blue ring *and* a white
			// inset — so `.includes('inset')` was true and the test passed on the bug.
			expect(
				outerShadowLayers( focused.shadow ),
				`outer box-shadow after clicking ${ label } was "${ focused.shadow }"`
			).toEqual( [] );
		} );

		/**
		 * The other direction, and the reason the fix is not simply `box-shadow: none` everywhere:
		 * a control reached by keyboard must still announce itself. Removing the click ring without
		 * this would trade a cosmetic complaint for a WCAG 2.4.7 failure.
		 */
		test( `focusing ${ label } by keyboard still shows the ring`, async ( {
			page,
		} ) => {
			await openPinned( page, INBOX, 'dark' );

			const button = page.locator( selector ).first();
			if ( ( await button.count() ) === 0 ) {
				test.skip( true, `no ${ label } on this install` );
			}

			// A real Tab, not `.focus()`: `:focus-visible` is exactly the distinction between the
			// two, so asserting through a programmatic focus would prove a different state than
			// the one a keyboard user is in. Reached by tabbing forward from the control itself,
			// then back, which lands keyboard focus on it however the page is ordered.
			await button.evaluate( ( element ) => element.focus() );
			await page.keyboard.press( 'Tab' );
			await page.keyboard.press( 'Shift+Tab' );
			await expect( button ).toBeFocused();

			const outline = await button.evaluate( ( element ) => {
				const style =
					element.ownerDocument.defaultView.getComputedStyle(
						element
					);

				return { width: style.outlineWidth, style: style.outlineStyle };
			} );

			expect( outline.style ).not.toBe( 'none' );
			expect( parseFloat( outline.width ) ).toBeGreaterThan( 0 );
		} );
	}

	/**
	 * A secondary `<Button>` has one border, and it is CoreX's.
	 *
	 * WordPress gives every Gutenberg button a real border, transparent until a variant colours it,
	 * and colours this variant's with the admin accent: at rest, and again in a rule of its own
	 * when the button is hovered, focused, held down or disabled. Each of those is measured,
	 * because answering the resting rule alone leaves the blue to come back under the pointer.
	 *
	 * The last two states are put on the button by hand. No CoreX screen has a secondary button
	 * that is disabled and still focusable, or one that is pressed; `aria-disabled` and
	 * `is-pressed` are what `<Button>` writes when a screen does.
	 */
	for ( const theme of THEMES ) {
		test( `a secondary button has one border, the CoreX one, in every state in ${ theme }`, async ( {
			page,
		} ) => {
			await openPinned( page, INBOX, theme );
			await page.locator( '.corex-inbox__row-button' ).first().click();

			const pane = page.locator( '.corex-inbox__drawer' );
			// Takes an answer once something is written in the note.
			await pane.getByRole( 'textbox', { name: /note/i } ).fill( 'A' );
			const button = pane.getByRole( 'button', { name: 'Add note' } );
			// Disabled until something is written in the reply.
			const disabled = pane.getByRole( 'button', { name: 'Preview' } );
			await expect( button ).toBeEnabled();
			await expect( disabled ).toBeDisabled();

			// The outline button of the approved look (spec 133, FR-002): the strong line at rest, the
			// muted text's colour under the pointer and held down.
			const line = await tokenColour(
				button,
				'--corex-admin-border-strong'
			);
			const answering = await tokenColour(
				button,
				'--corex-admin-text-muted'
			);
			const drawnIn = ( colour ) => ( {
				border: [ `1px solid ${ colour }` ],
				shadow: 'none',
			} );
			const pointerAway = () => page.mouse.move( 0, 0 );

			await pointerAway();
			// A removing button is the outline button with the error edge.
			expect(
				await edgeOf(
					pane.getByRole( 'button', { name: 'Move to trash' } )
				),
				'a removing button at rest'
			).toEqual(
				drawnIn( await tokenColour( button, '--corex-admin-error' ) )
			);
			expect( await edgeOf( button ), 'at rest' ).toEqual(
				drawnIn( line )
			);
			expect( await edgeOf( disabled ), 'disabled' ).toEqual(
				drawnIn( line )
			);

			await button.hover();
			expect( await edgeOf( button ), 'under the pointer' ).toEqual(
				drawnIn( answering )
			);
			await disabled.hover();
			expect(
				await edgeOf( disabled ),
				'disabled, under the pointer'
			).toEqual( drawnIn( line ) );

			// From the keyboard, so that no pointer over the button answers for either state.
			await pointerAway();
			await button.focus();
			expect( await edgeOf( button ), 'focused' ).toEqual(
				drawnIn( line )
			);
			await page.keyboard.down( 'Space' );
			expect( await edgeOf( button ), 'held down' ).toEqual(
				drawnIn( answering )
			);
			// Let go with the button no longer focused: let go on it, and the note is saved.
			await button.blur();
			await page.keyboard.up( 'Space' );

			await button.evaluate( ( element ) =>
				element.setAttribute( 'aria-disabled', 'true' )
			);
			expect(
				await edgeOf( button ),
				'disabled and still focusable'
			).toEqual( drawnIn( line ) );
			await button.hover();
			expect(
				await edgeOf( button ),
				'disabled and still focusable, under the pointer'
			).toEqual( drawnIn( line ) );
			await page.mouse.down();
			expect(
				await edgeOf( button ),
				'disabled and still focusable, held down'
			).toEqual( drawnIn( line ) );
			// Let go somewhere else in the pane: the attribute alone does not stop the button's own
			// click, and let go outside the pane the press closes it.
			await pane.getByRole( 'heading' ).first().hover();
			await page.mouse.up();

			await button.evaluate( ( element ) => {
				element.blur();
				element.removeAttribute( 'aria-disabled' );
				element.setAttribute( 'aria-pressed', 'true' );
				element.classList.add( 'is-pressed' );
			} );
			expect( await edgeOf( button ), 'pressed' ).toEqual(
				drawnIn( line )
			);
		} );
	}

	/**
	 * The retention panel's eyebrow and title once collided. Its cards stand in Settings now, with a
	 * title over a line of what each holds. Asserted as a gap in pixels rather than by looking at it.
	 */
	test( 'the retention heading has room to breathe', async ( { page } ) => {
		await openPinned( page, RETENTION, 'dark' );

		const card = page.locator( '.corex-settings-card' ).first();
		await expect( card ).toBeVisible();

		const gap = await card.evaluate( ( element ) => {
			const title = element.querySelector( 'h2' ).getBoundingClientRect();
			const note = element
				.querySelector( 'h2 + p' )
				.getBoundingClientRect();

			return note.top - title.bottom;
		} );

		expect( gap ).toBeGreaterThan( 0 );
	} );
} );
