/**
 * Corex E2E: the language switcher in the header's actions (spec 137 slice 5b; FR-038).
 *
 * The front page shows the theme's default `header` part. With two languages, at 1280px, its actions hold the
 * switcher's menu form after the menu, and its dropdown opens inside the window, in English and in Arabic. With the
 * site's one language the header holds no switcher. Below the breakpoint the switcher leaves the bar; the phone
 * menu has its own Language row.
 *
 * The languages are given per request by the `corex-e2e-languages.php` fixture, never saved.
 *
 * ENVIRONMENT-GATED: needs the site at COREX_BASE_URL with the CoreX theme active, the `corex-e2e-languages.php`
 * and `corex-e2e-arabic.php` fixtures in its mu-plugins and `npx playwright install`.
 */
const { test, expect } = require( '@playwright/test' );

const SWITCHER =
	'.corex-header .corex-header__actions > .corex-language-switcher';

test.use( { storageState: { cookies: [], origins: [] } } );

/**
 * Opens the front page in a fresh context of the given width and cookies.
 *
 * @param {import('@playwright/test').Browser} browser The browser.
 * @param {string}                             baseURL The site.
 * @param {number}                             width   The viewport's width.
 * @param {Object<string, string>}             cookies The cookies to send, by name.
 */
async function openFront( browser, baseURL, width, cookies ) {
	const context = await browser.newContext( {
		viewport: { width, height: 800 },
	} );
	await context.addCookies(
		Object.entries( cookies ).map( ( [ name, value ] ) => ( {
			name,
			value,
			url: baseURL,
		} ) )
	);
	const page = await context.newPage();
	await page.goto( '/' );

	return { context, page };
}

for ( const locale of [ 'en', 'ar' ] ) {
	test( `FR-038: at 1280px in ${ locale }, the header's actions hold the switcher after the menu, opening inside the window`, async ( {
		browser,
		baseURL,
	} ) => {
		const cookies = { corex_e2e_languages: 'two' };
		if ( locale === 'ar' ) {
			cookies.corex_e2e_locale = 'ar';
		}
		const { context, page } = await openFront(
			browser,
			baseURL,
			1280,
			cookies
		);

		const switcher = page.locator( SWITCHER );
		await expect( switcher ).toHaveCount( 1 );
		const button = switcher.locator( 'button' );
		await expect( button ).toBeVisible();

		const nav = await page
			.locator( '.corex-header .corex-header__actions > nav' )
			.boundingBox();
		const box = await button.boundingBox();
		const after =
			locale === 'ar'
				? box.x + box.width <= nav.x
				: box.x >= nav.x + nav.width;
		expect( after, 'the switcher follows the menu' ).toBe( true );

		await button.click();
		const dropdown = switcher.locator( '.corex-dropdown__menu' );
		await expect( dropdown ).toBeVisible();
		const open = await dropdown.boundingBox();
		expect( open.x, 'inside the window' ).toBeGreaterThanOrEqual( 0 );
		expect( open.x + open.width, 'inside the window' ).toBeLessThanOrEqual(
			1280
		);

		await context.close();
	} );
}

test( "FR-038: with the site's one language the header holds no switcher", async ( {
	browser,
	baseURL,
} ) => {
	const { context, page } = await openFront( browser, baseURL, 1280, {} );

	await expect(
		page.locator( '.corex-header__actions > nav' )
	).toBeVisible();
	await expect( page.locator( SWITCHER ) ).toHaveCount( 0 );

	await context.close();
} );

test( 'FR-038: below the breakpoint the switcher leaves the bar', async ( {
	browser,
	baseURL,
} ) => {
	const { context, page } = await openFront( browser, baseURL, 781, {
		corex_e2e_languages: 'two',
	} );

	await expect( page.locator( SWITCHER ) ).toHaveCount( 1 );
	await expect( page.locator( SWITCHER ) ).toBeHidden();

	await context.close();
} );

test( 'FR-038: at 1024px the switcher stays in the bar and nothing scrolls sideways', async ( {
	browser,
	baseURL,
} ) => {
	const { context, page } = await openFront( browser, baseURL, 1024, {
		corex_e2e_languages: 'two',
	} );

	await expect( page.locator( `${ SWITCHER } button` ) ).toBeVisible();
	const scroll = await page.evaluate(
		() => document.documentElement.scrollWidth
	);
	expect( scroll, 'no sideways scroll' ).toBeLessThanOrEqual( 1024 );

	await context.close();
} );
