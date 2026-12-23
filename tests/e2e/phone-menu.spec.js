/**
 * Corex E2E: the phone menu as a visitor meets it (spec 137 slice 4; US-NAV-03, FR-023, FR-025).
 *
 * A CoreX header that holds its actions in its phone menu (`corex-header--menu-holds-actions`),
 * whose phone menu is the theme's `mobile-menu` part with the menu's items written in, so no
 * published menu becomes WordPress's fallback for the other specs' headers while this one runs.
 * The menu holds two mega items, a WordPress sub-menu and a link. Read in the browser at 375, 600
 * and 781px, in English and Arabic: the bar shows the brand and the menu button only, on one row;
 * the menu and close buttons and every row are at least 44px; the groups start collapsed and open
 * one at a time, `aria-expanded` and the panel in step; the rows sit inside the menu's side padding,
 * with no gap between them but their border; nothing scrolls sideways; the opened menu takes the theme's surface and ink. Under a child whose token is 1024px
 * (`corex-e2e-nav-child`), the bar at 1023px is the same.
 *
 * Everything is made through the REST API under a mark of this run and removed after it.
 *
 * ENVIRONMENT-GATED: needs the site at COREX_BASE_URL with corex-ui on, the CoreX theme active, the
 * `corex-e2e-arabic.php` and `corex-e2e-child-theme.php` fixtures in its mu-plugins and
 * `npx playwright install`.
 */
const fs = require( 'node:fs' );
const path = require( 'node:path' );
const { test, expect } = require( '@playwright/test' );

const { STORAGE_STATE } = require( './global-setup' );

const MARK = `cxphone${ ( Date.now() % 36 ** 4 ).toString( 36 ) }`;
const HEADER = '.e2e-phone-header';
const PHONE_MENU = `${ HEADER } .is-menu-open .corex-mobile-menu`;
const MEGA = [ 'Services', 'Products' ];
const CHILD = 'corex-e2e-nav-child';
const TARGET = 44;

const made = { parts: [], pages: [] };
let headerPath = null;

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

const slugOf = ( label ) => `${ MARK }-${ label.toLowerCase() }`;

/** The menu's items: two mega items, a WordPress sub-menu and a link. */
function menuItems() {
	return [
		...MEGA.map(
			( label ) =>
				`<!-- wp:corex/mega-menu ${ JSON.stringify( { label, panel: slugOf( label ) } ) } /-->`
		),
		'<!-- wp:navigation-submenu {"label":"Company","url":"/company/","kind":"custom"} -->',
		'<!-- wp:navigation-link {"label":"About","url":"/about/","kind":"custom"} /-->',
		'<!-- wp:navigation-link {"label":"Careers","url":"/careers/","kind":"custom"} /-->',
		'<!-- /wp:navigation-submenu -->',
		'<!-- wp:navigation-link {"label":"Blog","url":"/blog/","kind":"custom"} /-->',
	].join( '' );
}

/**
 * The theme's `mobile-menu` part as it ships, its Navigation block holding the items itself.
 *
 * @param {string} items The menu's items.
 * @return {string} The part's content.
 */
function phoneMenuPart( items ) {
	const shipped = fs.readFileSync(
		path.join(
			__dirname,
			'..',
			'..',
			'theme',
			'parts',
			'mobile-menu.html'
		),
		'utf8'
	);

	return shipped.replace(
		/<!-- wp:navigation (\{[^\n]*"corex-mobile-menu__nav"[^\n]*\}) \/-->/,
		( _, attributes ) =>
			`<!-- wp:navigation ${ attributes } -->${ items }<!-- /wp:navigation -->`
	);
}

