/**
 * Corex E2E: the mode panel of Operations & Security, and the Setup Wizard's launch step
 * (spec 124, User Stories 1 to 4; FR-001, FR-002, FR-004, FR-005, FR-006, FR-012).
 *
 * Nothing here changes the site's mode. A change that is applied, and what a visitor meets after
 * it, is coming-soon.spec.js, which runs alone and puts back the mode it found. What is posted here
 * is only what the server must refuse, and each of those tests reads the mode again afterwards.
 */
const { test, expect } = require( '@playwright/test' );
const { collectConsoleErrors, pinAppearance } = require( './helpers' );

const SCREEN =
	'/wp-admin/admin.php?page=corex-operations-security&tab=environment';
const WIZARD = '/wp-admin/admin.php?page=corex-setup&corex_step=launch';

/** The modes that ask for a tick, and those that ask for nothing (FR-004). */
const TICKED = [ 'forms-paused', 'coming-soon', 'maintenance' ];
const UNASKED = [ 'development', 'staging' ];

const card = ( page, mode ) =>
	page.locator(
		`[data-corex-mode-form] input[value="${ mode }"][type=radio]`
	);
const plan = ( page, mode ) =>
	page.locator( `.corex-mode__plan[data-mode="${ mode }"]` );

/**
 * The mode the site is in, and whether that was chosen here or locked.
 *
 * @param {import('@playwright/test').Page} page The Environment tab.
 * @return {Promise<{current: string, settled: boolean}>} Where the site stands.
 */
async function standing( page ) {
	const form = page.locator( '[data-corex-mode-form]' );

	return {
		current: await form.getAttribute( 'data-current-mode' ),
		settled: ( await form.getAttribute( 'data-mode-settled' ) ) === '1',
	};
}

/**
 * The confirmations the form would send as it stands.
 *
 * @param {import('@playwright/test').Page} page The Environment tab.
 * @return {Promise<string[]>} Their names.
 */
function confirmations( page ) {
	return page
		.locator( '.corex-mode__plan input:enabled' )
		.evaluateAll( ( fields ) => fields.map( ( field ) => field.name ) );
}

/**
 * Open the tab, and leave out the test when the site offers no launch to refuse.
 *
 * @param {import('@playwright/test').Page} page A page signed in as an administrator.
 * @return {Promise<{current: string, settled: boolean}>} Where the site stands.
 */
async function openLaunch( page ) {
	await page.goto( `${ SCREEN }&mode=production` );
	const site = await standing( page );
	test.skip(
		site.current === 'production',
		'the site is already live, so there is no launch to confirm'
	);

	return site;
}

test( 'the panel names the mode once in force and says what it does (FR-001, FR-006)', async ( {
	page,
} ) => {
	const errors = collectConsoleErrors( page );
	await page.goto( SCREEN );
	const { current, settled } = await standing( page );

	await expect( card( page, current ) ).toBeChecked();
	await expect( page.locator( '.corex-mode__now' ) ).toHaveCount( 1 );
	await expect( plan( page, current ) ).toBeVisible();
	await expect( page.locator( '.corex-mode__plan:visible' ) ).toHaveCount(
		1
	);
	await expect( plan( page, current ).locator( 'tbody tr' ) ).toHaveCount(
		await plan( page, 'staging' ).locator( 'tbody tr' ).count()
	);

	// The mode in force proposes nothing, and Apply says so; one only inherited can be kept.
	const apply = page.locator( '[data-corex-mode-apply]' );
	if ( settled ) {
		await expect( apply ).toHaveAttribute( 'aria-disabled', 'true' );
		await expect(
			page.locator( '[data-corex-mode-reason]' )
		).toContainText( 'This is the mode the site is in.' );
	} else {
		await expect( apply ).toHaveAttribute( 'aria-disabled', 'false' );
		await expect(
			page.locator( '[data-corex-mode-reason]' )
		).toContainText( 'Applying keeps this mode' );
	}
	expect( errors ).toEqual( [] );
} );

