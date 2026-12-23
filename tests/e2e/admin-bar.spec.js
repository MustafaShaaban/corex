/**
 * The top bar of every CoreX screen (spec 133 slice 3): how the admin looks to each person (FR-020)
 * and the search (FR-021).
 */

const { test, expect } = require( '@playwright/test' );
const {
	collectConsoleErrors,
	pinAppearance,
	signIn,
	signInAs,
	wpEval,
} = require( './helpers' );

const OVERVIEW = '/wp-admin/admin.php?page=corex-settings';
const LOGIN = 'corex-e2e-top-bar';
const PASSWORD = 'top-bar-e2e-4821';

const removePerson = () =>
	wpEval(
		`require_once ABSPATH . 'wp-admin/includes/user.php'; $user = get_user_by( 'login', '${ LOGIN }' ); if ( $user ) { wp_delete_user( $user->ID ); } echo 'gone';`
	);

test.describe( 'FR-020: the appearance of one person', () => {
	let made = false;
	test.beforeAll( () => {
		removePerson();
		made =
			wpEval(
				`$id = wp_insert_user( [ 'user_login' => '${ LOGIN }', 'user_pass' => '${ PASSWORD }', 'user_email' => '${ LOGIN }@example.test', 'role' => 'administrator' ] ); echo is_int( $id ) ? 'made' : 'failed';`
			) === 'made';
	} );
	test.afterAll( removePerson );

	test( "holds after signing out, and is not another person's", async ( {
		browser,
		baseURL,
		page: othersPage,
	} ) => {
		test.skip( ! made, 'WP-CLI could not make the person.' );
		test.slow();
		const page = await signInAs( browser, baseURL, LOGIN, PASSWORD );
		try {
			await page.goto( OVERVIEW );
			const button = page.getByRole( 'button', {
				name: 'Appearance: dark, light or system',
			} );
			const choice = ( name ) =>
				page
					.locator( '.corex-admin__bar' )
					.getByRole( 'button', { name, exact: true } );
			for ( const name of [ 'Dark', 'Light' ] ) {
				await button.click();
				const saved = page.waitForResponse( /me\/appearance/ );
				await choice( name ).click();
				expect( ( await saved ).ok() ).toBe( true );
				await page.keyboard.press( 'Escape' );
				await expect( button ).toBeFocused();
			}

			await page.context().clearCookies();
			await signIn( page, LOGIN, PASSWORD );
			await page.goto( OVERVIEW );
			await expect( page.locator( '.corex-admin' ) ).toHaveAttribute(
				'data-corex-theme',
				'light'
			);
			await button.click();
			await expect( choice( 'Light' ) ).toHaveAttribute(
				'aria-pressed',
				'true'
			);

			const drawnFor = ( somebody ) =>
				somebody
					.locator( '.corex-admin' )
					.getAttribute( 'data-corex-theme' );
			await othersPage.goto( OVERVIEW );
			expect( await drawnFor( othersPage ) ).not.toBe( 'light' );
		} finally {
			await page.context().close();
		}
	} );
} );

test.describe( 'FR-021: the search', () => {
	const search = ( page ) =>
		page.getByRole( 'button', {
			name: 'Search screens, settings, forms and submissions',
		} );
	const results = ( page ) =>
		page.getByRole( 'dialog' ).getByRole( 'option' );

	test( "opens WordPress's palette, finds a setting, and leads to it", async ( {
		page,
	} ) => {
		const errors = collectConsoleErrors( page );
		await page.goto( OVERVIEW );
		await search( page ).click();
		await page.keyboard.type( 'admin appearance' );
		const setting = results( page ).filter( {
			hasText:
				'Settings > General and appearance > CoreX admin appearance',
		} );
		await expect( setting ).toBeVisible( { timeout: 20_000 } );
		// Read before leaving: a browser reports the page transition of WordPress's admin that a slow
		// page cuts short.
		expect( errors ).toEqual( [] );
		await setting.click();

		await expect( page ).toHaveURL(
			/#corex-setting-brand_admin_appearance$/
		);
		await expect(
			page.getByRole( 'combobox', { name: 'CoreX admin appearance' } )
		).toBeInViewport( { timeout: 20_000 } );
	} );

	test( 'finds a screen by the name it has in the list, and gives the focus back when it closes', async ( {
		page,
	} ) => {
		await page.goto( OVERVIEW );
		await search( page ).click();
		await page.keyboard.type( 'Security & mode' );
		await expect(
			results( page ).filter( { hasText: 'Security & mode' } ).first()
		).toBeVisible( { timeout: 20_000 } );

		await page.keyboard.press( 'Escape' );
		await expect( search( page ) ).toBeFocused();
	} );
} );

test( 'FR-020, FR-021: on a phone the search is in the bar and the appearance at the foot of the menu', async ( {
	page,
} ) => {
	await page.setViewportSize( { width: 375, height: 812 } );
	await page.goto( OVERVIEW );
	for ( const direction of [ 'ltr', 'rtl' ] ) {
		await pinAppearance( page, 'dark', direction );
		const bar = page.locator( '.corex-admin__bar' );
		const inBar = await bar
			.locator( 'button:visible' )
			.evaluateAll( ( buttons ) =>
				buttons.map(
					( button ) => button.getBoundingClientRect().width
				)
			);
		expect( inBar ).toEqual( [ 44, 44, 44 ] );
		expect(
			await page.evaluate(
				() =>
					document.documentElement.scrollWidth <=
					document.documentElement.clientWidth
			)
		).toBe( true );
	}

	await page.getByRole( 'button', { name: 'Open the CoreX menu' } ).click();
	const group = page
		.locator( '.corex-admin__rail' )
		.getByRole( 'group', { name: 'Appearance', exact: true } );
	await group.scrollIntoViewIfNeeded();
	for ( const name of [ 'Dark', 'Light', 'System' ] ) {
		const box = await group
			.getByRole( 'button', { name, exact: true } )
			.boundingBox();
		expect( box.height ).toBeGreaterThanOrEqual( 44 );
	}
} );
