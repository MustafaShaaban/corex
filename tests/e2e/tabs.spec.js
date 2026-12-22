/**
 * Spec 136, slice 6a (User Story 5 criteria 1 to 8; FR-033, FR-034, FR-039): the tabs as a browser
 * draws them, TC-BLK-01-01 to 07 as far as one site reaches (07 on Perego's database is the owner's).
 *
 * A published page holds two tabs blocks: the first with "Overview", "Pricing" (two pricing plans in
 * columns) and "FAQ" (an accordion); the second with two tabs of its own. A second page holds tabs
 * saved before this slice (their labels and text in `tabs`, a self-closing block). One draft holds
 * the same old tabs for the editor, another the first page's two blocks.
 *
 * - TC-BLK-01-01: each panel shows its blocks, on the page and in the editor;
 * - TC-BLK-01-02: Chromium's own accessibility tree (read over CDP) holds one tab list per block,
 *   three tabs with the first selected, each tab panel named by its tab, and no radio button;
 * - TC-BLK-01-03: Right, Right, Home, End move focus and selection to the second, third, first and
 *   third tab; in Arabic, right to left, Left moves forward; Tab moves from the tab into its panel;
 * - TC-BLK-01-04: the page opened with `#pricing` shows Pricing; choosing FAQ makes the address
 *   `#faq`; Back leaves the page;
 * - TC-BLK-01-05: at 375px the tabs are an accordion with the same content, one section open;
 * - TC-BLK-01-06: with scripts off every panel is shown under its title, in order;
 * - criterion 7: the two blocks work apart;
 * - TC-BLK-01-07: the old tabs keep their labels and text, as radio inputs, and load no view script;
 *   in the editor they show WordPress's Notice and a Convert button, stay as they are untouched,
 *   and become tab blocks when Convert is pressed.
 *
 * The spec makes the pages and the drafts and removes them. ENVIRONMENT-GATED: needs the site at
 * COREX_BASE_URL.
 */
const { test, expect } = require( '@playwright/test' );

const { STORAGE_STATE } = require( './global-setup' );

const VISITOR = { cookies: [], origins: [] };
const DESKTOP = { width: 1280, height: 900 };
const PHONE = { width: 375, height: 800 };

const comment = ( name, attributes ) =>
	`wp:${ name }${ attributes ? ` ${ JSON.stringify( attributes ) }` : '' }`;
const block = ( name, attributes, inner ) =>
	`<!-- ${ comment( name, attributes ) } -->${ inner }<!-- /wp:${ name } -->`;
const paragraph = ( text ) => block( 'paragraph', null, `<p>${ text }</p>` );
const tab = ( label, fragment, panel ) =>
	block( 'corex/tab', { label, fragment }, panel );

const PRICING = block(
	'columns',
	null,
	`<div class="wp-block-columns">${ [ 'Starter', 'Team' ]
		.map( ( plan ) =>
			block(
				'column',
				null,
				`<div class="wp-block-column"><!-- ${ comment(
					'corex/pricing',
					{
						plan,
						price: '10',
					}
				) } /--></div>`
			)
		)
		.join( '' ) }</div>`
);

const FAQ = block(
	'corex/accordion',
	null,
	block(
		'corex/accordion-item',
		{ question: 'Can I cancel?' },
		paragraph( 'Yes, at any time.' )
	)
);

const PAGE = [
	block(
		'corex/tabs',
		{ className: 'cx136-tabs' },
		tab( 'Overview', 'overview', paragraph( 'What the plan includes.' ) ) +
			tab( 'Pricing', 'pricing', PRICING ) +
			tab( 'FAQ', 'faq', FAQ )
	),
	block(
		'corex/tabs',
		{ className: 'cx136-second' },
		tab( 'Monthly', 'monthly', paragraph( 'Billed each month.' ) ) +
			tab( 'Yearly', 'yearly', paragraph( 'Billed once a year.' ) )
	),
].join( '' );

/** Tabs as a page saved before this slice holds them. */
const OLD = `<!-- wp:corex/tabs ${ JSON.stringify( {
	tabs: [
		{
			label: 'Overview',
			content: 'Intro with <strong>bold</strong> text.',
		},
		{ label: 'Details', content: 'More text.' },
	],
} ) } /-->`;

const made = { page: null, old: null, draft: null, saved: null };