test( 'each mode is described alone and asks only for its own confirmation (FR-002, FR-004)', async ( {
	page,
} ) => {
	await page.goto( SCREEN );
	const { current } = await standing( page );

	for ( const mode of [ ...UNASKED, ...TICKED ] ) {
		if ( mode === current ) {
			continue;
		}
		await card( page, mode ).check();
		await expect( page.locator( '.corex-mode__plan:visible' ) ).toHaveCount(
			1
		);
		await expect(
			plan( page, mode ).locator( 'caption' ),
			mode
		).toContainText( 'what would change' );

		const apply = page.locator( '[data-corex-mode-apply]' );
		if ( UNASKED.includes( mode ) ) {
			expect( await confirmations( page ), mode ).toEqual( [] );
			await expect( apply, mode ).toHaveAttribute(
				'aria-disabled',
				'false'
			);
			continue;
		}

		expect( await confirmations( page ), mode ).toEqual( [
			'corex_confirm[]',
		] );
		await expect( apply, mode ).toHaveAttribute( 'aria-disabled', 'true' );
		await plan( page, mode ).getByRole( 'checkbox' ).check();
		await expect( apply, mode ).toHaveAttribute( 'aria-disabled', 'false' );
	}
} );

test( 'the cards are one radio group for the keyboard (FR-012)', async ( {
	page,
} ) => {
	await page.goto( SCREEN );
	const { current } = await standing( page );

	await card( page, current ).focus();
	await page.keyboard.press( 'ArrowDown' );

	const chosen = await page
		.locator( '[data-corex-mode-form] input[type=radio]:checked' )
		.inputValue();
	expect( chosen ).not.toBe( current );
	await expect( plan( page, chosen ) ).toBeVisible();
	await expect( plan( page, current ) ).toBeHidden();
} );

test( 'going live needs the phrase that fits what blocks it (FR-005)', async ( {
	page,
} ) => {
	await openLaunch( page );

	const launch = plan( page, 'production' );
	const field = launch.getByRole( 'textbox' );
	const phrase = await field.getAttribute( 'data-phrase' );
	const blockers = await launch.locator( '.corex-mode__box li' ).count();
	const apply = page.locator( '[data-corex-mode-apply]' );

	expect( phrase ).toBe( blockers > 0 ? 'GO LIVE ANYWAY' : 'PRODUCTION' );
	await expect( apply ).toHaveAttribute( 'aria-disabled', 'true' );

	await field.fill( phrase === 'PRODUCTION' ? 'production' : 'PRODUCTION' );
	await expect( apply ).toHaveAttribute( 'aria-disabled', 'true' );
	await expect( page.locator( '[data-corex-mode-reason]' ) ).toHaveText(
		`Type ${ phrase } to continue.`
	);

	await field.fill( phrase );
	await expect( apply ).toHaveAttribute( 'aria-disabled', 'false' );
} );

test( 'the server refuses a launch the page would not have sent (FR-005)', async ( {
	page,
} ) => {
	const { current } = await openLaunch( page );
	const form = page.locator( '[data-corex-mode-form]' );

	const response = await page.request.post( '/wp-admin/admin-post.php', {
		form: {
			action: 'corex_ops_mode',
			corex_ops_mode_nonce: await form
				.locator( 'input[name="corex_ops_mode_nonce"]' )
				.inputValue(),
			corex_mode: 'production',
			corex_confirm_phrase: 'nothing like it',
		},
	} );

	// The request drops the fragment, which only a browser follows.
	await page.goto( response.url() );
	const refusal = plan( page, 'production' ).getByRole( 'alert' );
	await expect( refusal ).toContainText(
		'The site did not go live, and the mode has not changed.'
	);
	await expect( refusal ).toBeFocused();
	await expect( refusal ).toBeInViewport();
	expect( ( await standing( page ) ).current ).toBe( current );
} );

