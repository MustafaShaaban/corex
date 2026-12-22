/**
 * Corex E2E: a phone menu part the Site Editor gave a menu still shows the header's menu (spec 137 slice 4b,
 * FR-024; DECISIONS #739, #741).
 *
 * DECISIONS #739 left a limit to measure: the Site Editor may give a phone menu part's Navigation block the
 * fallback menu's `ref` when the part is opened, so a save writes it in. Measured on CI's newest WordPress and on
 * 7.3-alpha under wp-env (2026-12-10): it does. So FR-024 replaces any `ref` on a `corex-mobile-menu__nav` block. This reads the `ref` the
 * Site Editor gives the shipped part, saves a phone menu part holding that `ref` (or another menu's, if it gives
 * none) under a header whose own menu is another, and proves the opened phone menu shows the header's menu.
 *
 * Everything is made through the REST API under a mark of this run and removed after it.
 *
 * ENVIRONMENT-GATED: needs the site at COREX_BASE_URL with the CoreX theme active.
 */
const fs = require( 'node:fs' );
const path = require( 'node:path' );
const { test, expect } = require( '@playwright/test' );

const { STORAGE_STATE } = require( './global-setup' );

const MARK = `cxphoneed${ ( Date.now() % 36 ** 4 ).toString( 36 ) }`;
const HEADER = '.e2e-phone-ref-header';
const made = { menus: [], parts: [], pages: [] };
const menus = {};

async function adminPage( browser ) {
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

async function publishMenu( session, label ) {
	const menu = await rest( session, 'POST', '/wp/v2/navigation', {
		title: `${ MARK } ${ label }`,
		status: 'publish',
		// Dated long ago, so neither is ever the newest menu: WordPress's fallback for the other specs' headers.
		date: '2001-01-01T00:00:00',
		content: `<!-- wp:navigation-link ${ JSON.stringify( { label, url: `/${ label.toLowerCase().replace( / /g, '-' ) }/`, kind: 'custom' } ) } /-->`,
	} );
	made.menus.push( menu.id );

	return menu.id;
}

/**
 * The theme's `mobile-menu` part as it ships, its Navigation block given a `ref` as a Site Editor save writes it.
 *
 * @param {number} ref The menu the part names.
 * @return {string} The part's content.
 */
function savedPhoneMenuPart( ref ) {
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
		/<!-- wp:navigation \{([^\n]*"corex-mobile-menu__nav"[^\n]*)\} \/-->/,
		( _, attributes ) =>
			`<!-- wp:navigation {"ref":${ ref },${ attributes }} /-->`
	);
}

test.beforeAll( async ( { browser } ) => {
	const session = await adminPage( browser );
	menus.header = await publishMenu( session, 'Header link' );
	menus.other = await publishMenu( session, 'Other link' );
	await session.context.close();
} );

test.afterAll( async ( { browser } ) => {
	const session = await adminPage( browser );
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
	for ( const id of made.menus ) {
		await rest( session, 'DELETE', `/wp/v2/navigation/${ id }?force=true` );
	}
	await session.context.close();
} );

test( "FR-024: a phone menu part saved with the Site Editor's ref still shows the header's menu", async ( {
	browser,
	page,
} ) => {
	const session = await adminPage( browser );
	await session.page.goto(
		'/wp-admin/site-editor.php?postType=wp_template_part&postId=corex%2F%2Fmobile-menu&canvas=edit'
	);
	await expect(
		session.page
			.frameLocator( 'iframe[name="editor-canvas"]' )
			.locator( '.corex-mobile-menu' )
	).toBeVisible( { timeout: 30000 } );
	// Wait for the Navigation block to resolve its fallback; a block given none reads null after 15s.
	const given = await session.page
		.waitForFunction(
			() => {
				const find = ( blocks ) => {
					for ( const block of blocks ) {
						if (
							block.name === 'core/navigation' &&
							( block.attributes.className ?? '' ).includes(
								'corex-mobile-menu__nav'
							)
						) {
							return block;
						}
						const inner = find( block.innerBlocks ?? [] );
						if ( inner ) {
							return inner;
						}
					}

					return null;
				};

				return (
					find(
						window.wp.data.select( 'core/block-editor' ).getBlocks()
					)?.attributes.ref ?? null
				);
			},
			null,
			{ timeout: 15000 }
		)
		.then( ( handle ) => handle.jsonValue() )
		.catch( () => null );
	test.info().annotations.push( {
		type: 'measured',
		description: `the Site Editor gave the phone menu's Navigation block ref ${ given }`,
	} );
	const saved = given && given !== menus.header ? given : menus.other;

	const part = await rest( session, 'POST', '/wp/v2/template-parts', {
		slug: `${ MARK }-phone`,
		title: `${ MARK } phone menu`,
		area: 'navigation-overlay',
		content: savedPhoneMenuPart( saved ),
	} );
	made.parts.push( part.id );
	const header = await rest( session, 'POST', '/wp/v2/pages', {
		title: `${ MARK } phone ref header`,
		status: 'publish',
		content: `<!-- wp:group {"tagName":"header","className":"corex-header e2e-phone-ref-header"} --><header class="wp-block-group corex-header e2e-phone-ref-header"><!-- wp:navigation ${ JSON.stringify( { ref: menus.header, overlayMenu: 'mobile', overlay: `${ MARK }-phone`, className: 'corex-header__nav' } ) } /--></header><!-- /wp:group -->`,
	} );
	made.pages.push( header.id );
	await session.context.close();

	await page.setViewportSize( { width: 375, height: 800 } );
	await page.goto( new URL( header.link ).pathname );
	await page
		.locator(
			`${ HEADER } .wp-block-navigation__responsive-container-open`
		)
		.click();
	const phoneMenu = page.locator(
		`${ HEADER } .is-menu-open .corex-mobile-menu`
	);
	await expect( phoneMenu ).toBeVisible();
	await expect(
		phoneMenu.getByRole( 'link', { name: 'Header link', exact: true } )
	).toBeVisible();
	await expect(
		phoneMenu.getByRole( 'link', { name: 'Other link', exact: true } )
	).toHaveCount( 0 );
} );