async function adminSession( browser ) {
	// The test beside it may run with scripts off; this session reads the REST nonce, so it keeps them.
	const context = await browser.newContext( {
		storageState: STORAGE_STATE,
		javaScriptEnabled: true,
	} );
	const page = await context.newPage();
	await page.goto( '/wp-admin/' );
	const { nonce, root } = await page.evaluate( () => window.wpApiSettings );
	// WordPress's own address for a route: `/wp-json/` or, under plain permalinks, `?rest_route=`.
	const route = ( path, query = '' ) =>
		`${ root }${ path }${ query && ( root.includes( '?' ) ? '&' : '?' ) }${ query }`;

	return { context, page, nonce, route };
}

test.beforeAll( async ( { browser } ) => {
	const { context, page, nonce, route } = await adminSession( browser );
	const create = async ( type, data ) =>
		(
			await page.request.post( route( `wp/v2/${ type }` ), {
				headers: { 'X-WP-Nonce': nonce },
				data,
			} )
		).json();
	made.page = await create( 'pages', {
		title: 'cx136-tabs',
		status: 'publish',
		content: PAGE,
	} );
	made.old = await create( 'pages', {
		title: 'cx136-tabs-old',
		status: 'publish',
		content: OLD,
	} );
	made.draft = await create( 'posts', {
		title: 'cx136 old tabs in the editor',
		status: 'draft',
		content: OLD,
	} );
	made.saved = await create( 'posts', {
		title: 'cx136 new tabs in the editor',
		status: 'draft',
		content: PAGE,
	} );
	await context.close();
} );

test.afterAll( async ( { browser } ) => {
	const { context, page, nonce, route } = await adminSession( browser );
	for ( const [ type, entry ] of [
		[ 'pages', made.page ],
		[ 'pages', made.old ],
		[ 'posts', made.draft ],
		[ 'posts', made.saved ],
	] ) {
		if ( entry?.id ) {
			await page.request.delete(
				route( `wp/v2/${ type }/${ entry.id }`, 'force=true' ),
				{ headers: { 'X-WP-Nonce': nonce } }
			);
		}
	}
	await context.close();
} );

/**
 * A visitor's page, in English or in Arabic (right to left).
 *
 * @param {import('@playwright/test').Browser} browser            The browser.
 * @param {Object}                             options
 * @param {string}                             options.url        The page.
 * @param {boolean}                            [options.scripts]  Whether scripts run.
 * @param {boolean}                            [options.arabic]   Whether the request is in Arabic.
 * @param {string}                             [options.baseURL]  The site, for the locale cookie.
 * @param {Object}                             [options.viewport] The window's size.
 * @return {Promise<{context: import('@playwright/test').BrowserContext, page: import('@playwright/test').Page}>} The page, loaded.
 */
async function visit(
	browser,
	{ url, scripts = true, arabic = false, baseURL, viewport = DESKTOP }
) {
	const context = await browser.newContext( {
		storageState: VISITOR,
		javaScriptEnabled: scripts,
		viewport,
	} );
	if ( arabic ) {
		await context.addCookies( [
			{ name: 'corex_e2e_locale', value: 'ar', url: baseURL },
		] );
	}
	const page = await context.newPage();
	await page.goto( url );

	return { context, page };
}

/**
 * Chromium's own accessibility tree for the page: every node, the ignored ones too.
 *
 * @param {import('@playwright/test').Page} page The page.
 * @return {Promise<Array<Object>>} Its nodes.
 */
async function accessibilityTree( page ) {
	const cdp = await page.context().newCDPSession( page );
	await cdp.send( 'Accessibility.enable' );
	const { nodes } = await cdp.send( 'Accessibility.getFullAXTree' );
	await cdp.detach();

	return nodes;
}

const propertyOf = ( node, name ) =>
	node.properties?.find( ( property ) => property.name === name )?.value
		?.value;

/**
 * @param {import('@playwright/test').Locator} root A tabs block.
 * @return {Promise<Array<boolean>>} Whether each of its panels is shown.
 */
const shownPanels = ( root ) =>
	root
		.locator( ':scope > .corex-tabs__section > .corex-tabs__panel' )
		.evaluateAll( ( panels ) =>
			panels.map( ( panel ) => panel.checkVisibility() )
		);