test( 'without scripts every mode is explained and a missing tick changes nothing (FR-012)', async ( {
	browser,
	baseURL,
}, testInfo ) => {
	const context = await browser.newContext( {
		baseURL,
		javaScriptEnabled: false,
		storageState: testInfo.project.use.storageState,
	} );
	const page = await context.newPage();
	await page.goto( SCREEN );
	const { current } = await standing( page );
	const wanted = current === 'maintenance' ? 'coming-soon' : 'maintenance';

	await expect( page.locator( '.corex-mode__plan:visible' ) ).toHaveCount(
		await page.locator( '.corex-mode__card input:enabled' ).count()
	);

	await card( page, wanted ).check();
	await page.locator( '[data-corex-mode-apply]' ).click();

	await expect( page ).toHaveURL(
		/corex_status=confirm.*#corex-mode-refusal$/
	);
	await expect( card( page, wanted ) ).toBeChecked();
	await expect( plan( page, wanted ).getByRole( 'alert' ) ).toContainText(
		'Tick the box to continue.'
	);
	await expect( plan( page, wanted ).getByRole( 'alert' ) ).toBeInViewport();
	expect( ( await standing( page ) ).current ).toBe( current );
	await context.close();
} );

test( 'the wizard asks the same question as the panel (FR-005, User Story 2)', async ( {
	page,
} ) => {
	await openLaunch( page );
	const asked = await plan( page, 'production' )
		.getByRole( 'textbox' )
		.getAttribute( 'data-phrase' );
	const named = await plan( page, 'production' )
		.locator( '.corex-mode__box li' )
		.allInnerTexts();

	await page.goto( WIZARD );
	const launch = page.locator( 'form.corex-setup__golive' );
	const button = launch.getByRole( 'button', { name: 'Go live' } );

	await expect( launch.locator( 'label code' ) ).toHaveText( asked );
	expect( await launch.locator( 'li' ).allInnerTexts() ).toEqual( named );
	await expect( button ).toHaveAttribute( 'aria-disabled', 'true' );
	await launch.getByRole( 'textbox' ).fill( asked );
	await expect( button ).toHaveAttribute( 'aria-disabled', 'false' );
} );

for ( const { width, theme, direction, columns } of [
	{ width: 1280, theme: 'light', direction: 'ltr', columns: 3 },
	{ width: 1280, theme: 'dark', direction: 'rtl', columns: 3 },
	{ width: 960, theme: 'light', direction: 'rtl', columns: 2 },
	{ width: 375, theme: 'light', direction: 'rtl', columns: 1 },
	{ width: 375, theme: 'dark', direction: 'ltr', columns: 1 },
] ) {
	test( `the panel holds at ${ width }px, ${ theme }, ${ direction } (FR-012)`, async ( {
		page,
	} ) => {
		await page.setViewportSize( { width, height: 900 } );
		await page.goto( SCREEN );
		await pinAppearance( page, theme, direction );
		await card( page, 'staging' )
			.or( card( page, 'maintenance' ) )
			.last()
			.check();

		const seen = await page.evaluate( () => {
			const box = ( node ) => node.getBoundingClientRect();
			const cards = [
				...document.querySelectorAll( '.corex-mode__card' ),
			];
			const apply = document.querySelector( '[data-corex-mode-apply]' );
			const root = document.documentElement;

			return {
				columns: new Set(
					cards.map( ( node ) => Math.round( box( node ).left ) )
				).size,
				overflow: root.scrollWidth - root.clientWidth,
				applyFills:
					box( apply ).width >= box( apply.parentElement ).width - 1,
				shortest: Math.min(
					...cards.map( ( node ) => box( node ).height )
				),
			};
		} );

		expect( seen.columns ).toBe( columns );
		expect( seen.overflow ).toBeLessThanOrEqual( 0 );
		// The admin's own touch target; the button's own look and height are the shared shell's.
		expect( seen.shortest ).toBeGreaterThanOrEqual( 44 );
		// On a phone it is as wide as the panel (the review of 2026-12-22).
		expect( seen.applyFills ).toBe( width === 375 );
	} );
}