function headerMarkup( items, overlay ) {
	return [
		'<!-- wp:group {"tagName":"header","align":"full","className":"corex-header corex-header--simple corex-header--menu-holds-actions e2e-phone-header","layout":{"type":"constrained"}} -->',
		'<header class="wp-block-group alignfull corex-header corex-header--simple corex-header--menu-holds-actions e2e-phone-header">',
		'<!-- wp:group {"className":"corex-header__inner","layout":{"type":"flex","justifyContent":"space-between","flexWrap":"wrap","verticalAlignment":"center"}} --><div class="wp-block-group corex-header__inner">',
		'<!-- wp:site-title {"level":0,"className":"e2e-phone-brand"} /-->',
		'<!-- wp:group {"className":"corex-header__actions","layout":{"type":"flex","flexWrap":"nowrap","verticalAlignment":"center"}} --><div class="wp-block-group corex-header__actions">',
		`<!-- wp:navigation ${ JSON.stringify( { overlayMenu: 'mobile', overlay, className: 'corex-header__nav', layout: { type: 'flex' } } ) } -->${ items }<!-- /wp:navigation -->`,
		'<!-- wp:search {"label":"Search","showLabel":false,"buttonText":"Search","className":"corex-header__search"} /-->',
		'<!-- wp:template-part {"slug":"header-actions"} /-->',
		'</div><!-- /wp:group --></div><!-- /wp:group --></header><!-- /wp:group -->',
		'<!-- wp:paragraph --><p>Content under the header.</p><!-- /wp:paragraph -->',
	].join( '' );
}

test.use( { storageState: { cookies: [], origins: [] } } );

test.beforeAll( async ( { browser } ) => {
	const session = await adminSession( browser );
	for ( const label of MEGA ) {
		const part = await rest( session, 'POST', '/wp/v2/template-parts', {
			slug: slugOf( label ),
			title: `${ MARK } ${ label }`,
			area: 'mega-menu',
			content: `<!-- wp:paragraph --><p><a href="/${ label.toLowerCase() }-one/">${ label } one</a> <a href="/${ label.toLowerCase() }-two/">${ label } two</a></p><!-- /wp:paragraph -->`,
		} );
		made.parts.push( part.id );
	}
	const items = menuItems();
	const overlay = await rest( session, 'POST', '/wp/v2/template-parts', {
		slug: `${ MARK }-phone`,
		title: `${ MARK } phone menu`,
		area: 'navigation-overlay',
		content: phoneMenuPart( items ),
	} );
	made.parts.push( overlay.id );
	const page = await rest( session, 'POST', '/wp/v2/pages', {
		title: `${ MARK } phone header`,
		status: 'publish',
		content: headerMarkup( items, `${ MARK }-phone` ),
	} );
	made.pages.push( page.id );
	headerPath = new URL( page.link ).pathname;
	await session.context.close();
} );

test.afterAll( async ( { browser } ) => {
	const session = await adminSession( browser );
	for ( const id of made.pages ) {
		await rest( session, 'DELETE', `/wp/v2/pages/${ id }?force=true` );
	}
	for ( const id of made.parts ) {
		await rest(
			session,
			'DELETE',
			`/wp/v2/template-parts/${ id }?force=true`
		);
	}
	await session.context.close();
} );

/**
 * A target is at least 44px each way. Layout places boxes on fractions of a pixel (2.75rem drew
 * 43.9999px on CI), so a size is read to a hundredth of a pixel.
 *
 * @param {import('@playwright/test').Locator} locator The target.
 * @param {string}                             what    What it is, for the message.
 */
async function expectTarget( locator, what ) {
	const box = await locator.boundingBox();
	expect( box, `${ what } is drawn` ).not.toBeNull();
	const hundredths = ( size ) => Math.round( size * 100 ) / 100;
	expect(
		hundredths( box.width ),
		`${ what } is ${ TARGET }px wide`
	).toBeGreaterThanOrEqual( TARGET );
	expect(
		hundredths( box.height ),
		`${ what } is ${ TARGET }px tall`
	).toBeGreaterThanOrEqual( TARGET );
}

/**
 * FR-023: the bar shows the brand and the menu button only, on one row.
 *
 * @param {import('@playwright/test').Page} page The page.
 */
