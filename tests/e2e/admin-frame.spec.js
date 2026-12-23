/**
 * The frame around every CoreX admin screen (spec 133 slice 2, FR-010 to FR-016): the grouped rail,
 * WordPress's menu, the mode badge, "Skip to content", and the list on a phone.
 */

const { test, expect } = require( '@playwright/test' );
const { collectConsoleErrors, wpEval } = require( './helpers' );

const OVERVIEW = '/wp-admin/admin.php?page=corex-settings';
const PHONE = { width: 375, height: 812 };

/** @param {string|null} mode The site's mode, or null to remove the stored one. */
function setMode( mode ) {
	return wpEval(
		mode === null
			? "delete_option('corex_operations_mode'); echo 'set';"
			: `update_option('corex_operations_mode', '${ mode }'); echo 'set';`
	);
}

test( 'FR-010: the rail opens with Overview and then its groups', async ( {
	page,
} ) => {
	const errors = collectConsoleErrors( page );
	await page.goto( OVERVIEW );
	const rail = page.getByRole( 'navigation', { name: 'CoreX', exact: true } );
	await expect( rail.getByRole( 'link' ).first() ).toHaveText( 'Overview' );
	for ( const [ group, first ] of [
		[ 'Work', 'Inbox' ],
		[ 'Insights', 'Performance' ],
		[ 'Site', 'Security & mode' ],
		[ 'Account', 'Add-ons' ],
	] ) {
		await expect(
			rail
				.getByRole( 'group', { name: group, exact: true } )
				.getByRole( 'link' )
				.first()
		).toContainText( first );
	}
	expect( errors ).toEqual( [] );
} );

test( "FR-012: WordPress's menu shows CoreX as one item on a CoreX screen, and its pages elsewhere", async ( {
	page,
} ) => {
	const item = page.locator( '#toplevel_page_corex-settings' );
	await page.goto( OVERVIEW );
	await expect( item.locator( '.wp-menu-name' ) ).toHaveText( 'CoreX' );
	await expect( item.locator( '.wp-submenu' ) ).toBeHidden();

	// Only hidden, never taken out: the pages are still registered.
	await page.goto( '/wp-admin/index.php' );
	expect( await item.locator( '.wp-submenu a' ).count() ).toBeGreaterThan(
		5
	);
} );

test( 'FR-014: a mode other than Production is named in the bar and links to where it is set', async ( {
	page,
} ) => {
	const before = wpEval(
		"echo get_option('corex_operations_mode', 'none');"
	);
	test.skip( ! before, 'WP-CLI is needed to change the mode.' );
	const badge = page.locator( '.corex-admin__bar .corex-admin__mode' );
	try {
		setMode( 'staging' );
		await page.goto( OVERVIEW );
		await expect( badge ).toHaveText( 'Site mode: Staging' );
		await expect( badge ).toHaveAttribute(
			'href',
			/page=corex-operations-security&tab=environment$/
		);
		// A chip's words keep the text's colour, though this chip is a link.
		const colour = ( element ) => window.getComputedStyle( element ).color;
		expect( await badge.evaluate( colour ) ).toBe(
			await page.locator( '#corex-page-title' ).evaluate( colour )
		);

		setMode( 'production' );
		await page.goto( OVERVIEW );
		await expect( badge ).toHaveCount( 0 );
	} finally {
		setMode( before.trim() === 'none' ? null : before.trim() );
	}
} );

test( 'FR-015: the first stop of the Tab key goes past both menus to the heading', async ( {
	page,
} ) => {
	await page.goto( OVERVIEW );
	await page.keyboard.press( 'Tab' );
	const skip = page.getByRole( 'link', { name: 'Skip to content' } );
	await expect( skip ).toBeFocused();
	await expect( skip ).toBeInViewport();
	await page.keyboard.press( 'Enter' );
	await expect( page.locator( '#corex-page-title' ) ).toBeFocused();
} );

test.describe( 'FR-016: the list of screens on a phone', () => {
	test.use( { viewport: PHONE } );

	test( 'opens from its button, closes with Escape, and gives the focus back', async ( {
		page,
	} ) => {
		await page.goto( OVERVIEW );
		const open = page.getByRole( 'button', {
			name: 'Open the CoreX menu',
		} );
		const close = page.getByRole( 'button', {
			name: 'Close the CoreX menu',
		} );
		const inbox = page.locator( '.corex-admin__rail a', {
			hasText: 'Inbox',
		} );
		await expect( inbox ).toBeHidden();

		await open.focus();
		await page.keyboard.press( 'Enter' );
		await expect( inbox ).toBeVisible();
		await expect( close ).toBeFocused();

		await page.keyboard.press( 'Escape' );
		await expect( inbox ).toBeHidden();
		await expect( open ).toBeFocused();
		await expect( open ).toHaveAttribute( 'aria-expanded', 'false' );

		await open.click();
		await close.click();
		await expect( inbox ).toBeHidden();
		await expect( open ).toBeFocused();
	} );

	test( 'a chosen screen opens with the list closed', async ( { page } ) => {
		await page.goto( OVERVIEW );
		await page
			.getByRole( 'button', { name: 'Open the CoreX menu' } )
			.click();
		await page
			.locator( '.corex-admin__rail a', { hasText: 'Access' } )
			.click();
		await expect( page ).toHaveURL( /page=corex-access$/ );
		await expect( page.locator( '.corex-admin__nav' ) ).toBeHidden();
	} );

	test( 'with scripts off the list is in the page and the button is not', async ( {
		browser,
		baseURL,
	}, testInfo ) => {
		const context = await browser.newContext( {
			baseURL,
			viewport: PHONE,
			javaScriptEnabled: false,
			storageState: testInfo.project.use.storageState,
		} );
		try {
			const page = await context.newPage();
			await page.goto( OVERVIEW );
			await expect(
				page.locator( '.corex-admin__rail a', { hasText: 'Inbox' } )
			).toBeVisible();
			await expect(
				page.locator( '.corex-admin__menu-open' )
			).toBeHidden();
		} finally {
			await context.close();
		}
	} );
} );
