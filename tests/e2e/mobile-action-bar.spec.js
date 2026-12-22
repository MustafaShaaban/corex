/**
 * Corex E2E: the phone action bar as a visitor meets it (spec 137 slice 4c, FR-027).
 *
 * A page holding the `corex/mobile-action-bar` pattern and enough text to scroll. Read in the
 * browser at 375px in English and Arabic and at 781px in English, with a Brand call-to-action
 * link: the bar is fixed to the foot of the screen, its button spans the bar and is at least 44px
 * tall, the bar takes the theme's surface, nothing scrolls sideways, and at the end of the page
 * the site's last content sits above the bar. While the phone menu is open the bar steps aside.
 * At 1280px it is not shown; with no Brand link it is not shown and the page is not padded for it.
 *
 * The Brand link is given per request by the `corex-e2e-action-link.php` fixture, never saved, and
 * the page is made through the REST API under a mark of this run and removed after it.
 *
 * ENVIRONMENT-GATED: needs the site at COREX_BASE_URL with the CoreX theme active, the
 * `corex-e2e-action-link.php` and `corex-e2e-arabic.php` fixtures in its mu-plugins and
 * `npx playwright install`.
 */
const { test, expect } = require( '@playwright/test' );

const { STORAGE_STATE } = require( './global-setup' );

const MARK = `cxbar${ ( Date.now() % 36 ** 4 ).toString( 36 ) }`;
const BAR = '.corex-mobile-action-bar';
const LABEL = 'Book a call';
const TARGET = 44;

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

/** The pattern, then enough paragraphs to scroll a phone's screen several times. */
function pageMarkup() {
	const paragraph = ( text ) =>
		`<!-- wp:paragraph --><p>${ text }</p><!-- /wp:paragraph -->`;

	return [
		'<!-- wp:pattern {"slug":"corex/mobile-action-bar"} /-->',
		...Array.from( { length: 30 }, ( _, i ) =>
			paragraph( `${ MARK } paragraph ${ i + 1 }.` )
		),
	].join( '' );
}

test.use( { storageState: { cookies: [], origins: [] } } );