async function expectBarHoldsBrandAndButton( page ) {
	const header = page.locator( HEADER );
	const brand = header.locator( '.e2e-phone-brand' );
	const button = header.locator(
		'.wp-block-navigation__responsive-container-open'
	);

	await expect( brand ).toBeVisible();
	await expect( button ).toBeVisible();
	await expect(
		header.locator( '.corex-header__actions > .corex-header__search' )
	).toBeHidden();
	await expect(
		header.locator( '.corex-header__actions > .wp-block-template-part' )
	).toBeHidden();
	await expectTarget( button, 'the menu button' );

	const [ a, b ] = [ await brand.boundingBox(), await button.boundingBox() ];
	expect(
		a.y < b.y + b.height && b.y < a.y + a.height,
		'the brand and the button share one row'
	).toBe( true );
}

async function sideways( page ) {
	return page.evaluate(
		() =>
			document.documentElement.scrollWidth -
			document.documentElement.clientWidth
	);
}

/**
 * The opened menu's colours, and the theme's surface and ink as the page resolves them.
 *
 * @param {import('@playwright/test').Page} page The page.
 * @return {Promise<Object>} The menu's ground and ink, and the theme's surface and ink.
 */
async function menuColours( page ) {
	return page
		.locator(
			`${ HEADER } .wp-block-navigation__responsive-container.is-menu-open`
		)
		.evaluate( ( menu ) => {
			const probe = document.createElement( 'span' );
			probe.style.backgroundColor = 'var(--wp--preset--color--surface)';
			probe.style.color = 'var(--wp--preset--color--ink)';
			menu.appendChild( probe );
			const want = window.getComputedStyle( probe );
			const got = window.getComputedStyle( menu );
			const colours = {
				ground: got.backgroundColor,
				ink: got.color,
				surface: want.backgroundColor,
				themeInk: want.color,
			};
			probe.remove();

			return colours;
		} );
}

async function openPhoneMenu( page, width ) {
	await page.setViewportSize( { width, height: 800 } );
	await page.goto( headerPath );
	await page
		.locator(
			`${ HEADER } .wp-block-navigation__responsive-container-open`
		)
		.click();
	await expect( page.locator( PHONE_MENU ) ).toBeVisible();
}

function groups( page ) {
	const menu = page.locator( PHONE_MENU );
	const mega = MEGA.map( ( label ) => {
		const trigger = menu.getByRole( 'button', {
			name: label,
			exact: true,
		} );
		return {
			label,
			trigger,
			panel: menu.getByRole( 'group', { name: label, exact: true } ),
		};
	} );
	const toggle = menu.locator( '.wp-block-navigation-submenu__toggle' );
	const submenu = {
		label: 'Company',
		trigger: toggle,
		panel: menu.locator(
			'.wp-block-navigation-submenu__toggle ~ .wp-block-navigation__submenu-container'
		),
	};

	return [ ...mega, submenu ];
}

async function expectOnlyOpen( all, open ) {
	for ( const group of all ) {
		const isOpen = group === open;
		await expect(
			group.trigger,
			`${ group.label } says ${ isOpen ? 'open' : 'closed' }`
		).toHaveAttribute( 'aria-expanded', String( isOpen ) );
		if ( isOpen ) {
			await expect( group.panel ).toBeVisible();
		} else {
			await expect( group.panel ).toBeHidden();
		}
	}
}