test( 'TC-BLK-01-01: each panel shows its blocks on the page', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, { url: made.page.link } );
	const tabs = page.locator( '.cx136-tabs' );
	const tablist = tabs.getByRole( 'tablist' );

	await expect( tabs ).toContainText( 'What the plan includes.' );
	await tablist.getByRole( 'tab', { name: 'Pricing' } ).click();
	await expect( tabs.locator( '#pricing .corex-pricing' ) ).toHaveCount( 2 );
	await expect( tabs.locator( '#pricing' ) ).toContainText( 'Starter' );
	await expect( tabs.locator( '#pricing' ) ).toBeVisible();
	await tablist.getByRole( 'tab', { name: 'FAQ' } ).click();
	await tabs.locator( '#faq summary' ).click();
	await expect( tabs.locator( '#faq .corex-accordion__content' ) ).toHaveText(
		'Yes, at any time.'
	);
	await context.close();
} );

test( 'TC-BLK-01-02: one tab list, three tabs with the first selected, each panel named by its tab, no radio button', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, { url: made.page.link } );
	await expect(
		page.locator( '.cx136-tabs [role="tablist"]' )
	).toBeVisible();
	const nodes = await accessibilityTree( page );
	const visible = nodes.filter( ( node ) => ! node.ignored );
	const roleOf = ( node ) => node.role?.value;
	const nameOf = ( node ) => node.name?.value;
	const tabs = visible.filter( ( node ) => roleOf( node ) === 'tab' );
	const panels = visible.filter( ( node ) => roleOf( node ) === 'tabpanel' );

	// One list per block: this page has two blocks, of three tabs and two.
	expect(
		visible.filter( ( node ) => roleOf( node ) === 'tablist' )
	).toHaveLength( 2 );
	expect( tabs.map( nameOf ) ).toEqual( [
		'Overview',
		'Pricing',
		'FAQ',
		'Monthly',
		'Yearly',
	] );
	expect(
		tabs.slice( 0, 3 ).map( ( node ) => propertyOf( node, 'selected' ) )
	).toEqual( [ true, false, false ] );
	// The panels shown, one per block, each named by its selected tab.
	expect( panels.map( nameOf ) ).toEqual( [ 'Overview', 'Monthly' ] );
	expect(
		visible.filter( ( node ) => roleOf( node ) === 'radio' )
	).toHaveLength( 0 );
	await context.close();
} );

for ( const arabic of [ false, true ] ) {
	const language = arabic ? 'in Arabic, right to left' : 'in English';

	test( `TC-BLK-01-03: Right, Right, Home, End move focus and selection, ${ language }`, async ( {
		browser,
		baseURL,
	} ) => {
		const { context, page } = await visit( browser, {
			url: made.page.link,
			arabic,
			baseURL,
		} );
		expect(
			await page
				.locator( 'html' )
				.evaluate(
					( html ) => window.getComputedStyle( html ).direction
				)
		).toBe( arabic ? 'rtl' : 'ltr' );
		const tabs = page.locator( '.cx136-tabs [role="tab"]' );
		const forward = arabic ? 'ArrowLeft' : 'ArrowRight';
		const steps = [];

		await tabs.first().focus();
		for ( const key of [ forward, forward, 'Home', 'End' ] ) {
			await page.keyboard.press( key );
			steps.push(
				await tabs.evaluateAll( ( all ) => [
					all.indexOf( all[ 0 ].ownerDocument.activeElement ),
					all.findIndex(
						( one ) =>
							one.getAttribute( 'aria-selected' ) === 'true'
					),
				] )
			);
		}

		expect( steps ).toEqual( [
			[ 1, 1 ],
			[ 2, 2 ],
			[ 0, 0 ],
			[ 2, 2 ],
		] );
		// Tab moves from the selected tab into its panel, which holds nothing to focus.
		await page.keyboard.press( 'Home' );
		await page.keyboard.press( 'Tab' );
		await expect( page.locator( '.cx136-tabs #overview' ) ).toBeFocused();
		await context.close();
	} );
}

