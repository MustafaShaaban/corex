/**
 * Corex E2E: search as blocks in the bar (spec 137 slice 5c; FR-039, step 3).
 *
 * A page holding `corex/header-saas` and `corex/header-sticky`. Each bar holds WordPress's Search block in its
 * button-only form: an icon button that opens the field over the end of the menu, so nothing in the bar moves, with
 * focus moved into the field; Escape closes it and returns focus to the button. The SaaS header holds no
 * `details` panel. English and Arabic.
 *
 * The page is made through the REST API under a mark of this run and removed after it.
 *
 * ENVIRONMENT-GATED: needs the site at COREX_BASE_URL with the CoreX theme active, the `corex-e2e-arabic.php`
 * fixture in its mu-plugins and `npx playwright install`.
 */
const { test, expect } = require( '@playwright/test' );

const { STORAGE_STATE } = require( './global-setup' );

const MARK = `cxsrch${ ( Date.now() % 36 ** 4 ).toString( 36 ) }`;

let pageId = null;
let pagePath = null;

async function adminSession( browser ) {
	const context = await browser.newContext( {
		storageState: STORAGE_STATE,
	} );
	const page = await context.newPage();
	await page.goto( '/wp-admin/' );
	const nonce = await page.evaluate( () => window.wpApiSettings.nonce );

	return { context, page, nonce };
}

async function rest( session, method, route, data ) {
	const response = await session.page.request.fetch( `/wp-json${ route }`, {
		method,
		headers: { 'X-WP-Nonce': session.nonce },
		data,
	} );
	expect(
		response.ok(),
		`${ method } ${ route }: HTTP ${ response.status() }`
	).toBe( true );

	return response.json();
}

test.use( { storageState: { cookies: [], origins: [] } } );

test.beforeAll( async ( { browser } ) => {
	const session = await adminSession( browser );
	const page = await rest( session, 'POST', '/wp/v2/pages', {
		title: `${ MARK } search`,
		status: 'publish',
		content:
			'<!-- wp:pattern {"slug":"corex/header-saas"} /--><!-- wp:pattern {"slug":"corex/header-sticky"} /-->',
	} );
	pageId = page.id;
	pagePath = new URL( page.link ).pathname;
	await session.context.close();
} );

test.afterAll( async ( { browser } ) => {
	if ( pageId === null ) {
		return;
	}
	const session = await adminSession( browser );
	await rest( session, 'DELETE', `/wp/v2/pages/${ pageId }?force=true` );
	await session.context.close();
} );

/**
 * Opens the page in a fresh context of the given width and cookies.
 *
 * @param {import('@playwright/test').Browser} browser         The browser.
 * @param {string}                             baseURL         The site.
 * @param {Object}                             options         What to open with.
 * @param {number}                             options.width   The viewport's width.
 * @param {Object<string, string>}             options.cookies The cookies to send, by name.
 */
async function openPage( browser, baseURL, { width, cookies } ) {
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
	await page.goto( pagePath );

	return { context, page };
}

for ( const locale of [ 'en', 'ar' ] ) {
	for ( const variant of [ 'saas', 'sticky' ] ) {
		test( `FR-039: in ${ locale }, the ${ variant } header's search opens over the bar without moving it and closes on Escape`, async ( {
			browser,
			baseURL,
		} ) => {
			const cookies = locale === 'ar' ? { corex_e2e_locale: 'ar' } : {};
			const { context, page } = await openPage( browser, baseURL, {
				width: 1280,
				cookies,
			} );
			const header = page.locator( `.corex-header--${ variant }` );
			const search = header.locator( '.corex-header__search' );
			const button = search.locator( 'button' );
			const nav = header.locator( '.corex-header__actions > nav' );

			await expect( header.locator( 'details' ) ).toHaveCount( 0 );
			await expect( search ).toHaveClass(
				/wp-block-search__button-only/
			);
			await expect( search.locator( 'input' ) ).toBeHidden();
			const navBefore = await nav.boundingBox();
			const buttonBefore = await button.boundingBox();

			await button.click();
			const input = search.locator( 'input' );
			await expect( input ).toBeVisible();
			await expect( input ).toBeFocused();
			expect( await nav.boundingBox(), 'the menu does not move' ).toEqual(
				navBefore
			);
			expect(
				await button.boundingBox(),
				'the button does not move'
			).toEqual( buttonBefore );

			await page.keyboard.press( 'Escape' );
			await expect( input ).toBeHidden();
			await expect( button ).toBeFocused();

			await context.close();
		} );
	}
}

for ( const width of [ 800, 1024 ] ) {
	for ( const locale of [ 'en', 'ar' ] ) {
		test( `FR-039: at ${ width }px in ${ locale }, the open field stays in the window and lies over the bar`, async ( {
			browser,
			baseURL,
		} ) => {
			const cookies = { corex_e2e_languages: 'two' };
			if ( locale === 'ar' ) {
				cookies.corex_e2e_locale = 'ar';
			}
			const { context, page } = await openPage( browser, baseURL, {
				width,
				cookies,
			} );
			const search = page.locator(
				'.corex-header--saas .corex-header__search'
			);

			await search.locator( 'button' ).click();
			const input = search.locator( 'input' );
			await expect( input ).toBeFocused();
			await expect
				.poll( async () => {
					const box = await input.boundingBox();
					return box.x >= 0 && box.x + box.width <= width;
				}, 'inside the window' )
				.toBe( true );
			const box = await input.boundingBox();
			const top = await page.evaluate(
				( [ x, y ] ) => document.elementFromPoint( x, y )?.className,
				[ box.x + box.width / 2, box.y + box.height / 2 ]
			);
			expect( top, 'nothing in the bar covers the field' ).toContain(
				'wp-block-search__input'
			);

			await context.close();
		} );
	}
}