for ( const locale of [ 'en', 'ar' ] ) {
	for ( const width of [ 375, 600, 781 ] ) {
		test( `FR-023, FR-025: at ${ width }px in ${ locale }, the bar, the buttons, the rows and one group open at a time`, async ( {
			page,
			context,
			baseURL,
		} ) => {
			if ( locale === 'ar' ) {
				await context.addCookies( [
					{ name: 'corex_e2e_locale', value: 'ar', url: baseURL },
				] );
			}
			await page.setViewportSize( { width, height: 800 } );
			await page.goto( headerPath );
			await expectBarHoldsBrandAndButton( page );

			await openPhoneMenu( page, width );
			await expectTarget(
				page
					.locator(
						`${ PHONE_MENU } .wp-block-navigation-overlay-close, ${ HEADER } .is-menu-open .wp-block-navigation__responsive-container-close`
					)
					.first(),
				'the close button'
			);

			const all = groups( page );
			await expectOnlyOpen( all, null );
			for ( const group of all ) {
				await expectTarget( group.trigger, `the ${ group.label } row` );
			}

			// The rows sit inside the menu's side padding and follow each other with no gap.
			const [ first, second ] = [
				await all[ 0 ].trigger.boundingBox(),
				await all[ 1 ].trigger.boundingBox(),
			];
			const padding = await page
				.locator( PHONE_MENU )
				.evaluate( ( menu ) =>
					parseFloat(
						window.getComputedStyle( menu ).paddingInlineStart
					)
				);
			expect( padding, 'the menu has side padding' ).toBeGreaterThan( 0 );
			expect(
				first.x,
				'a row starts inside the padding'
			).toBeGreaterThanOrEqual( padding - 0.5 );
			expect(
				first.x + first.width,
				'a row ends inside the padding'
			).toBeLessThanOrEqual( width - padding + 0.5 );
			expect(
				second.y - ( first.y + first.height ),
				'no gap between rows but their border'
			).toBeLessThanOrEqual( 1 );
			for ( const link of await page
				.locator(
					`${ PHONE_MENU } .corex-mobile-menu__nav > ul > li > a`
				)
				.all() ) {
				await expectTarget( link, 'a link row' );
			}

			// One at a time, across both kinds, in an order that closes each kind by the other.
			for ( const group of [ all[ 0 ], all[ 1 ], all[ 2 ], all[ 0 ] ] ) {
				await group.trigger.click();
				await expectOnlyOpen( all, group );
			}
			await all[ 0 ].trigger.click();
			await expectOnlyOpen( all, null );

			expect(
				await sideways( page ),
				'the page scrolls sideways'
			).toBeLessThanOrEqual( 0 );
		} );
	}
}

// Dark is the theme's style variation, not `prefers-color-scheme`: the menu reads the palette's tokens, so
// matching them here holds for either palette (the UI review measured dark.json's, DECISIONS #741).
test( "the opened menu takes the theme's surface and ink", async ( {
	page,
} ) => {
	await openPhoneMenu( page, 375 );

	const colours = await menuColours( page );
	expect( colours.ground ).toBe( colours.surface );
	expect( colours.ink ).toBe( colours.themeInk );
} );

test( `FR-023: under a child whose token is 1024px, the bar at 1023px holds the brand and the menu button only`, async ( {
	page,
	context,
	baseURL,
} ) => {
	await context.addCookies( [
		{ name: 'corex_e2e_child', value: CHILD, url: baseURL },
	] );
	await page.setViewportSize( { width: 1023, height: 800 } );
	await page.goto( headerPath );

	await expectBarHoldsBrandAndButton( page );
	expect( await sideways( page ) ).toBeLessThanOrEqual( 0 );
} );

/**
 * Whether focus is inside the opened menu.
 *
 * @param {import('@playwright/test').Page} page The page.
 * @return {Promise<boolean>} True when the focused element is inside it.
 */
function focusIsInMenu( page ) {
	return page
		.locator(
			`${ HEADER } .wp-block-navigation__responsive-container.is-menu-open`
		)
		.evaluate( ( menu ) =>
			menu.contains( menu.ownerDocument.activeElement )
		);
}

test( 'FR-026: focus stays in the opened menu, and Escape and the close button return it to the menu button', async ( {
	page,
} ) => {
	await page.setViewportSize( { width: 375, height: 800 } );
	await page.goto( headerPath );
	const button = page.locator(
		`${ HEADER } .wp-block-navigation__responsive-container-open`
	);

	await button.focus();
	await page.keyboard.press( 'Enter' );
	await expect( page.locator( PHONE_MENU ) ).toBeVisible();
	await expect.poll( () => focusIsInMenu( page ) ).toBe( true );

	// Forward past the last control and back past the first: focus never leaves.
	for ( const key of [ 'Tab', 'Shift+Tab' ] ) {
		for ( let step = 0; step < 25; step++ ) {
			await page.keyboard.press( key );
			expect(
				await focusIsInMenu( page ),
				`after ${ step + 1 } ${ key }, focus is in the menu`
			).toBe( true );
		}
	}

	await page.keyboard.press( 'Escape' );
	await expect( page.locator( PHONE_MENU ) ).toBeHidden();
	await expect( button ).toBeFocused();

	await page.keyboard.press( 'Enter' );
	await expect( page.locator( PHONE_MENU ) ).toBeVisible();
	await page
		.locator(
			`${ PHONE_MENU } .wp-block-navigation-overlay-close, ${ HEADER } .is-menu-open .wp-block-navigation__responsive-container-close`
		)
		.first()
		.click();
	await expect( page.locator( PHONE_MENU ) ).toBeHidden();
	await expect( button ).toBeFocused();
} );