test( 'TC-BLK-01-04: a fragment opens its tab; choosing a tab replaces the address; Back leaves the page', async ( {
	browser,
} ) => {
	const context = await browser.newContext( {
		storageState: VISITOR,
		viewport: DESKTOP,
	} );
	const page = await context.newPage();
	await page.goto( '/' );
	const home = page.url();
	await page.goto( `${ made.page.link }#pricing` );
	const tabs = page.locator( '.cx136-tabs' );

	await expect(
		tabs.getByRole( 'tab', { name: 'Pricing' } )
	).toHaveAttribute( 'aria-selected', 'true' );
	expect( await shownPanels( tabs ) ).toEqual( [ false, true, false ] );

	const steps = await page.evaluate( () => window.history.length );
	await tabs.getByRole( 'tab', { name: 'FAQ' } ).click();
	await expect( page ).toHaveURL( /#faq$/ );
	expect( await page.evaluate( () => window.history.length ) ).toBe( steps );

	await page.goBack();
	await expect( page ).toHaveURL( home );
	await context.close();
} );

test( 'TC-BLK-01-05: at 375px the tabs are an accordion with the same content, one section open', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, {
		url: made.page.link,
		viewport: PHONE,
	} );
	const tabs = page.locator( '.cx136-tabs' );
	const toggles = tabs.locator(
		':scope > .corex-tabs__section > .corex-tabs__title > button'
	);

	await expect( tabs.locator( '[role="tablist"]' ) ).toBeHidden();
	await expect( toggles ).toHaveText( [ 'Overview', 'Pricing', 'FAQ' ] );
	await expect( toggles.first() ).toHaveAttribute( 'aria-expanded', 'true' );
	expect( await shownPanels( tabs ) ).toEqual( [ true, false, false ] );

	await toggles.nth( 1 ).click();
	expect( await shownPanels( tabs ) ).toEqual( [ false, true, false ] );
	await expect( tabs.locator( '#pricing' ) ).toContainText( 'Starter' );
	await expect( toggles.first() ).toHaveAttribute( 'aria-expanded', 'false' );

	// The accordion block's rows: its surface, and its chevron pointing down on the open one once
	// its turn (the accordion's transition) has ended, and forward on a closed one.
	await expect(
		tabs.locator( '.corex-tabs__section.corex-accordion__item' )
	).toHaveCount( 3 );
	const turnOf = ( index ) =>
		toggles
			.nth( index )
			.locator( '.corex-accordion__icon' )
			.evaluate( ( icon ) => window.getComputedStyle( icon ).transform );
	await expect.poll( () => turnOf( 1 ) ).toBe( 'none' );
	await expect.poll( () => turnOf( 0 ) ).not.toBe( 'none' );

	// Widening keeps the chosen section open, as its tab.
	await page.setViewportSize( DESKTOP );
	await expect(
		tabs.getByRole( 'tab', { name: 'Pricing' } )
	).toHaveAttribute( 'aria-selected', 'true' );
	await context.close();
} );

test( 'TC-BLK-01-06: with scripts off, every panel is shown under its title, in order', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, {
		url: made.page.link,
		scripts: false,
	} );
	const tabs = page.locator( '.cx136-tabs' );

	await expect(
		tabs.locator( ':scope > .corex-tabs__section > .corex-tabs__title' )
	).toHaveText( [ 'Overview', 'Pricing', 'FAQ' ] );
	expect( await shownPanels( tabs ) ).toEqual( [ true, true, true ] );
	await expect( tabs.locator( 'input' ) ).toHaveCount( 0 );
	// Each panel sits under its own title.
	const tops = await tabs
		.locator(
			':scope > .corex-tabs__section > .corex-tabs__title, :scope > .corex-tabs__section > .corex-tabs__panel'
		)
		.evaluateAll( ( all ) =>
			all.map( ( element ) => element.getBoundingClientRect().top )
		);
	expect( tops ).toEqual( [ ...tops ].sort( ( a, b ) => a - b ) );
	await context.close();
} );

test( 'criterion 7: two tabs blocks on one page work apart', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, { url: made.page.link } );
	const first = page.locator( '.cx136-tabs' );
	const second = page.locator( '.cx136-second' );

	await second.getByRole( 'tab', { name: 'Yearly' } ).click();
	expect( await shownPanels( first ) ).toEqual( [ true, false, false ] );
	expect( await shownPanels( second ) ).toEqual( [ false, true ] );
	await context.close();
} );

test( 'TC-BLK-01-07: tabs saved before the change keep their labels and text, as before, with no script', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, { url: made.old.link } );
	const tabs = page.locator( '.corex-tabs' );

	await expect( tabs.locator( 'input[type="radio"]' ) ).toHaveCount( 2 );
	await expect( tabs.locator( '.corex-tabs__label' ) ).toHaveText( [
		'Overview',
		'Details',
	] );
	await expect( tabs.locator( '.corex-tabs__panel' ).first() ).toHaveText(
		'Intro with bold text.'
	);
	await tabs.locator( '.corex-tabs__label', { hasText: 'Details' } ).click();
	await expect( tabs.locator( '.corex-tabs__panel' ).nth( 1 ) ).toBeVisible();
	await expect( tabs.locator( '.corex-tabs__panel' ).first() ).toBeHidden();
	await expect( tabs.locator( '[role="tablist"]' ) ).toHaveCount( 0 );
	expect(
		await page.evaluate( () =>
			performance
				.getEntriesByType( 'resource' )
				.some( ( entry ) => /\/tabs\/view\.js/.test( entry.name ) )
		)
	).toBe( false );
	await context.close();
} );

