/**
 * Corex E2E: the corporate header's utility row (spec 137 slice 5a; FR-036, FR-037, FR-040).
 *
 * A page holding the `corex/header-corporate` pattern. At 1280px, with a Brand phone and email, the row sits above
 * the bar and holds a navigation named "Utility" whose two links are the phone (`tel:`) and the email (`mailto:`),
 * in English and Arabic. With neither set, and one language, the row holds no link and no button, so it takes no
 * room. Below the breakpoint the row leaves the bar, and the opened phone menu holds the same links.
 *
 * The Brand details are given per request by the `corex-e2e-brand-contact.php` fixture, never saved, and the page
 * is made through the REST API under a mark of this run and removed after it.
 *
 * ENVIRONMENT-GATED: needs the site at COREX_BASE_URL with the CoreX theme active, the
 * `corex-e2e-brand-contact.php` and `corex-e2e-arabic.php` fixtures in its mu-plugins and `npx playwright install`.
 */
const { test, expect } = require( '@playwright/test' );

const { STORAGE_STATE } = require( './global-setup' );

const MARK = `cxutil${ ( Date.now() % 36 ** 4 ).toString( 36 ) }`;
const ROW = '.corex-header--corporate .corex-header__utility';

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
		title: `${ MARK } utility row`,
		status: 'publish',
		content: '<!-- wp:pattern {"slug":"corex/header-corporate"} /-->',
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
	test( `FR-036, FR-037: at 1280px in ${ locale }, the row above the bar holds the Utility menu with the Brand phone and email`, async ( {
		browser,
		baseURL,
	} ) => {
		const cookies = { corex_e2e_contact: 'set' };
		if ( locale === 'ar' ) {
			cookies.corex_e2e_locale = 'ar';
		}
		const { context, page } = await openPage( browser, baseURL, {
			width: 1280,
			cookies,
		} );

		const row = page.locator( ROW );
		await expect( row ).toBeVisible();
		const nav = row.locator( 'nav' );
		await expect( nav ).toHaveCount( 1 );
		await expect( nav ).toHaveAttribute(
			'aria-label',
			locale === 'ar' ? 'روابط سريعة' : 'Utility'
		);

		const links = nav.locator( 'a' );
		await expect( links ).toHaveCount( 2 );
		await expect( links.nth( 0 ) ).toHaveAttribute(
			'href',
			'tel:+20212345678'
		);
		await expect( links.nth( 1 ) ).toHaveAttribute(
			'href',
			'mailto:hello@example.com'
		);
		await expect(
			links.nth( 0 ),
			'a phone number reads left to right'
		).toHaveCSS( 'direction', 'ltr' );

		const [ rowBox, barBox ] = [
			await row.boundingBox(),
			await page
				.locator( '.corex-header--corporate .corex-header__main' )
				.boundingBox(),
		];
		expect(
			Math.round( rowBox.y + rowBox.height ),
			'the row sits on top of the bar'
		).toBe( Math.round( barBox.y ) );

		await context.close();
	} );
}

test( 'FR-037: with no Brand phone or email the row holds nothing and takes no room', async ( {
	browser,
	baseURL,
} ) => {
	const { context, page } = await openPage( browser, baseURL, {
		width: 1280,
		cookies: { corex_e2e_contact: 'none' },
	} );

	const row = page.locator( ROW );
	await expect( row ).toBeAttached();
	await expect( row.locator( 'a, button' ) ).toHaveCount( 0 );
	await expect( row ).toBeHidden();
	const height = await row.evaluate(
		( element ) => element.getBoundingClientRect().height
	);
	expect( height, 'the empty row takes no room' ).toBe( 0 );

	await context.close();
} );

test( 'FR-037: below the breakpoint the row leaves the bar', async ( {
	browser,
	baseURL,
} ) => {
	const { context, page } = await openPage( browser, baseURL, {
		width: 781,
		cookies: { corex_e2e_contact: 'set' },
	} );

	await expect( page.locator( ROW ) ).toBeHidden();

	await context.close();
} );

test( 'FR-036: at 375px the opened phone menu holds the Brand phone and email', async ( {
	browser,
	baseURL,
} ) => {
	const { context, page } = await openPage( browser, baseURL, {
		width: 375,
		cookies: { corex_e2e_contact: 'set' },
	} );

	await page
		.locator(
			'.corex-header--corporate .wp-block-navigation__responsive-container-open'
		)
		.click();
	const utility = page.locator(
		'.corex-header--corporate .is-menu-open .corex-mobile-menu__utility a'
	);
	await expect( utility ).toHaveCount( 2 );
	await expect( utility.nth( 0 ) ).toHaveAttribute(
		'href',
		'tel:+20212345678'
	);
	await expect( utility.nth( 0 ) ).toBeVisible();
	await expect( utility.nth( 1 ) ).toHaveAttribute(
		'href',
		'mailto:hello@example.com'
	);

	// WordPress opens the phone menu with a short fade that slides it 0.5em, so
	// the rows are measured once it has settled, both in the same frame: two
	// separate reads mid-slide put the email row above the phone row's end.
	await page
		.locator( '.corex-header--corporate .is-menu-open' )
		.evaluate( ( menu ) =>
			Promise.all(
				menu
					.getAnimations( { subtree: true } )
					.map( ( motion ) => motion.finished )
			)
		);
	const [ phone, email ] = await utility.evaluateAll( ( links ) =>
		links.map( ( link ) => {
			const { y, height } = link.getBoundingClientRect();
			return { y, height };
		} )
	);
	expect(
		phone.height,
		'a utility row is a 48px target'
	).toBeGreaterThanOrEqual( 48 );
	expect(
		Math.round( email.y ),
		'the email row sits under the phone row'
	).toBeGreaterThanOrEqual( Math.round( phone.y + phone.height ) );

	await context.close();
} );