test( 'the brand and the close button stay at the top while a long menu scrolls inside itself', async ( {
	page,
} ) => {
	await openPhoneMenu( page, 375 );
	await page.setViewportSize( { width: 375, height: 320 } );
	const [ services, , company ] = groups( page );
	await services.trigger.click();
	await company.trigger.click();

	const container = page.locator(
		`${ HEADER } .wp-block-navigation__responsive-container.is-menu-open`
	);
	const scrolled = await container.evaluate( ( menu ) => {
		menu.scrollTop = menu.scrollHeight;
		return menu.scrollTop;
	} );
	expect( scrolled, 'the menu scrolls inside itself' ).toBeGreaterThan( 0 );
	expect( await sideways( page ) ).toBeLessThanOrEqual( 0 );

	const head = await page
		.locator( `${ PHONE_MENU } .corex-mobile-menu__head` )
		.boundingBox();
	const close = page
		.locator(
			`${ PHONE_MENU } .wp-block-navigation-overlay-close, ${ HEADER } .is-menu-open .wp-block-navigation__responsive-container-close`
		)
		.first();
	expect( head.y, 'the head is at the top of the window' ).toBeLessThan(
		head.height
	);
	expect( head.y ).toBeGreaterThanOrEqual( 0 );
	await expect( close ).toBeInViewport();
} );

test( 'a row that has the focus never stays behind the head, on a phone on its side', async ( {
	page,
} ) => {
	await openPhoneMenu( page, 375 );
	// Shorter than the rows, as a phone on its side is under a menu longer than this one.
	await page.setViewportSize( { width: 667, height: 200 } );

	const rows = page.locator(
		`${ PHONE_MENU } .corex-mobile-menu__nav .wp-block-navigation-item__content:visible`
	);
	const hidden = await rows.evaluateAll( ( links ) => {
		const menu = links[ 0 ].closest( '.is-menu-open' );
		const head = menu.querySelector( '.corex-mobile-menu__head' );

		return links.map( ( link ) => {
			// Where the row before it leaves the menu: this one is at the top, under the head.
			menu.scrollTop += link.getBoundingClientRect().top;
			link.focus();

			return Math.round(
				head.getBoundingClientRect().bottom -
					link.getBoundingClientRect().top
			);
		} );
	} );
	expect(
		await page
			.locator( `${ HEADER } .is-menu-open` )
			.first()
			.evaluate( ( menu ) => menu.scrollTop ),
		'the menu is longer than the window'
	).toBeGreaterThan( 0 );
	expect(
		Math.max( ...hidden ),
		`pixels of each row behind the head: ${ hidden.join( ', ' ) }`
	).toBeLessThanOrEqual( 0 );
} );

test( 'in Arabic the rows take the Arabic face', async ( {
	page,
	context,
	baseURL,
} ) => {
	await context.addCookies( [
		{ name: 'corex_e2e_locale', value: 'ar', url: baseURL },
	] );
	await openPhoneMenu( page, 375 );

	const faces = await page
		.locator(
			`${ PHONE_MENU } .corex-mobile-menu__nav .wp-block-navigation-item__content`
		)
		.first()
		.evaluate( ( row ) => {
			const probe = document.createElement( 'span' );
			probe.style.fontFamily = 'var(--wp--preset--font-family--arabic)';
			row.appendChild( probe );
			const read = {
				row: window.getComputedStyle( row ).fontFamily,
				arabic: window.getComputedStyle( probe ).fontFamily,
			};
			probe.remove();

			return read;
		} );
	expect( faces.row ).toBe( faces.arabic );
} );
