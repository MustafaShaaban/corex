/**
 * Corex E2E: the header's scroll distance (spec 137 slice 6, User Story 8; FR-046 to FR-048).
 *
 * A page holding the `corex/header-sticky` pattern and enough room to scroll. Under the CoreX
 * theme, whose `custom.header.scrollDistance` is 8px, the sticky header is at the top at 8px and
 * scrolled at 9px. Under a child whose token is 120px (`corex-e2e-nav-child`), it is at the top at
 * 120px and 50px and scrolled at 121px.
 *
 * The page is made through the REST API under a mark of this run and removed after it.
 *
 * ENVIRONMENT-GATED: needs the site at COREX_BASE_URL with the CoreX theme active, the
 * `corex-e2e-child-theme.php` fixture in its mu-plugins and `npx playwright install`.
 */
const { test, expect } = require( '@playwright/test' );

const { STORAGE_STATE } = require( './global-setup' );

const MARK = `cxscroll${ ( Date.now() % 36 ** 4 ).toString( 36 ) }`;
const HEADER = '.corex-header--sticky';
const CHILD = 'corex-e2e-nav-child';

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
		title: `${ MARK } scroll distance`,
		status: 'publish',
		content: [
			'<!-- wp:pattern {"slug":"corex/header-sticky"} /-->',
			'<!-- wp:spacer {"height":"3000px"} --><div style="height:3000px" aria-hidden="true" class="wp-block-spacer"></div><!-- /wp:spacer -->',
		].join( '' ),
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
 * Opens the page, under the child theme when asked.
 *
 * @param {import('@playwright/test').Browser} browser The browser.
 * @param {string}                             baseURL The site.
 * @param {string|null}                        child   The child theme's slug, or null.
 */
async function openPage( browser, baseURL, child ) {
	const context = await browser.newContext( {
		viewport: { width: 1280, height: 800 },
	} );
	if ( child ) {
		await context.addCookies( [
			{ name: 'corex_e2e_child', value: child, url: baseURL },
		] );
	}
	const page = await context.newPage();
	await page.goto( pagePath );

	return { context, page };
}

/**
 * Scrolls the page to the given distance and expects the header's state. The page loads at `top`,
 * so each call is ordered to expect a change from the state before it: a check that expected the
 * state already shown would pass before the scroll was handled.
 *
 * @param {import('@playwright/test').Page} page     The page.
 * @param {number}                          distance The page's scroll, in pixels.
 * @param {string}                          state    `top` or `scrolled`.
 */
async function expectStateAt( page, distance, state ) {
	await page.evaluate( ( y ) => window.scrollTo( 0, y ), distance );
	await expect(
		page.locator( HEADER ).first(),
		`at ${ distance }px the header is ${ state }`
	).toHaveAttribute( 'data-corex-header-state', state );
}

test( 'FR-047: under the CoreX theme the header turns between 8 and 9px', async ( {
	browser,
	baseURL,
} ) => {
	const { context, page } = await openPage( browser, baseURL, null );

	await expectStateAt( page, 50, 'scrolled' );
	await expectStateAt( page, 8, 'top' );
	await expectStateAt( page, 9, 'scrolled' );

	await context.close();
} );

test( "FR-048: a child theme's distance moves the change (120px)", async ( {
	browser,
	baseURL,
} ) => {
	const { context, page } = await openPage( browser, baseURL, CHILD );

	const token = await page.evaluate( () =>
		window
			.getComputedStyle( document.documentElement )
			.getPropertyValue( '--wp--custom--header--scroll-distance' )
			.trim()
	);
	expect( token, "the child's token is on the page" ).toBe( '120px' );

	await expectStateAt( page, 160, 'scrolled' );
	await expectStateAt( page, 120, 'top' );
	await expectStateAt( page, 121, 'scrolled' );
	await expectStateAt( page, 50, 'top' );

	await context.close();
} );