/**
 * Opens a draft in the editor and waits for its tabs.
 *
 * @param {import('@playwright/test').Page} page The admin's page.
 * @param {number}                          id   The draft.
 * @return {Promise<import('@playwright/test').FrameLocator>} The editor's canvas.
 */
async function openInEditor( page, id ) {
	await page.setViewportSize( DESKTOP );
	await page.goto( `/wp-admin/post.php?post=${ id }&action=edit` );
	const canvas = page.frameLocator( 'iframe[name="editor-canvas"]' );
	await expect(
		canvas.locator( '.wp-block-corex-tabs' ).first()
	).toBeVisible( { timeout: 45_000 } );
	await page.evaluate( () =>
		window.wp.data
			.dispatch( 'core/preferences' )
			.set( 'core/edit-post', 'welcomeGuide', false )
	);

	return canvas;
}

test( 'TC-BLK-01-01, FR-033: in the editor each tab is drawn in place, its label typed where it stands, its blocks inside it', async ( {
	page,
} ) => {
	const canvas = await openInEditor( page, made.saved.id );
	const tabs = canvas.locator( '.cx136-tabs' );

	await expect( canvas.locator( '.block-editor-warning' ) ).toHaveCount( 0 );
	await expect(
		tabs.locator( '.corex-tabs__section .corex-tabs__title' )
	).toHaveText( [ 'Overview', 'Pricing', 'FAQ' ] );
	const panels = tabs.locator( '.corex-tabs__section > .corex-tabs__panel' );
	await expect( panels.nth( 1 ) ).toContainText( 'Starter' );
	await expect(
		panels.nth( 2 ).locator( '.corex-accordion__question' )
	).toHaveText( 'Can I cancel?' );
	expect(
		await page.evaluate( () =>
			window.wp.data.select( 'core/editor' ).isEditedPostDirty()
		)
	).toBe( false );

	// A label is typed in place; the fragment it was saved with is kept.
	await tabs.locator( '.corex-tabs__title' ).first().click();
	await page.keyboard.press( 'End' );
	await page.keyboard.type( ' today' );
	const first = await page.evaluate(
		() =>
			window.wp.data.select( 'core/block-editor' ).getBlocks()[ 0 ]
				.innerBlocks[ 0 ].attributes
	);
	expect( first ).toMatchObject( {
		label: 'Overview today',
		fragment: 'overview',
	} );
} );

test( 'FR-039: old tabs in the editor show a Notice and Convert, stay as they are untouched, and Convert makes tab blocks', async ( {
	page,
} ) => {
	const canvas = await openInEditor( page, made.draft.id );
	const shape = () =>
		page.evaluate( () => {
			const [ root ] = window.wp.data
				.select( 'core/block-editor' )
				.getBlocks();

			return {
				tabs: root.attributes.tabs.length,
				inner: root.innerBlocks.map( ( child ) => [
					child.name,
					String( child.attributes.label ),
					child.attributes.fragment,
					child.innerBlocks.map( ( one ) =>
						String( one.attributes.content )
					),
				] ),
			};
		} );

	const notice = canvas.locator( '.wp-block-corex-tabs .components-notice' );
	await expect( notice ).toContainText( 'saved before' );
	expect( await shape() ).toEqual( { tabs: 2, inner: [] } );
	expect(
		await page.evaluate( () =>
			window.wp.data.select( 'core/editor' ).isEditedPostDirty()
		)
	).toBe( false );
	// What the editor would save untouched: the old shape, as it was.
	const untouched = await page.evaluate( () =>
		window.wp.data.select( 'core/editor' ).getEditedPostContent()
	);
	expect( untouched ).toContain( '"tabs":[' );
	expect( untouched ).not.toContain( 'wp:corex/tab ' );

	await notice.getByRole( 'button', { name: 'Convert' } ).click();
	expect( await shape() ).toEqual( {
		tabs: 0,
		inner: [
			[
				'corex/tab',
				'Overview',
				'overview',
				[ 'Intro with <strong>bold</strong> text.' ],
			],
			[ 'corex/tab', 'Details', 'details', [ 'More text.' ] ],
		],
	} );
	await expect( canvas.locator( '.components-notice' ) ).toHaveCount( 0 );
} );