test.beforeAll( async ( { browser } ) => {
	const session = await adminSession( browser );
	const page = await rest( session, 'POST', '/wp/v2/pages', {
		title: `${ MARK } action bar`,
		status: 'publish',
		content: pageMarkup(),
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
		viewport: { width, height: 740 },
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

const WITH_LINK = {
	corex_e2e_action_link: '/contact/',
	corex_e2e_action_label: LABEL,
};

// 781px is the last width below the breakpoint, wider than the page's content width (768px).
for ( const [ width, locale ] of [
	[ 375, 'en' ],
	[ 781, 'en' ],
	[ 375, 'ar' ],
] ) {
	test( `FR-027: at ${ width }px in ${ locale }, the bar is fixed to the foot, its button spans it, and the page ends above it`, async ( {
		browser,
		baseURL,
	} ) => {
		const cookies =
			locale === 'ar'
				? { ...WITH_LINK, corex_e2e_locale: 'ar' }
				: WITH_LINK;
		const { context, page } = await openPage( browser, baseURL, {
			width,
			cookies,
		} );

		const bar = page.locator( BAR );
		const button = bar.getByRole( 'link', { name: LABEL } );
		await expect( bar ).toBeVisible();
		await expect( button ).toHaveAttribute( 'href', /\/contact\/$/ );

		const read = () =>
			page.evaluate( ( selector ) => {
				const element = document.querySelector( selector );
				const box = element.getBoundingClientRect();
				const style = window.getComputedStyle( element );
				const link = element
					.querySelector( 'a' )
					.getBoundingClientRect();
				const probe = document.createElement( 'div' );
				probe.style.backgroundColor =
					'var(--wp--preset--color--surface)';
				document.body.append( probe );
				const surface =
					window.getComputedStyle( probe ).backgroundColor;
				probe.remove();

				return {
					position: style.position,
					top: box.top,
					bottom: box.bottom,
					left: box.left,
					right: box.right,
					background: style.backgroundColor,
					surface,
					paddingStart: parseFloat( style.paddingInlineStart ),
					paddingEnd: parseFloat( style.paddingInlineEnd ),
					link: { width: link.width, height: link.height },
					viewport: {
						width: document.documentElement.clientWidth,
						height: window.innerHeight,
					},
					scrollWidth: document.documentElement.scrollWidth,
				};
			}, BAR );

		const hundredths = ( size ) => Math.round( size * 100 ) / 100;
		const atTop = await read();
		expect( atTop.position, 'the bar is fixed' ).toBe( 'fixed' );
		expect(
			hundredths( atTop.bottom ),
			'the bar sits on the foot of the screen'
		).toBe( atTop.viewport.height );
		expect( atTop.left, 'the bar spans the screen' ).toBe( 0 );
		expect( atTop.right ).toBe( atTop.viewport.width );
		expect( atTop.background, "the bar takes the theme's surface" ).toBe(
			atTop.surface
		);
		expect(
			hundredths( atTop.link.width ),
			'the button spans the bar inside its padding'
		).toBe(
			hundredths(
				atTop.viewport.width - atTop.paddingStart - atTop.paddingEnd
			)
		);
		expect(
			hundredths( atTop.link.height ),
			`the button is ${ TARGET }px tall`
		).toBeGreaterThanOrEqual( TARGET );
		expect( atTop.scrollWidth, 'nothing scrolls sideways' ).toBe(
			atTop.viewport.width
		);

		await page.evaluate( () =>
			window.scrollTo( 0, document.documentElement.scrollHeight )
		);
		const atEnd = await read();
		expect(
			hundredths( atEnd.bottom ),
			'the bar stays on the foot while the page scrolls'
		).toBe( atEnd.viewport.height );
		const contentEnd = await page.evaluate( () => {
			const blocks = document.querySelector( '.wp-site-blocks' );

			return blocks.getBoundingClientRect().bottom;
		} );
		// A page scrolls by whole pixels while its height can end on a fraction (0.31px on an
		// Arabic page), so the last content may reach under the bar's edge by less than a pixel.
		expect(
			contentEnd - atEnd.top,
			"the site's last content ends above the bar"
		).toBeLessThan( 1 );

		await context.close();
	} );
}

test( 'FR-027: while the phone menu is open the bar steps aside, and returns when it closes', async ( {
	browser,
	baseURL,
} ) => {
	const { context, page } = await openPage( browser, baseURL, {
		width: 375,
		cookies: WITH_LINK,
	} );

	const bar = page.locator( BAR );
	await expect( bar ).toBeVisible();
	await page
		.locator( '.wp-block-navigation__responsive-container-open' )
		.first()
		.click();
	await expect( page.locator( '.is-menu-open' ).first() ).toBeVisible();
	await expect( bar ).toBeHidden();

	await page.keyboard.press( 'Escape' );
	await expect( bar ).toBeVisible();

	await context.close();
} );

test( 'FR-027: at 1280px the bar is not shown', async ( {
	browser,
	baseURL,
} ) => {
	const { context, page } = await openPage( browser, baseURL, {
		width: 1280,
		cookies: WITH_LINK,
	} );

	await expect( page.locator( BAR ) ).toBeAttached();
	await expect( page.locator( BAR ) ).toBeHidden();

	await context.close();
} );

test( 'FR-027: with no Brand link the bar is not shown and the page is not padded for it', async ( {
	browser,
	baseURL,
} ) => {
	const { context, page } = await openPage( browser, baseURL, {
		width: 375,
		cookies: { corex_e2e_action_link: 'none' },
	} );

	const bar = page.locator( BAR );
	await expect( bar.locator( 'a' ) ).toHaveCount( 0 );
	await expect( bar ).toBeHidden();
	const padding = await page.evaluate(
		() => window.getComputedStyle( document.body ).paddingBlockEnd
	);
	expect( padding, 'the page has no room kept for the bar' ).toBe( '0px' );

	await context.close();
} );
