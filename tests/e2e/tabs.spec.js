/**
 * Spec 136, slices 6a, 6b, 11a and 11b (User Story 5; FR-033 to FR-035, FR-039, FR-045 to FR-047): the tabs as a browser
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
 * Criterion 9, "Advance by itself" (FR-035, design D-1), on a page of its own with Playwright's clock
 * stopped and moved by the test, so nothing waits: it advances and wraps; Pause and Play; the pointer
 * and the focus hold it; a person choosing a tab stops it; the address and the history stay as they
 * were; none of it under reduced motion, at 375px or with scripts off; its words, its side and its mark
 * in Arabic; and the row's sizes and colours, in both themes, against the drawing's numbers.
 *
 * Criterion 11, tabs kept as tabs on a phone (FR-046, design D-5), on a page of its own at 375px and
 * 320px, in English and in Arabic: the roles, the keys and the touch; what the drawing gives numbers
 * for; the fade, read from the pixels, in both themes; the chosen tab in view however the block comes to
 * be shown; and under a child of the CoreX theme that gives the whole line a ground and no fade
 * (`corex-e2e-tabs-child`).
 *
 * Criterion 10, the tab set to open when the page loads (FR-045), on a page of its own, at 1280px and at
 * 375px, in English and in Arabic: it opens in place of the first with nothing else on the page moved; an
 * address wins over it; it holds across the breakpoint, as tabs on a phone, for tabs that advance and in a
 * list that does not fit; and in the editor turning it on for one tab turns it off for the others, in one
 * undo step.
 *
 * The room the tabs keep until their script arrives (FR-034a, gap G-077), on a page of its own, with the script
 * held back, refused, or late, at 1280px and at 375px, in English and in Arabic: only the tab that opens takes room,
 * and nothing on the page moves when the script comes; the tab an address names; every panel again when it never
 * comes, and on paper; and no such rule on a page of old tabs.
 *
 * The spec makes the pages and the drafts and removes them. ENVIRONMENT-GATED: needs the site at
 * COREX_BASE_URL.
 */
const { test, expect } = require( '@playwright/test' );

const { STORAGE_STATE } = require( './global-setup' );
const { contrast } = require( './helpers' );
const { MODES, settle, showDarkVariation } = require( './theme-colours' );

const VISITOR = { cookies: [], origins: [] };
const DESKTOP = { width: 1280, height: 900 };
const PHONE = { width: 375, height: 800 };

const comment = ( name, attributes ) =>
	`wp:${ name }${ attributes ? ` ${ JSON.stringify( attributes ) }` : '' }`;
const block = ( name, attributes, inner ) =>
	`<!-- ${ comment( name, attributes ) } -->${ inner }<!-- /wp:${ name } -->`;
const paragraph = ( text ) => block( 'paragraph', null, `<p>${ text }</p>` );
const tab = ( label, fragment, panel, attributes = {} ) =>
	block( 'corex/tab', { label, fragment, ...attributes }, panel );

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

/** Tabs that advance every 5 seconds; tabs that do not; and advancing tabs that do not fit their row. */
const SECONDS = 5;
const PROJECT_TABS =
	tab( 'Plan', 'plan', paragraph( 'What it is for, and what it costs.' ) ) +
	tab(
		'Design',
		'design',
		paragraph( 'Every screen, before any code. <a href="/">See one</a>' )
	) +
	tab( 'Build', 'build', paragraph( 'A slice at a time.' ) );

/** The grounds a tabs block may stand on where brass on it would not show: by class, its blocks. */
const GROUNDS = {
	'cx136-dark': [ 'is-style-corex-band-dark', {} ],
	'cx136-brass': [ 'is-style-corex-band-brass', {} ],
	'cx136-colour': [
		'cx136-plain',
		{ style: { color: { text: '#7a1f1f', background: '#fdf0e6' } } },
	],
};
const onGrounds = Object.entries( GROUNDS ).map(
	( [ name, [ className, attributes ] ] ) =>
		block(
			'group',
			{ className },
			`<div class="wp-block-group ${ className }">${ block(
				'corex/tabs',
				{ className: name, ...attributes },
				PROJECT_TABS.replaceAll(
					'"fragment":"',
					`"fragment":"${ name }-`
				)
			) }</div>`
		)
);
const ADVANCE = [
	paragraph( '<a class="cx136-link" href="#design">To the design</a>' ),
	block(
		'corex/tabs',
		{ className: 'cx136-advance', advance: true, seconds: SECONDS },
		PROJECT_TABS
	),
	block(
		'corex/tabs',
		{ className: 'cx136-still' },
		PROJECT_TABS.replaceAll( '"fragment":"', '"fragment":"still-' )
	),
	block(
		'corex/tabs',
		{ className: 'cx136-many', advance: true, seconds: SECONDS },
		Array.from( { length: 14 }, ( _, index ) =>
			tab(
				`A tab with a name ${ index + 1 }`,
				`many-${ index + 1 }`,
				paragraph( 'Text.' )
			)
		).join( '' )
	),
	...onGrounds,
	block(
		'corex/tabs',
		{ className: 'cx136-frame', advance: true, seconds: SECONDS },
		tab(
			'Video',
			'video',
			block(
				'html',
				null,
				'<iframe class="cx136-player" title="A player" src="/?cx136-player" width="280" height="200"></iframe>'
			)
		) + tab( 'Notes', 'notes', paragraph( 'Text.' ) )
	),
	block(
		'corex/tabs',
		{
			className: 'cx136-full',
			align: 'full',
			advance: true,
			seconds: SECONDS,
		},
		PROJECT_TABS.replaceAll( '"fragment":"', '"fragment":"full-' )
	),
	block(
		'corex/tabs',
		{
			className: 'cx136-own-padding',
			align: 'full',
			backgroundColor: 'surface-alt',
			style: { spacing: { padding: { left: '7px', right: '7px' } } },
		},
		PROJECT_TABS.replaceAll( '"fragment":"', '"fragment":"own-' )
	),
	block(
		'corex/tabs',
		{ className: 'cx136-wide-tab', advance: true, seconds: SECONDS },
		tab( 'Short', 'wide-short', paragraph( 'Text.' ) ) +
			tab(
				'A tab with a name longer than any row could show at once '.repeat(
					4
				),
				'wide-long',
				paragraph( 'Text.' )
			) +
			tab( 'After', 'wide-after', paragraph( 'Text.' ) )
	),
	`<!-- wp:html --><details class="cx136-details"><summary>Tabs in a closed answer</summary><!-- /wp:html -->${ block(
		'corex/tabs',
		{ className: 'cx136-closed', advance: true, seconds: SECONDS },
		PROJECT_TABS.replaceAll( '"fragment":"', '"fragment":"closed-' )
	) }<!-- wp:html --></details><!-- /wp:html -->`,
].join( '' );

/** Tabs an editor kept as tabs on a phone: seven short labels, one of 61 letters among four, and one alone. */
const LONG_LABEL =
	'Everything the plan includes, what it costs and how to change';
const PHONE_LABELS = {
	short: [
		'Plan',
		'Design',
		'Build',
		'Launch',
		'Support',
		'Prices',
		'Contact',
	],
	long: [ 'Plan', LONG_LABEL, 'Prices', 'Contact' ],
	arabic: [
		'سعر',
		'التصميم',
		'البناء والتطوير',
		'الإطلاق',
		'الدعم',
		'الأسعار',
		'اتصل بنا',
	],
	one: [ 'Plan' ],
};
const phoneTabs = ( name, labels, attributes = {}, first = '' ) =>
	block(
		'corex/tabs',
		{ className: `cx136-${ name }`, phone: 'tabs', ...attributes },
		labels
			.map( ( label, index ) =>
				tab(
					label,
					`${ name }-${ index + 1 }`,
					index === 0 && first ? first : paragraph( `${ label }.` )
				)
			)
			.join( '' )
	);
const KEPT = [
	phoneTabs( 'short', PHONE_LABELS.short ),
	phoneTabs( 'long', PHONE_LABELS.long ),
	phoneTabs( 'arabic', PHONE_LABELS.arabic ),
	phoneTabs( 'one', PHONE_LABELS.one ),
	phoneTabs( 'moving', PHONE_LABELS.short, {
		advance: true,
		seconds: SECONDS,
	} ),
	// The same tabs with the accordion, the default, for what the wide page must keep.
	phoneTabs( 'folded', PHONE_LABELS.short, { phone: 'accordion' } ),
	block(
		'group',
		{ layout: { type: 'flex', orientation: 'vertical' } },
		`<div class="wp-block-group">${ phoneTabs(
			'stacked',
			PHONE_LABELS.short
		) }</div>`
	),
	// Places that start closed: a tab not chosen, an answer, a dialog.
	phoneTabs(
		'around',
		[ 'Outer', 'Holder' ],
		{},
		phoneTabs( 'inside', PHONE_LABELS.short )
	),
	`<!-- wp:html --><details class="cx136-answer"><summary>An answer</summary><!-- /wp:html -->${ phoneTabs(
		'answered',
		PHONE_LABELS.short
	) }<!-- wp:html --></details><!-- /wp:html -->`,
	block(
		'corex/modal',
		{ title: 'A dialog', triggerLabel: 'Open the dialog' },
		phoneTabs( 'dialog', PHONE_LABELS.short )
	),
].join( '' );

/** Tabs with one set to open when the page loads, or several, as after a copy; and tabs beside them with none. */
const OPEN = { openByDefault: true };
const OPENING = [
	paragraph( '<a class="cx136-to-faq" href="#opens-faq">To the FAQ</a>' ),
	block(
		'corex/tabs',
		{ className: 'cx136-opens' },
		// A tab with no label prints nothing, so it opens nothing.
		tab( '', 'opens-none', paragraph( 'Nobody reads this.' ), OPEN ) +
			tab(
				'Overview',
				'opens-overview',
				paragraph( 'What the plan includes.' ) +
					block(
						'heading',
						{ level: 3 },
						'<h3 class="wp-block-heading" id="opens-inside">Inside</h3>'
					)
			) +
			tab( 'Pricing', 'opens-pricing', PRICING, OPEN ) +
			tab( 'FAQ', 'opens-faq', paragraph( 'Questions.' ), OPEN )
	),
	paragraph( 'After the tabs.' ),
	block(
		'corex/tabs',
		{ className: 'cx136-opens-first' },
		tab( 'One', 'opens-one', paragraph( 'One.' ) ) +
			tab( 'Two', 'opens-two', paragraph( 'Two.' ) )
	),
	block(
		'corex/tabs',
		{ className: 'cx136-opens-moving', advance: true, seconds: SECONDS },
		tab( 'Plan', 'opens-plan', paragraph( 'Plan.' ) ) +
			tab( 'Design', 'opens-design', paragraph( 'Design.' ), OPEN ) +
			tab( 'Build', 'opens-build', paragraph( 'Build.' ) )
	),
	block(
		'corex/tabs',
		{ className: 'cx136-opens-phone', phone: 'tabs' },
		PHONE_LABELS.short
			.map( ( label, index ) =>
				tab(
					label,
					`opens-phone-${ index + 1 }`,
					paragraph( `${ label }.` ),
					index === 5 ? OPEN : {}
				)
			)
			.join( '' )
	),
	// More tabs than a wide page's list can show, in a place that starts closed: a tab not chosen.
	block(
		'corex/tabs',
		{ className: 'cx136-opens-around' },
		tab( 'Outer', 'opens-outer', paragraph( 'Outer.' ) ) +
			tab(
				'Holder',
				'opens-holder',
				block(
					'corex/tabs',
					{ className: 'cx136-opens-many' },
					Array.from( { length: 24 }, ( _, index ) =>
						tab(
							`A tab with a name ${ index + 1 }`,
							`opens-many-${ index + 1 }`,
							paragraph( 'Text.' ),
							index === 19 ? OPEN : {}
						)
					).join( '' )
				)
			)
	),
].join( '' );

// Tabs as a visitor may meet them before the script: each kind, and a paragraph after it that must stay.
const waitingTabs = (
	name,
	labels,
	{ opens, ...attributes } = {},
	panels = []
) =>
	block(
		'corex/tabs',
		{ className: `cx136-waits cx136-waits-${ name }`, ...attributes },
		labels
			.map( ( label, index ) =>
				tab(
					label,
					`waits-${ name }-${ index + 1 }`,
					panels[ index ] ??
						paragraph(
							`${ label }. `.repeat( 40 * ( index + 1 ) )
						),
					opens === index ? OPEN : {}
				)
			)
			.join( '' )
	) + paragraph( `After ${ name }.` );
const WAITING = [
	waitingTabs( 'three', [ 'Plan', 'Design', 'Build' ] ),
	waitingTabs( 'arabic', PHONE_LABELS.arabic.slice( 0, 3 ) ),
	waitingTabs( 'opens', [ 'Plan', 'Design', 'Build' ], { opens: 1 } ),
	waitingTabs( 'long', [ 'Plan', LONG_LABEL, 'Build' ] ),
	waitingTabs( 'moving', [ 'Plan', 'Design', 'Build' ], {
		advance: true,
		seconds: 60,
	} ),
	waitingTabs( 'phone', PHONE_LABELS.long, { phone: 'tabs' } ),
	waitingTabs(
		'many',
		Array.from( { length: 24 }, ( _, index ) => `A tab ${ index + 1 }` )
	),
	waitingTabs( 'around', [ 'Outer', 'Holder' ], {}, [
		waitingTabs( 'inside', [ 'Plan', LONG_LABEL ] ),
	] ),
].join( '' );

const made = {
	waiting: null,
	opening: null,
	page: null,
	old: null,
	draft: null,
	saved: null,
	advance: null,
	kept: null,
};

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
	made.advance = await create( 'pages', {
		title: 'cx136-tabs-advance',
		status: 'publish',
		content: ADVANCE,
	} );
	made.kept = await create( 'pages', {
		title: 'cx136-tabs-phone',
		status: 'publish',
		content: KEPT,
	} );
	made.opening = await create( 'pages', {
		title: 'cx136-tabs-opening',
		status: 'publish',
		content: OPENING,
	} );
	made.waiting = await create( 'pages', {
		title: 'cx136-tabs-waiting',
		status: 'publish',
		content: WAITING,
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
		[ 'pages', made.advance ],
		[ 'pages', made.kept ],
		[ 'pages', made.opening ],
		[ 'pages', made.waiting ],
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
 * @param {string}                             [options.motion]   What the visitor asked of motion.
 * @param {boolean}                            [options.clock]    Whether time stands still until the test moves it.
 * @param {boolean}                            [options.touch]    Whether the screen takes a finger.
 * @param {number}                             [options.scale]    The screen's pixels to one of the page's.
 * @param {string}                             [options.child]    A child of the CoreX theme to draw the page under.
 * @return {Promise<{context: import('@playwright/test').BrowserContext, page: import('@playwright/test').Page}>} The page, loaded.
 */
async function visit(
	browser,
	{
		url,
		scripts = true,
		arabic = false,
		baseURL,
		viewport = DESKTOP,
		motion = 'no-preference',
		clock = false,
		touch = false,
		scale = 1,
		child = '',
	}
) {
	const context = await browser.newContext( {
		storageState: VISITOR,
		javaScriptEnabled: scripts,
		viewport,
		reducedMotion: motion,
		hasTouch: touch,
		deviceScaleFactor: scale,
	} );
	if ( child ) {
		await context.addCookies( [
			{ name: 'corex_e2e_child', value: child, url: baseURL },
		] );
	}
	if ( arabic ) {
		await context.addCookies( [
			{ name: 'corex_e2e_locale', value: 'ar', url: baseURL },
		] );
	}
	const page = await context.newPage();
	if ( clock ) {
		await page.clock.install( { time: 0 } );
		await page.clock.pauseAt( 1000 );
	}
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
 * A visitor on the page of advancing tabs, time standing still.
 *
 * @param {import('@playwright/test').Browser} browser   The browser.
 * @param {Object}                             [options] As `visit()`.
 * @return {Promise<Object>} The page, its tabs, their button, and ways to pass seconds and read the tab shown.
 */
async function visitAdvancing( browser, options = {} ) {
	const { context, page } = await visit( browser, {
		url: made.advance.link,
		clock: true,
		...options,
	} );
	const tabs = page.locator( '.cx136-advance' );

	return {
		context,
		page,
		tabs,
		button: tabs.locator( '.corex-play-pause' ),
		pass: ( seconds ) => page.clock.runFor( seconds * 1000 ),
		chosen: () =>
			tabs
				.locator( '[role="tab"]' )
				.evaluateAll( ( all ) =>
					all.findIndex(
						( one ) =>
							one.getAttribute( 'aria-selected' ) === 'true'
					)
				),
	};
}

test( 'FR-035: the tabs advance after the set seconds and wrap, the address, the history, the focus and the scroll as they were', async ( {
	browser,
} ) => {
	const { context, page, tabs, pass, chosen } =
		await visitAdvancing( browser );
	const place = () =>
		page.evaluate( () => [
			window.location.href,
			window.history.length,
			window.scrollY,
			document.querySelector( ':focus' )?.tagName,
		] );
	const before = await place();
	const seen = [ await chosen() ];
	for ( const seconds of [ SECONDS - 1, 1, SECONDS, SECONDS ] ) {
		await pass( seconds );
		seen.push( await chosen() );
	}

	expect( seen ).toEqual( [ 0, 0, 1, 2, 0 ] );
	expect( await shownPanels( tabs ) ).toEqual( [ true, false, false ] );
	expect( await place() ).toEqual( before );
	// The tabs beside them, not set to advance, have not moved, and have no button.
	await expect(
		page.locator( '.cx136-still [role="tab"]' ).first()
	).toHaveAttribute( 'aria-selected', 'true' );
	await expect(
		page.locator( '.cx136-still .corex-play-pause' )
	).toHaveCount( 0 );
	await context.close();
} );

test( 'FR-035: Pause stops them until Play, by keyboard, the focus staying on the button, which comes before the tabs', async ( {
	browser,
} ) => {
	const { context, page, tabs, button, pass, chosen } =
		await visitAdvancing( browser );

	await page.locator( '.cx136-link' ).focus();
	await page.keyboard.press( 'Tab' );
	await expect( button ).toBeFocused();
	await expect( button ).toHaveAccessibleName( 'Pause the tabs' );
	await expect( button ).toHaveText( 'Pause' );
	await page.keyboard.press( 'Enter' );
	await expect( button ).toBeFocused();
	await expect( button ).toHaveAccessibleName( 'Play the tabs' );
	await expect( button ).toHaveText( 'Play' );
	await pass( 60 );
	expect( await chosen() ).toBe( 0 );

	await page.keyboard.press( 'Space' );
	await expect( button ).toHaveText( 'Pause' );
	await pass( SECONDS - 1 );
	expect( await chosen() ).toBe( 0 );
	await pass( 1 );
	expect( await chosen() ).toBe( 1 );
	await expect( button ).toBeFocused();

	// Then the chosen tab, then the first thing in its panel.
	await page.keyboard.press( 'Tab' );
	await expect( tabs.getByRole( 'tab', { name: 'Design' } ) ).toBeFocused();
	await page.keyboard.press( 'Tab' );
	await expect( tabs.getByRole( 'link', { name: 'See one' } ) ).toBeFocused();
	await context.close();
} );

test( 'FR-035: the pointer and the focus inside hold them, the button still saying Pause; released, a full interval starts', async ( {
	browser,
} ) => {
	const { context, page, tabs, button, pass, chosen } =
		await visitAdvancing( browser );

	await pass( SECONDS - 1 );
	await tabs.locator( '#plan' ).hover();
	await pass( 60 );
	expect( await chosen() ).toBe( 0 );
	await expect( button ).toHaveText( 'Pause' );
	await page.mouse.move( 0, 0 );
	await pass( SECONDS - 1 );
	expect( await chosen() ).toBe( 0 );
	await pass( 1 );
	expect( await chosen() ).toBe( 1 );

	await tabs.getByRole( 'link', { name: 'See one' } ).focus();
	await pass( 60 );
	expect( await chosen() ).toBe( 1 );
	await expect( button ).toHaveText( 'Pause' );
	await page.locator( '.cx136-link' ).focus();
	await pass( SECONDS );
	expect( await chosen() ).toBe( 2 );
	await context.close();
} );

test( 'FR-035: the focus in an embedded frame holds them, though the page hears nothing of it; a full interval starts after it leaves', async ( {
	browser,
} ) => {
	const { context, page, pass } = await visitAdvancing( browser );
	const frameTabs = page.locator( '.cx136-frame' );
	const shown = () => shownPanels( frameTabs );
	const player = frameTabs.locator( '.cx136-player' );
	// A frame that holds the focus is the page's active element, and does not match `:focus`.
	const focused = () =>
		player.evaluate(
			( frame ) => frame.ownerDocument.activeElement === frame
		);

	await player.scrollIntoViewIfNeeded();
	for ( const leave of [
		() => page.locator( '.cx136-link' ).focus(),
		() => page.mouse.click( 2, 400 ),
	] ) {
		await player.contentFrame().locator( 'body a' ).first().focus();
		await expect.poll( focused ).toBe( true );
		await pass( 60 );
		expect( await shown() ).toEqual( [ true, false ] );
		await expect( frameTabs.locator( '.corex-play-pause' ) ).toHaveText(
			'Pause'
		);

		await leave();
		await expect.poll( focused ).toBe( false );
		await pass( SECONDS - 0.5 );
		expect( await shown() ).toEqual( [ true, false ] );
		await pass( 1 );
		expect( await shown() ).toEqual( [ false, true ] );
		// Back to the first tab, for the other way out.
		await pass( SECONDS );
		expect( await shown() ).toEqual( [ true, false ] );
	}
	await context.close();
} );

test( 'FR-035: tabs in a closed <details> wait, and start a full interval when it opens', async ( {
	browser,
} ) => {
	const { context, page, pass } = await visitAdvancing( browser );
	const chosen = () =>
		page
			.locator( '.cx136-closed [role="tab"]' )
			.evaluateAll( ( all ) =>
				all.findIndex(
					( one ) => one.getAttribute( 'aria-selected' ) === 'true'
				)
			);

	await pass( 60 );
	expect( await chosen() ).toBe( 0 );
	await page.locator( '.cx136-details > summary' ).click();
	await page.mouse.move( 0, 0 );
	await expect( page.locator( '.cx136-closed' ) ).toBeVisible();
	await pass( SECONDS - 1 );
	expect( await chosen() ).toBe( 0 );
	await pass( 1 );
	expect( await chosen() ).toBe( 1 );
	await context.close();
} );

test( 'FR-035: a person choosing a tab, or following a link to one, stops them; the button becomes Play', async ( {
	browser,
} ) => {
	const { context, page, tabs, button, pass, chosen } =
		await visitAdvancing( browser );

	await tabs.getByRole( 'tab', { name: 'Build' } ).click();
	await page.mouse.move( 0, 0 );
	await page.locator( '.cx136-link' ).focus();
	await expect( button ).toHaveText( 'Play' );
	await expect( page ).toHaveURL( /#build$/ );
	await pass( 60 );
	expect( await chosen() ).toBe( 2 );

	await button.click();
	await page.mouse.move( 0, 0 );
	await pass( SECONDS );
	expect( await chosen() ).toBe( 0 );
	await expect( page ).toHaveURL( /#build$/ );
	await page.locator( '.cx136-link' ).click();
	await expect( button ).toHaveText( 'Play' );
	expect( await chosen() ).toBe( 1 );

	// The same link once more: the address does not change, and the tab is opened all the same.
	await button.click();
	await page.mouse.move( 0, 0 );
	await pass( SECONDS );
	expect( await chosen() ).toBe( 2 );
	await page.locator( '.cx136-link' ).click();
	await expect( button ).toHaveText( 'Play' );
	expect( await chosen() ).toBe( 1 );

	await page.goto( 'about:blank' );
	await page.goto( `${ made.advance.link }#build` );
	expect( await chosen() ).toBe( 2 );
	await expect( button ).toHaveText( 'Play' );
	await context.close();
} );

test( 'FR-035: under reduced motion nothing advances and there is no button; the setting is followed while the page is open', async ( {
	browser,
} ) => {
	const { context, page, tabs, button, pass, chosen } = await visitAdvancing(
		browser,
		{ motion: 'reduce' }
	);

	await expect( tabs.getByRole( 'tablist' ) ).toBeVisible();
	await expect( button ).toHaveCount( 0 );
	await pass( 60 );
	expect( await chosen() ).toBe( 0 );

	await page.emulateMedia( { reducedMotion: 'no-preference' } );
	await expect( button ).toHaveText( 'Pause' );
	await pass( SECONDS );
	expect( await chosen() ).toBe( 1 );
	await page.emulateMedia( { reducedMotion: 'reduce' } );
	await expect( button ).toHaveCount( 0 );
	await context.close();
} );

test( 'FR-035: at 375px they are the accordion, still, with no button; widened, Pause, or Play when a person had stopped them', async ( {
	browser,
} ) => {
	const { context, page, tabs, button, pass, chosen } = await visitAdvancing(
		browser,
		{ viewport: PHONE }
	);

	await expect( button ).toHaveCount( 0 );
	await pass( 60 );
	expect( await shownPanels( tabs ) ).toEqual( [ true, false, false ] );
	expect(
		await page.evaluate( () => document.documentElement.scrollWidth )
	).toBe( PHONE.width );

	await page.setViewportSize( DESKTOP );
	await expect( button ).toHaveText( 'Pause' );
	await pass( SECONDS );
	expect( await chosen() ).toBe( 1 );

	await button.click();
	await page.setViewportSize( PHONE );
	await expect( button ).toHaveCount( 0 );
	await page.setViewportSize( DESKTOP );
	await expect( button ).toHaveText( 'Play' );
	await context.close();
} );

test( 'FR-035: with scripts off every panel is shown and there is no button', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, {
		url: made.advance.link,
		scripts: false,
	} );
	const tabs = page.locator( '.cx136-advance' );

	expect( await shownPanels( tabs ) ).toEqual( [ true, true, true ] );
	await expect( tabs.locator( 'button' ) ).toHaveCount( 0 );
	await context.close();
} );

/**
 * What design D-1 gives numbers for, read from the page.
 *
 * @param {import('@playwright/test').Locator} root A tabs block that is a tab list.
 * @return {Promise<Object>} Its boxes, from the block's start edge, and its styles.
 */
const measure = ( root ) =>
	root.evaluate( ( element ) => {
		const { getComputedStyle } = element.ownerDocument.defaultView;
		const rtl = getComputedStyle( element ).direction === 'rtl';
		const around = element.getBoundingClientRect();
		const boxOf = ( part ) => {
			const box = part.getBoundingClientRect();

			return {
				start: rtl ? around.right - box.right : box.left - around.left,
				end: rtl ? around.right - box.left : box.right - around.left,
				top: box.top - around.top,
				bottom: box.bottom - around.top,
				height: box.height,
				width: box.width,
			};
		};
		const styleOf = ( part ) => {
			const style = getComputedStyle( part );

			return {
				ground: style.backgroundColor,
				ink: style.color,
				edge: style.borderInlineStartColor,
				line: style.borderBlockEndColor,
				lineWidth: style.borderBlockEndWidth,
				face: style.fontFamily,
				size: style.fontSize,
				weight: style.fontWeight,
				padding: style.paddingInlineStart,
				gap: style.columnGap,
				radius: style.borderStartStartRadius,
				hairline: style.backgroundImage,
			};
		};
		const button = element.querySelector( '.corex-play-pause' );
		const list = element.querySelector( '[role="tablist"]' );
		const all = [ ...list.children ];
		const panel = element.querySelector(
			'.corex-tabs__section:not([hidden]) > .corex-tabs__panel'
		);

		return {
			width: around.width,
			scrolls: [
				list.scrollWidth > list.clientWidth,
				list.scrollHeight > list.clientHeight,
			],
			button: button && {
				...boxOf( button ),
				...styleOf( button ),
				icon: boxOf( button.querySelector( 'svg' ) ),
				turn: getComputedStyle( button.querySelector( 'svg' ) )
					.transform,
			},
			list: { ...boxOf( list ), ...styleOf( list ) },
			tabs: all.map( ( one ) => ( {
				...boxOf( one ),
				...styleOf( one ),
			} ) ),
			panel: { ...boxOf( panel ), ...styleOf( panel ) },
			text: boxOf( panel.firstElementChild ),
		};
	} );

for ( const [ mode, { preset: palette } ] of Object.entries( MODES ) ) {
	test( `D-1: the row, the button and the panel measure as drawn, ${ mode }`, async ( {
		browser,
	} ) => {
		// Time runs here, for the colours' transitions, and the pointer in the panel holds the tabs.
		const { context, page, tabs, button } = await visitAdvancing( browser, {
			clock: false,
		} );
		await tabs.locator( '#plan' ).hover();
		if ( mode === 'dark' ) {
			await showDarkVariation( page );
		}
		await settle( page );
		const {
			width,
			button: pause,
			list,
			tabs: all,
			panel,
			text,
			scrolls,
		} = await measure( tabs );
		const near = ( value, wanted ) =>
			expect( Math.abs( value - wanted ) ).toBeLessThan( 0.6 );

		// The button: 48px tall, 95px wide or more, 16px each side, a 20px mark, at the end of the row.
		near( pause.height, 48 );
		expect( pause.width ).toBeGreaterThanOrEqual( 95 );
		expect( pause ).toMatchObject( {
			padding: '16px',
			gap: '8px',
			radius: '10px',
			size: '16px',
			weight: '600',
			ground: palette[ 'surface-raised' ],
			ink: palette.ink,
			edge: palette.border,
		} );
		expect( pause.face ).toContain( 'Space Grotesk' );
		near( pause.icon.width, 20 );
		near( pause.end, width );
		// 24px from the list, its foot 8px above the tabs' line, the row 56px tall.
		near( pause.start - list.end, 24 );
		near( all[ 0 ].bottom - pause.bottom, 8 );
		near( all[ 0 ].bottom - pause.top, 56 );

		// The tabs: 48px tall, 24px apart, no padding of their own, from the block's start edge.
		all.forEach( ( one ) => {
			near( one.height, 48 );
			expect( one ).toMatchObject( {
				padding: '0px',
				size: '16px',
				weight: '600',
				lineWidth: '2px',
			} );
		} );
		near( all[ 0 ].start, 0 );
		near( all[ 1 ].start - all[ 0 ].end, 24 );
		expect( all[ 0 ] ).toMatchObject( {
			ink: palette.ink,
			line: palette.accent,
		} );
		expect( all[ 1 ].ink ).toBe( palette[ 'ink-soft' ] );
		expect( all[ 1 ].line ).toBe( 'rgba(0, 0, 0, 0)' );
		expect(
			contrast( palette.accent, palette.surface )
		).toBeGreaterThanOrEqual( 3 );
		expect( list.hairline ).toContain( palette[ 'surface-strong' ] );
		expect( scrolls ).toEqual( [ false, false ] );

		// The panel: no card, its text 24px under the row.
		expect( panel ).toMatchObject( {
			ground: 'rgba(0, 0, 0, 0)',
			padding: '0px',
			radius: '0px',
		} );
		near( text.top - all[ 0 ].bottom, 24 );
		near( text.start, 0 );

		await button.hover();
		await expect( button ).toHaveCSS(
			'background-color',
			palette[ 'surface-alt' ]
		);
		await expect( button ).toHaveCSS( 'border-color', palette.ink );
		await context.close();
	} );
}

test( 'D-1: tabs that do not advance take the same look, their line as wide as the block', async ( {
	browser,
} ) => {
	const { context, page } = await visitAdvancing( browser );
	const { width, button, list, tabs, panel } = await measure(
		page.locator( '.cx136-still' )
	);

	expect( button ).toBeNull();
	expect( Math.abs( list.end - width ) ).toBeLessThan( 0.6 );
	expect( tabs[ 0 ].lineWidth ).toBe( '2px' );
	expect( Math.abs( tabs[ 0 ].height - 48 ) ).toBeLessThan( 0.6 );
	expect( panel.ground ).toBe( 'rgba(0, 0, 0, 0)' );
	await context.close();
} );

test( "D-1: the chosen tab's line keeps 3:1 on the dark band, on brass and under a text colour an editor chose", async ( {
	browser,
} ) => {
	const { context, page } = await visitAdvancing( browser );

	for ( const name of Object.keys( GROUNDS ) ) {
		const root = page.locator( `.${ name }` );
		const { tabs } = await measure( root );
		const ground = await root.evaluate( ( element ) => {
			const { getComputedStyle } = element.ownerDocument.defaultView;
			let at = element;
			while (
				getComputedStyle( at ).backgroundColor === 'rgba(0, 0, 0, 0)'
			) {
				at = at.parentElement;
			}

			return getComputedStyle( at ).backgroundColor;
		} );

		expect( tabs[ 0 ].lineWidth ).toBe( '2px' );
		expect( contrast( tabs[ 0 ].line, ground ) ).toBeGreaterThanOrEqual(
			3
		);
		expect( contrast( tabs[ 1 ].ink, ground ) ).toBeGreaterThanOrEqual(
			4.5
		);
	}
	await context.close();
} );

test( 'D-1: tabs that do not fit scroll inside the list, the button in its place; the tab moved to is in view, and a focus ring has its room', async ( {
	browser,
} ) => {
	const { context, page, pass } = await visitAdvancing( browser );
	const many = page.locator( '.cx136-many' );
	const inView = () =>
		many.evaluate( ( element ) => {
			const list = element
				.querySelector( '[role="tablist"]' )
				.getBoundingClientRect();
			const shown = element
				.querySelector( '[role="tab"][aria-selected="true"]' )
				.getBoundingClientRect();

			return shown.left >= list.left - 1 && shown.right <= list.right + 1;
		} );
	const { width, button, list, scrolls } = await measure( many );

	expect( scrolls ).toEqual( [ true, false ] );
	expect( Math.abs( button.end - width ) ).toBeLessThan( 0.6 );
	expect( Math.abs( button.start - list.end - 24 ) ).toBeLessThan( 0.6 );
	for ( let index = 0; index < 14; index++ ) {
		expect( await inView() ).toBe( true );
		await pass( SECONDS );
	}
	expect( await inView() ).toBe( true );
	expect(
		await page.evaluate( () => [
			window.scrollY,
			document.documentElement.scrollWidth,
		] )
	).toEqual( [ 0, DESKTOP.width ] );

	// The ring is 2px, 2px away: 4px inside what the list shows, on every side of the first and last tab.
	await many.getByRole( 'tab' ).first().focus();
	for ( const key of [ 'Home', 'End' ] ) {
		await page.keyboard.press( key );
		const room = await many.evaluate( ( element ) => {
			const focused = element.ownerDocument.activeElement;
			const style =
				element.ownerDocument.defaultView.getComputedStyle( focused );
			const ring =
				parseFloat( style.outlineWidth ) +
				parseFloat( style.outlineOffset );
			const box = focused.getBoundingClientRect();
			const clip = focused.parentElement.getBoundingClientRect();
			const sides = [
				box.top - clip.top,
				clip.bottom - box.bottom,
				box.left - clip.left,
				clip.right - box.right,
			];

			return { ring, least: Math.min( ...sides ) };
		} );
		expect( room.ring ).toBe( 4 );
		expect( room.least ).toBeGreaterThanOrEqual( room.ring - 0.5 );
	}
	await context.close();
} );

test( 'D-1: with scrollbars drawn, a crowded row has none: its line, the button and the panel stand as drawn', async ( {
	browser,
} ) => {
	const drawn = await browser.browserType().launch( {
		ignoreDefaultArgs: [ '--hide-scrollbars' ],
	} );
	const { context, page } = await visitAdvancing( drawn );
	const many = page.locator( '.cx136-many' );
	const { button, list, tabs, text, scrolls } = await measure( many );
	const near = ( value, wanted ) =>
		expect( Math.abs( value - wanted ) ).toBeLessThan( 0.6 );

	expect(
		await page.evaluate(
			() => window.innerWidth - document.documentElement.clientWidth
		)
	).toBeGreaterThan( 0 );
	expect( scrolls ).toEqual( [ true, false ] );
	near( list.height, 48 + 8 );
	near( tabs[ 0 ].bottom - button.bottom, 8 );
	near( text.top - tabs[ 0 ].bottom, 24 );
	await context.close();
	await drawn.close();
} );

for ( const arabic of [ false, true ] ) {
	test( `D-1: beside the chosen tab a part of the next one shows, both sides, and a tab wider than the row shows its start, ${
		arabic ? 'in Arabic' : 'in English'
	}`, async ( { browser, baseURL } ) => {
		const { context, page, pass } = await visitAdvancing( browser, {
			arabic,
			baseURL,
		} );
		// How much of a tab the row shows, and how far its start is from the row's.
		const seen = ( root, index ) =>
			root.evaluate( ( element, at ) => {
				const list = element.querySelector( '[role="tablist"]' );
				const view = list.getBoundingClientRect();
				const box = list.children[ at ].getBoundingClientRect();
				const rtl =
					element.ownerDocument.defaultView.getComputedStyle( list )
						.direction === 'rtl';

				return {
					part:
						Math.min( box.right, view.right ) -
						Math.max( box.left, view.left ),
					start: rtl ? view.right - box.right : box.left - view.left,
				};
			}, index );
		const many = page.locator( '.cx136-many' );
		for ( let index = 0; index < 14; index++ ) {
			for ( const beside of [ index - 1, index + 1 ] ) {
				if ( beside >= 0 && beside < 14 ) {
					expect(
						( await seen( many, beside ) ).part
					).toBeGreaterThan( 30 );
				}
			}
			await pass( SECONDS );
		}

		const wide = page.locator( '.cx136-wide-tab' );
		await wide.getByRole( 'tab' ).nth( 1 ).click();
		// 4px: the room of a focus ring.
		expect( Math.abs( ( await seen( wide, 1 ) ).start - 4 ) ).toBeLessThan(
			0.6
		);
		await context.close();
	} );
}

test( "tabs at full width and on a background keep 24px from their edge; a padding an editor chose wins; the button's ring is whole", async ( {
	browser,
} ) => {
	const { context, page } = await visitAdvancing( browser );
	const paddingOf = ( name ) =>
		page.locator( `.${ name }` ).evaluate( ( element ) => {
			const style =
				element.ownerDocument.defaultView.getComputedStyle( element );

			return [ 'Top', 'Right', 'Bottom', 'Left' ].map(
				( side ) => style[ `padding${ side }` ]
			);
		} );

	expect( await paddingOf( 'cx136-advance' ) ).toEqual(
		Array( 4 ).fill( '0px' )
	);
	expect( await paddingOf( 'cx136-full' ) ).toEqual( [
		'0px',
		'24px',
		'0px',
		'24px',
	] );
	expect( await paddingOf( 'cx136-colour' ) ).toEqual(
		Array( 4 ).fill( '24px' )
	);
	expect( await paddingOf( 'cx136-own-padding' ) ).toEqual( [
		'24px',
		'7px',
		'24px',
		'7px',
	] );
	const full = page.locator( '.cx136-full' );
	const box = await full.boundingBox();
	const button = await full.locator( '.corex-play-pause' ).boundingBox();
	expect( [ box.x, box.width ] ).toEqual( [ 0, DESKTOP.width ] );
	expect( DESKTOP.width - button.x - button.width ).toBeGreaterThanOrEqual(
		4
	);
	// The room is inside the width: a block on a background is as wide as its neighbours.
	expect(
		( await page.locator( '.cx136-colour' ).boundingBox() ).width
	).toBe( ( await page.locator( '.cx136-dark' ).boundingBox() ).width );
	await context.close();
} );

test( 'in forced colours only the chosen tab has a line, and the row keeps its hairline', async ( {
	browser,
} ) => {
	const { context, page, tabs } = await visitAdvancing( browser );
	await page.emulateMedia( { forcedColors: 'active' } );
	const { list, tabs: all } = await measure( tabs );
	const ground = await page.evaluate( () => {
		const probe = document.createElement( 'i' );
		probe.style.color = 'Canvas';
		document.body.append( probe );
		const { color } = window.getComputedStyle( probe );
		probe.remove();

		return color;
	} );

	expect( all.map( ( one ) => one.lineWidth ) ).toEqual( [
		'2px',
		'0px',
		'0px',
	] );
	expect( all.map( ( one ) => Math.round( one.height ) ) ).toEqual( [
		48, 48, 48,
	] );
	expect( contrast( all[ 0 ].line, ground ) ).toBeGreaterThanOrEqual( 3 );
	expect( list.hairline ).toContain( 'linear-gradient' );
	await context.close();
} );

test( 'FR-035, FR-060: in Arabic the button is at the left, its words are Arabic, and the play mark points left', async ( {
	browser,
	baseURL,
} ) => {
	const { context, page, tabs, button } = await visitAdvancing( browser, {
		arabic: true,
		baseURL,
	} );

	await expect( button ).toHaveText( 'إيقاف مؤقت' );
	await expect( button ).toHaveAccessibleName( 'إيقاف التبويبات مؤقتًا' );
	const pause = await measure( tabs );
	// From the block's start edge, which is the right: the button ends at the left one.
	expect( Math.abs( pause.button.end - pause.width ) ).toBeLessThan( 0.6 );
	expect( Math.abs( pause.tabs[ 0 ].start ) ).toBeLessThan( 0.6 );
	expect( Math.abs( pause.button.height - 48 ) ).toBeLessThan( 0.6 );
	expect( pause.button.turn ).toBe( 'none' );
	expect( pause.button.face ).toContain( 'IBM Plex Sans Arabic' );
	expect( pause.tabs[ 0 ].face ).toContain( 'IBM Plex Sans Arabic' );

	await button.click();
	await expect( button ).toHaveText( 'تشغيل' );
	await expect( button ).toHaveAccessibleName( 'تشغيل التبويبات' );
	expect( ( await measure( tabs ) ).button.turn ).toBe(
		'matrix(-1, 0, 0, 1, 0, 0)'
	);
	expect(
		await page.evaluate( () => window.__corexArabicMissing )
	).not.toEqual( expect.arrayContaining( [ 'Pause', 'Play' ] ) );
	await context.close();
} );

/**
 * What a phone shows of tabs kept as tabs: every place is from the box's start edge, in either direction.
 *
 * @param {import('@playwright/test').Locator} root A tabs block.
 * @return {Promise<Object>} The box, the line, the tabs, the chosen one, the room round it, and the page's width.
 */
const onPhone = ( root ) =>
	root.evaluate( ( element ) => {
		const { getComputedStyle, innerWidth } =
			element.ownerDocument.defaultView;
		const box = element.querySelector( '.corex-tabs__scroll' );
		const line = box.querySelector( ':scope > .corex-tabs__list' );
		const rtl = getComputedStyle( element ).direction === 'rtl';
		const around = element.getBoundingClientRect();
		const view = box.getBoundingClientRect();
		const from = ( part ) => {
			const place = part.getBoundingClientRect();

			return {
				start: rtl ? view.right - place.right : place.left - view.left,
				end: rtl ? view.right - place.left : place.right - view.left,
				top: place.top - view.top,
				bottom: place.bottom - view.top,
				width: place.width,
				height: place.height,
			};
		};
		const linesOf = ( part ) => {
			const range = element.ownerDocument.createRange();
			range.selectNodeContents( part );

			return new Set(
				[ ...range.getClientRects() ].map( ( { top } ) => top )
			).size;
		};
		const all = [ ...line.children ];
		const chosen = all.findIndex(
			( one ) => one.getAttribute( 'aria-selected' ) === 'true'
		);
		const style = getComputedStyle( all[ chosen ] );

		return {
			block: around.width,
			view: { width: view.width, height: view.height },
			line: from( line ),
			tabs: all.map( ( one ) => ( {
				...from( one ),
				cut: one.scrollWidth > one.clientWidth,
				lines: linesOf( one ),
				align: getComputedStyle( one ).textAlign,
			} ) ),
			chosen,
			ring:
				style.outlineStyle === 'none'
					? 0
					: parseFloat( style.outlineWidth ) +
						parseFloat( style.outlineOffset ),
			ends: [ 'left', 'right' ].filter( ( side ) =>
				box.classList.contains( `has-more-${ side }` )
			),
			pageScrolls:
				element.ownerDocument.documentElement.scrollWidth >
					innerWidth ||
				element.ownerDocument.defaultView.scrollX !== 0,
		};
	} );

/**
 * @param {Object} measured What `onPhone()` read.
 * @param {number} index    A tab.
 * @return {number} How much of it the box shows, in pixels.
 */
const shownPart = ( measured, index ) =>
	Math.min( measured.tabs[ index ].end, measured.view.width ) -
	Math.max( measured.tabs[ index ].start, 0 );

/**
 * The chosen tab is whole, with the room of its ring and a part of each tab beside it; the page has not moved.
 *
 * @param {Object} measured What `onPhone()` read.
 */
function expectInView( measured ) {
	const { chosen, tabs, view, pageScrolls } = measured;
	expect( tabs[ chosen ].start ).toBeGreaterThanOrEqual( 4 );
	expect( tabs[ chosen ].end ).toBeLessThanOrEqual( view.width - 4 );
	for ( const beside of [ chosen - 1, chosen + 1 ] ) {
		if ( tabs[ beside ] ) {
			expect( shownPart( measured, beside ) ).toBeGreaterThan( 9 );
		}
	}
	expect( pageScrolls ).toBe( false );
}

const visitKept = ( browser, options ) =>
	visit( browser, { url: made.kept.link, viewport: PHONE, ...options } );

for ( const width of [ 375, 320 ] ) {
	for ( const arabic of [ false, true ] ) {
		const where = `at ${ width }px, ${ arabic ? 'Arabic' : 'English' }`;

		test( `FR-046, D-5: one line inside the block, 48px tall, 24px between labels, a long label wrapped at three quarters, ${ where }`, async ( {
			browser,
			baseURL,
		} ) => {
			const { context, page } = await visitKept( browser, {
				viewport: { width, height: 800 },
				arabic,
				baseURL,
			} );
			const near = ( value, wanted ) =>
				expect( Math.abs( value - wanted ) ).toBeLessThan( 0.6 );

			for ( const name of [
				'short',
				'long',
				'arabic',
				'one',
				'moving',
				'stacked',
			] ) {
				const {
					block: blockWidth,
					view,
					line,
					tabs,
					pageScrolls,
				} = await onPhone( page.locator( `.cx136-${ name }` ) );
				near( blockWidth, width - 48 );
				// 4px more at the start, the room of a focus ring; none at the end, or a page with no margin scrolls.
				near( view.width, blockWidth + 4 );
				// Right to left, Chromium rests a line of a broken width 1px in.
				expect( tabs[ 0 ].start ).toBeGreaterThanOrEqual( 4 - 0.1 );
				expect( tabs[ 0 ].start ).toBeLessThanOrEqual( 5 + 0.1 );
				expect( line.width ).toBeGreaterThanOrEqual( blockWidth - 0.6 );
				expect( line.end ).toBeGreaterThanOrEqual(
					tabs[ tabs.length - 1 ].end
				);
				expect( pageScrolls ).toBe( false );
				tabs.forEach( ( one, index ) => {
					expect( one.height ).toBeGreaterThanOrEqual( 48 );
					near( one.top, tabs[ 0 ].top );
					near( one.bottom, tabs[ 0 ].bottom );
					expect( one.cut ).toBe( false );
					expect( one.width ).toBeLessThanOrEqual(
						blockWidth * 0.75 + 0.6
					);
					if ( index > 0 ) {
						near( one.start - tabs[ index - 1 ].end, 24 );
					}
				} );
			}
			const { tabs, block: blockWidth } = await onPhone(
				page.locator( '.cx136-long' )
			);
			near( tabs[ 1 ].width, blockWidth * 0.75 );
			expect( tabs[ 1 ].lines ).toBeGreaterThan( 1 );
			expect( tabs[ 1 ].align ).toBe( 'center' );
			await context.close();
		} );

		test( `FR-046: the chosen tab is in view with a part of its neighbour, by a key and by a press, its ring whole, ${ where }`, async ( {
			browser,
			baseURL,
		} ) => {
			const { context, page } = await visitKept( browser, {
				viewport: { width, height: 800 },
				scale: width === 375 ? 2 : 1,
				arabic,
				baseURL,
			} );
			for ( const name of [ 'short', 'long', 'arabic' ] ) {
				const root = page.locator( `.cx136-${ name }` );
				const all = root.getByRole( 'tab' );
				const count = await all.count();
				await all.first().focus();
				const y = await page.evaluate( () => window.scrollY );
				for ( const [ key, wanted ] of [
					...Array.from( { length: count - 1 }, ( _, index ) => [
						arabic ? 'ArrowLeft' : 'ArrowRight',
						index + 1,
					] ),
					[ 'Home', 0 ],
					[ 'End', count - 1 ],
					[ arabic ? 'ArrowRight' : 'ArrowLeft', count - 2 ],
				] ) {
					await page.keyboard.press( key );
					const measured = await onPhone( root );
					expect( measured.chosen ).toBe( wanted );
					expect( measured.ring ).toBe( 4 );
					expectInView( measured );
					expect(
						measured.tabs[ wanted ].top
					).toBeGreaterThanOrEqual( 4 );
					expect(
						measured.view.height - measured.tabs[ wanted ].bottom
					).toBeGreaterThanOrEqual( 4 );
				}
				for ( let index = 0; index < count; index++ ) {
					await all.nth( index ).click();
					expectInView( await onPhone( root ) );
				}
				expect( await page.evaluate( () => window.scrollY ) ).toBe( y );
			}
			await context.close();
		} );
	}
}

for ( const arabic of [ false, true ] ) {
	const language = arabic ? 'Arabic' : 'English';

	test( `FR-046: the wide page's roles, nothing of the accordion, and Tab into the panel, at 375px, ${ language }`, async ( {
		browser,
		baseURL,
	} ) => {
		const { context, page } = await visitKept( browser, {
			arabic,
			baseURL,
		} );
		const root = page.locator( '.cx136-short' );
		await root.getByRole( 'tab', { name: 'Design' } ).click();
		const nodes = ( await accessibilityTree( page ) ).filter(
			( node ) => ! node.ignored
		);
		const named = ( role ) =>
			nodes
				.filter( ( node ) => node.role?.value === role )
				.map( ( node ) => node.name?.value );

		await expect( root.getByRole( 'tablist' ) ).toHaveCount( 1 );
		await expect( root.getByRole( 'tab' ) ).toHaveCount( 7 );
		await expect( root.getByRole( 'button' ) ).toHaveCount( 0 );
		await expect( root.getByRole( 'heading' ) ).toHaveCount( 0 );
		expect( named( 'tabpanel' ) ).toContain( 'Design' );
		// The one block that is an accordion has the only buttons that open a section.
		expect(
			named( 'button' ).filter( ( name ) => name === 'Contact' )
		).toHaveLength( 1 );

		await page.keyboard.press( 'Tab' );
		await expect( page.locator( '#short-2' ) ).toBeFocused();
		await context.close();
	} );

	test( `FR-046: a finger swipes the line, and the page stands still, ${ language }`, async ( {
		browser,
		baseURL,
	} ) => {
		const { context, page } = await visitKept( browser, {
			arabic,
			baseURL,
			touch: true,
		} );
		const root = page.locator( '.cx136-short' );
		await root.scrollIntoViewIfNeeded();
		const place = await root.locator( '.corex-tabs__scroll' ).boundingBox();
		const cdp = await context.newCDPSession( page );
		// A finger across the line, forwards: to the left, or to the right in Arabic.
		const swipe = async () => {
			const y = Math.round( place.y + place.height / 2 );
			const from = place.x + place.width * ( arabic ? 0.2 : 0.8 );
			const step = ( arabic ? 1 : -1 ) * 10;
			const touch = ( type, at ) =>
				cdp.send( 'Input.dispatchTouchEvent', {
					type,
					touchPoints:
						at === null
							? []
							: [ { x: Math.round( from + step * at ), y } ],
				} );
			await touch( 'touchStart', 0 );
			for ( let at = 1; at <= 12; at++ ) {
				await touch( 'touchMove', at );
			}
			await touch( 'touchEnd', null );
		};
		const [ before, after ] = arabic
			? [ 'right', 'left' ]
			: [ 'left', 'right' ];

		expect( ( await onPhone( root ) ).ends ).toEqual( [ after ] );
		await swipe();
		await expect
			.poll( async () => ( await onPhone( root ) ).ends )
			.toEqual( [ 'left', 'right' ] );
		const moved = await onPhone( root );
		expect( moved.tabs[ 0 ].start ).toBeLessThan( -60 );
		expect( moved.chosen ).toBe( 0 );
		expect( moved.pageScrolls ).toBe( false );
		// Past the end: the line stops, and the page does not take over.
		await expect
			.poll( async () => {
				await swipe();

				return ( await onPhone( root ) ).ends;
			} )
			.toEqual( [ before ] );
		await swipe();
		expect( ( await onPhone( root ) ).pageScrolls ).toBe( false );
		await context.close();
	} );

	test( `FR-046: a press between two labels chooses the nearer one, a three-letter label is wide enough to press, ${ language }`, async ( {
		browser,
		baseURL,
	} ) => {
		const { context, page } = await visitKept( browser, {
			arabic,
			baseURL,
			touch: true,
		} );
		const root = page.locator( '.cx136-arabic' );
		const all = root.getByRole( 'tab' );
		await root.scrollIntoViewIfNeeded();
		// So many pixels into the gap after a tab.
		const pressBeside = async ( press, index, step ) => {
			const place = await all.nth( index ).boundingBox();
			await press(
				arabic ? place.x - step : place.x + place.width + step,
				place.y + place.height / 2
			);
		};
		const chosen = async () => ( await onPhone( root ) ).chosen;

		// A browser may move a finger's press to the button beside it; a mouse's it leaves where it is.
		for ( const press of [
			( x, y ) => page.mouse.click( x, y ),
			( x, y ) => page.touchscreen.tap( x, y ),
		] ) {
			await pressBeside( press, 0, 18 );
			expect( await chosen() ).toBe( 1 );
			await pressBeside( press, 0, 6 );
			expect( await chosen() ).toBe( 0 );
		}
		await context.close();
	} );
}

/**
 * The colours along a line of pixels, as the screen draws them.
 *
 * @param {import('@playwright/test').Page} page The page.
 * @param {Object}                          clip Where, in CSS pixels, one pixel tall.
 * @return {Promise<Array<Array<number>>>} Red, green and blue, from the left.
 */
async function pixels( page, clip ) {
	const shot = await page.screenshot( { clip } );

	return page.evaluate(
		async ( data ) => {
			const image = new window.Image();
			image.src = data;
			await image.decode();
			const canvas = document.createElement( 'canvas' );
			canvas.width = image.width;
			canvas.height = 1;
			const context = canvas.getContext( '2d' );
			context.drawImage( image, 0, 0 );
			const { data: all } = context.getImageData( 0, 0, image.width, 1 );

			return Array.from( { length: image.width }, ( _, at ) => [
				...all.slice( at * 4, at * 4 + 3 ),
			] );
		},
		`data:image/png;base64,${ shot.toString( 'base64' ) }`
	);
}

for ( const mode of Object.keys( MODES ) ) {
	for ( const arabic of [ false, true ] ) {
		test( `FR-046, D-5: the line fades over 32px where there are more tabs, never the hairline or the chosen tab, ${ mode }, ${
			arabic ? 'Arabic' : 'English'
		}`, async ( { browser, baseURL } ) => {
			const { context, page } = await visitKept( browser, {
				arabic,
				baseURL,
			} );
			if ( mode === 'dark' ) {
				await showDarkVariation( page );
			}
			// The labels are thin: a solid line shows the fade's strength at every pixel, which a see-through
			// text colour does not change.
			await page.addStyleTag( {
				content: `.cx136-short { color: rgb(0 0 0 / 50%) !important; } .cx136-short .corex-tabs__list { background: ${
					mode === 'dark' ? '#fff' : '#f00'
				} !important; }`,
			} );
			const root = page.locator( '.cx136-short' );
			const box = root.locator( '.corex-tabs__scroll' );
			await root.scrollIntoViewIfNeeded();
			const place = await box.boundingBox();
			const row = ( fromTop ) =>
				pixels( page, {
					x: Math.round( place.x ),
					y: Math.round( place.y + fromTop ),
					width: Math.floor( place.width ),
					height: 1,
				} );
			// From the end that has more tabs, inwards; the labels' letters are lower than 6px from the top.
			const inwards = ( line, side ) =>
				side === 'right' ? [ ...line ].reverse() : line;
			const [ ground ] = await pixels( page, {
				x: 2,
				y: Math.round( place.y + 10 ),
				width: 1,
				height: 1,
			} );
			const whole = mode === 'dark' ? [ 255, 255, 255 ] : [ 255, 0, 0 ];
			const left = ( pixel ) =>
				( pixel[ 2 ] - ground[ 2 ] ) / ( whole[ 2 ] - ground[ 2 ] );
			const scrollTo = ( share ) =>
				box.evaluate( async ( element, part ) => {
					const most = element.scrollWidth - element.clientWidth;
					const rtl =
						element.ownerDocument.defaultView.getComputedStyle(
							element
						).direction === 'rtl';
					element.scrollLeft = ( rtl ? -1 : 1 ) * most * part;
					await new Promise( ( drawn ) =>
						window.requestAnimationFrame( () =>
							window.requestAnimationFrame( drawn )
						)
					);
				}, share );
			const near = ( value, wanted ) =>
				expect( Math.abs( value - wanted ) ).toBeLessThan( 0.06 );
			const expectFade = ( line, side ) => {
				const from = inwards( line, side );
				near( left( from[ 0 ] ), 0.02 );
				near( left( from[ 16 ] ), 0.5 );
				near( left( from[ 34 ] ), 1 );
			};
			const [ start, end ] = arabic
				? [ 'right', 'left' ]
				: [ 'left', 'right' ];

			// At the start: one fade, at the end; the first tab, which is chosen, is whole.
			const atStart = await row( 8 );
			expectFade( atStart, end );
			near( left( inwards( atStart, start )[ 6 ] ), 1 );
			// At the end: the other way round.
			await scrollTo( 1 );
			const atEnd = await row( 8 );
			expectFade( atEnd, start );
			near( left( inwards( atEnd, end )[ 6 ] ), 1 );

			// The chosen tab swiped under the fade: whole, with its ring; past it the line fades.
			await root.getByRole( 'tab' ).nth( 2 ).click();
			await box.evaluate( ( element ) => {
				const chosen = element.querySelector(
					'[aria-selected="true"]'
				);
				const rtl =
					element.ownerDocument.defaultView.getComputedStyle(
						element
					).direction === 'rtl';
				const view = element.getBoundingClientRect();
				const at = chosen.getBoundingClientRect();
				element.scrollLeft += rtl
					? at.right - ( view.right - 10 )
					: at.left - ( view.left + 10 );
			} );
			await page.evaluate(
				() =>
					new Promise( ( drawn ) =>
						window.requestAnimationFrame( () =>
							window.requestAnimationFrame( drawn )
						)
					)
			);
			const under = inwards( await row( 8 ), start );
			expect( left( under[ 1 ] ) ).toBeLessThan( 0.2 );
			near( left( under[ 7 ] ), 1 );
			near( left( under[ 20 ] ), 1 );

			// The hairline, from edge to edge, is one colour: the tabs' line is over it only under the chosen one.
			await page.addStyleTag( {
				content:
					'.cx136-short .corex-tabs__list { background: none !important; }',
			} );
			await scrollTo( 1 );
			await root.getByRole( 'tab' ).last().click();
			const { tabs, view } = await onPhone( root );
			const hairline = inwards(
				await row( tabs[ 0 ].bottom - 1 ),
				start
			).slice( 5, Math.floor( tabs[ 6 ].start ) - 2 );
			expect( view.width ).toBeGreaterThan( 300 );
			expect(
				new Set( hairline.map( ( pixel ) => pixel.join() ) ).size
			).toBe( 1 );
			expect( hairline[ 0 ] ).not.toEqual( ground );
			await context.close();
		} );
	}
}

test( 'FR-046: in forced colours nothing fades, and the row keeps one hairline', async ( {
	browser,
} ) => {
	const { context, page } = await visitKept( browser );
	await page.emulateMedia( { forcedColors: 'active' } );
	const root = page.locator( '.cx136-short' );
	const box = root.locator( '.corex-tabs__scroll' );

	expect( ( await onPhone( root ) ).ends ).toEqual( [ 'right' ] );
	await expect( box ).toHaveCSS( 'mask-image', 'none' );
	await expect( box ).toHaveCSS( 'background-image', /linear-gradient/ );
	await expect( root.locator( '.corex-tabs__list' ) ).toHaveCSS(
		'background-image',
		'none'
	);
	await context.close();
} );

test( 'FR-046: the chosen tab is in view when its place opens: a tab, an answer, a dialog; and after the phone turns', async ( {
	browser,
} ) => {
	const { context, page } = await visitKept( browser );
	const chooseLast = ( name ) =>
		page
			.locator( `.cx136-${ name }` )
			.evaluate( ( element ) =>
				element
					.querySelector( '.corex-tabs__list > :last-child' )
					.click()
			);
	const expectLast = async ( name ) => {
		const root = page.locator( `.cx136-${ name }` );
		await expect
			.poll( async () => {
				const measured = await onPhone( root );

				return [
					measured.chosen,
					shownPart( measured, 6 ) > measured.tabs[ 6 ].width - 1,
				];
			} )
			.toEqual( [ 6, true ] );
		expectInView( await onPhone( root ) );
	};

	await page.getByRole( 'tab', { name: 'Holder' } ).click();
	await chooseLast( 'inside' );
	await page.getByRole( 'tab', { name: 'Outer' } ).click();
	await expectLast( 'inside' );

	await chooseLast( 'answered' );
	await page.getByText( 'An answer' ).click();
	await expectLast( 'answered' );

	await chooseLast( 'dialog' );
	await page.getByRole( 'button', { name: 'Open the dialog' } ).click();
	await expectLast( 'dialog' );
	await page.keyboard.press( 'Escape' );

	await chooseLast( 'short' );
	await page.setViewportSize( { width: 700, height: 375 } );
	await expect
		.poll(
			async () => ( await onPhone( page.locator( '.cx136-short' ) ) ).ends
		)
		.toEqual( [] );
	await page.setViewportSize( { width: 320, height: 700 } );
	await expectLast( 'short' );
	await context.close();
} );

test( 'FR-046: an address that names a tab opens it, in view', async ( {
	browser,
} ) => {
	const { context, page } = await visitKept( browser, {
		url: `${ made.kept.link }#short-6`,
	} );
	const measured = await onPhone( page.locator( '.cx136-short' ) );

	expect( measured.chosen ).toBe( 5 );
	expectInView( measured );
	await context.close();
} );

test( 'FR-046: a wider font that arrives late leaves the chosen tab in view', async ( {
	browser,
} ) => {
	const { context, page } = await visitKept( browser );
	const root = page.locator( '.cx136-short' );
	await root.getByRole( 'tab', { name: 'Support' } ).click();
	await page.addStyleTag( {
		content: '.corex-tabs__label { letter-spacing: 6px; }',
	} );
	await expect
		.poll( async () => {
			const { chosen, tabs, view } = await onPhone( root );

			return tabs[ chosen ].start > 0 && tabs[ chosen ].end < view.width;
		} )
		.toBe( true );
	await context.close();
} );

test( 'FR-046: tabs that advance stand still on a phone, with no button; widened, they go on', async ( {
	browser,
} ) => {
	const { context, page } = await visitKept( browser, { clock: true } );
	const root = page.locator( '.cx136-moving' );
	const button = root.locator( '.corex-play-pause' );

	await expect( button ).toHaveCount( 0 );
	await page.clock.runFor( SECONDS * 3000 );
	expect( ( await onPhone( root ) ).chosen ).toBe( 0 );
	await page.setViewportSize( DESKTOP );
	await expect( button ).toHaveText( 'Pause' );
	await page.clock.runFor( SECONDS * 1000 );
	expect( ( await onPhone( root ) ).chosen ).toBe( 1 );
	await context.close();
} );

test( 'FR-046, FR-047: on the wide page the setting changes nothing, and the focus stays on its tab across the breakpoint', async ( {
	browser,
} ) => {
	const { context, page } = await visitKept( browser, { viewport: DESKTOP } );
	const same = async ( name ) => {
		const { text, ...measured } = await measure(
			page.locator( `.cx136-${ name }` )
		);

		return measured;
	};
	expect( await same( 'short' ) ).toEqual( await same( 'folded' ) );

	const last = page.locator( '.cx136-short' ).getByRole( 'tab' ).last();
	await last.focus();
	await page.keyboard.press( 'End' );
	await page.setViewportSize( PHONE );
	await expect( last ).toBeFocused();
	const root = page.locator( '.cx136-short' );
	await expect
		.poll( async () => ( await onPhone( root ) ).ends )
		.toEqual( [ 'left' ] );
	expectInView( await onPhone( root ) );
	await page.setViewportSize( DESKTOP );
	await expect( last ).toBeFocused();
	expect( await same( 'short' ) ).toMatchObject( {
		scrolls: [ false, false ],
	} );
	await context.close();
} );

test( 'FR-046: with scripts off, every panel is shown under its label on a phone', async ( {
	browser,
} ) => {
	const { context, page } = await visitKept( browser, { scripts: false } );
	const root = page.locator( '.cx136-short' );

	await expect( root.locator( '.corex-tabs__title' ) ).toHaveText(
		PHONE_LABELS.short
	);
	expect( await shownPanels( root ) ).toEqual( Array( 7 ).fill( true ) );
	await context.close();
} );

for ( const arabic of [ false, true ] ) {
	test( `FR-046: a theme gives the whole line its own ground, edge and shadow: it moves with the tabs, does not fade, and cuts no ring, ${
		arabic ? 'Arabic' : 'English'
	}`, async ( { browser, baseURL } ) => {
		const { context, page } = await visitKept( browser, {
			arabic,
			baseURL,
			child: 'corex-e2e-tabs-child',
		} );
		const root = page.locator( '.cx136-short' );
		const box = root.locator( '.corex-tabs__scroll' );
		await expect( root.locator( '.corex-tabs__list' ) ).toHaveCSS(
			'background-color',
			'rgb(219, 234, 254)'
		);
		const few = await onPhone( page.locator( '.cx136-one' ) );
		expect( few.line.width ).toBeGreaterThanOrEqual( few.block - 0.6 );

		// The ground reaches the end that has more tabs at its full strength: `0px` is no fade.
		await root.scrollIntoViewIfNeeded();
		const place = await box.boundingBox();
		const measured = await onPhone( root );
		expect( measured.ends ).toEqual( [ arabic ? 'left' : 'right' ] );
		const along = await pixels( page, {
			x: Math.round( place.x ),
			y: Math.round( place.y + 9 ),
			width: Math.floor( place.width ),
			height: 1,
		} );
		const fromEnd = arabic ? along : [ ...along ].reverse();
		fromEnd
			.slice( 1, 40 )
			.forEach( ( pixel ) =>
				expect( pixel ).toEqual( [ 219, 234, 254 ] )
			);

		// The line and its tabs move as one piece.
		const before = await onPhone( root );
		await root.getByRole( 'tab' ).last().click();
		const after = await onPhone( root );
		expect( before.line.start - after.line.start ).toBeGreaterThan( 60 );
		expect(
			Math.abs(
				before.line.start -
					after.line.start -
					( before.tabs[ 0 ].start - after.tabs[ 0 ].start )
			)
		).toBeLessThan( 0.6 );
		for ( const key of [ 'Home', 'End' ] ) {
			await root.getByRole( 'tab' ).last().focus();
			await page.keyboard.press( key );
			const focused = await onPhone( root );
			expect( focused.ring ).toBe( 4 );
			expectInView( focused );
		}
		await context.close();
	} );
}

/**
 * A visitor on the page of tabs set to open with it.
 *
 * @param {import('@playwright/test').Browser} browser        The browser.
 * @param {Object}                             [options]      As `visit()`.
 * @param {string}                             [options.hash] What the address ends in.
 * @return {Promise<Object>} The page and its first tabs.
 */
async function visitOpening( browser, { hash = '', ...options } = {} ) {
	const { context, page } = await visit( browser, {
		url: made.opening.link + hash,
		...options,
	} );

	return { context, page, tabs: page.locator( '.cx136-opens' ) };
}

/**
 * @param {import('@playwright/test').Locator} root A tabs block.
 * @return {Promise<Array<Array<number>>>} Where it stands on the page, and each part of it that is drawn.
 */
const placesOf = ( root ) =>
	root.evaluate( ( element ) =>
		[ element, ...element.querySelectorAll( '*' ) ]
			.map( ( part ) => part.getBoundingClientRect() )
			.map( ( { left, top, width, height } ) => [
				left,
				top,
				width,
				height,
			] )
	);

for ( const viewport of [ DESKTOP, PHONE ] ) {
	for ( const arabic of [ false, true ] ) {
		const where = `${ viewport.width }px, ${
			arabic ? 'Arabic' : 'English'
		}`;

		test( `FR-045: the first tab that asks opens, as if it was chosen, and nothing else on the page changes, ${ where }`, async ( {
			browser,
			baseURL,
		} ) => {
			const { context, page, tabs } = await visitOpening( browser, {
				viewport,
				arabic,
				baseURL,
				// The chevron of a phone's row turns with no transition, so it can be measured at once.
				motion: 'reduce',
			} );
			await page.evaluate( () => document.fonts.ready );
			const isWide = viewport === DESKTOP;

			expect( await shownPanels( tabs ) ).toEqual( [
				false,
				true,
				false,
			] );
			await expect(
				isWide
					? tabs.getByRole( 'tab', { name: 'Pricing' } )
					: tabs.getByRole( 'button', { name: 'Pricing' } )
			).toHaveAttribute(
				isWide ? 'aria-selected' : 'aria-expanded',
				'true'
			);
			expect(
				await shownPanels( page.locator( '.cx136-opens-first' ) )
			).toEqual( [ true, false ] );
			expect(
				await page.evaluate( () => [
					window.location.hash,
					window.scrollX,
					window.scrollY,
					document.querySelector( ':focus' )?.tagName,
				] )
			).toEqual( [ '', 0, 0, undefined ] );

			// It stands where it stands when a person chose it.
			const opened = await placesOf( tabs );
			const press = ( name ) =>
				tabs
					.getByRole( isWide ? 'tab' : 'button', { name } )
					.evaluate( ( element ) => element.click() );
			await press( 'Overview' );
			expect( await placesOf( tabs ) ).not.toEqual( opened );
			await press( 'Pricing' );
			expect( await placesOf( tabs ) ).toEqual( opened );
			await context.close();
		} );

		test( `FR-045: an address that names a tab, or something inside one, wins; back and forward, and an address changed by hand, do as before, ${ where }`, async ( {
			browser,
			baseURL,
		} ) => {
			const { context, page, tabs } = await visitOpening( browser, {
				viewport,
				arabic,
				baseURL,
				hash: '#opens-inside',
			} );
			const overview = [ true, false, false ];
			const faq = [ false, false, true ];

			expect( await shownPanels( tabs ) ).toEqual( overview );
			await page
				.locator( '.cx136-to-faq' )
				.evaluate( ( link ) => link.click() );
			await expect.poll( () => shownPanels( tabs ) ).toEqual( faq );
			await page.goBack();
			await expect.poll( () => shownPanels( tabs ) ).toEqual( overview );
			await page.goForward();
			await expect.poll( () => shownPanels( tabs ) ).toEqual( faq );
			await page.evaluate( () => {
				window.location.hash = 'opens-overview';
			} );
			await expect.poll( () => shownPanels( tabs ) ).toEqual( overview );
			await page.goBack();
			await expect.poll( () => shownPanels( tabs ) ).toEqual( faq );
			await page.reload();
			expect( await shownPanels( tabs ) ).toEqual( faq );
			await context.close();
		} );
	}
}

test( 'FR-045: crossing the breakpoint keeps the tab that opened, both ways', async ( {
	browser,
} ) => {
	const { context, page, tabs } = await visitOpening( browser );
	const pricing = [ false, true, false ];

	await page.setViewportSize( PHONE );
	await expect( tabs ).toHaveClass( /is-accordion/ );
	expect( await shownPanels( tabs ) ).toEqual( pricing );
	await page.setViewportSize( DESKTOP );
	await expect( tabs ).toHaveClass( /is-tabs/ );
	expect( await shownPanels( tabs ) ).toEqual( pricing );
	await context.close();
} );

/**
 * Makes every tab another width, as a late font does.
 *
 * @param {import('@playwright/test').Page} page
 * @param {number}                          spacing Between the letters of a label.
 */
async function spaceLabels( page, spacing ) {
	await page.addStyleTag( {
		content: `.corex-tabs__label { letter-spacing: ${ spacing }px !important; }`,
	} );
	// Two frames: what watches sizes has had its say.
	await page.evaluate(
		() =>
			new Promise( ( resolve ) =>
				window.requestAnimationFrame( () =>
					window.requestAnimationFrame( resolve )
				)
			)
	);
}

test( 'FR-045, FR-046: among tabs kept as tabs on a phone it is the chosen one, in view, and the page stands still; a person who scrolls the line is left alone', async ( {
	browser,
} ) => {
	const { context, page } = await visitOpening( browser, {
		viewport: PHONE,
	} );
	const root = page.locator( '.cx136-opens-phone' );
	const measured = await onPhone( root );

	expect( measured.chosen ).toBe( 5 );
	expectInView( measured );
	expect( await page.evaluate( () => window.scrollY ) ).toBe( 0 );

	for ( const spacing of [ 6, 0, 6 ] ) {
		await spaceLabels( page, spacing );
		expectInView( await onPhone( root ) );
	}
	const box = root.locator( '.corex-tabs__scroll' );
	await box.evaluate( ( element ) => {
		element.scrollLeft = 0;
	} );
	await spaceLabels( page, 7 );
	expect( await box.evaluate( ( element ) => element.scrollLeft ) ).toBe( 0 );
	await context.close();
} );

test( 'FR-045: in a wide list that does not fit it is in view when its place opens and when a font arrives late; a person who scrolls the list is left alone', async ( {
	browser,
} ) => {
	const { context, page } = await visitOpening( browser );
	const list = page.locator( '.cx136-opens-many > .corex-tabs__list' );
	const isInView = () =>
		list.evaluate( ( element ) => {
			const view = element.getBoundingClientRect();
			const chosen = element
				.querySelector( '[aria-selected="true"]' )
				.getBoundingClientRect();

			return (
				chosen.width > 0 &&
				chosen.left >= view.left &&
				chosen.right <= view.right
			);
		} );

	await page.getByRole( 'tab', { name: 'Holder' } ).click();
	await expect.poll( isInView ).toBe( true );
	// Wider, narrower, where the browser pulls the list in to its new end, and wider again.
	for ( const spacing of [ 6, 0, 6 ] ) {
		await spaceLabels( page, spacing );
		expect( await isInView() ).toBe( true );
	}
	expect( await list.evaluate( ( element ) => element.scrollLeft ) ).not.toBe(
		0
	);

	await list.evaluate( ( element ) => {
		element.scrollLeft = 0;
	} );
	await spaceLabels( page, 7 );
	expect( await list.evaluate( ( element ) => element.scrollLeft ) ).toBe(
		0
	);
	await context.close();
} );

test( 'FR-045: tabs that advance start from it, and go round from there', async ( {
	browser,
} ) => {
	const { context, page } = await visitOpening( browser, { clock: true } );
	const chosen = () =>
		page
			.locator( '.cx136-opens-moving [role="tab"][aria-selected="true"]' )
			.textContent();
	const seen = [ await chosen() ];
	for ( let step = 0; step < 3; step++ ) {
		await page.clock.runFor( SECONDS * 1000 );
		seen.push( await chosen() );
	}

	expect( seen ).toEqual( [ 'Design', 'Build', 'Plan', 'Design' ] );
	await context.close();
} );

for ( const viewport of [ DESKTOP, PHONE ] ) {
	test( `FR-045: with scripts off every panel is shown under its label, in order, at ${ viewport.width }px`, async ( {
		browser,
	} ) => {
		const { context, tabs } = await visitOpening( browser, {
			viewport,
			scripts: false,
		} );

		await expect( tabs.locator( '.corex-tabs__title' ) ).toHaveText( [
			'Overview',
			'Pricing',
			'FAQ',
		] );
		expect( await shownPanels( tabs ) ).toEqual( [ true, true, true ] );
		await context.close();
	} );
}

/**
 * The page of waiting tabs, before their script has arrived.
 *
 * @param {import('@playwright/test').Browser} browser            The browser.
 * @param {Object}                             options
 * @param {Object}                             [options.viewport] The window's size.
 * @param {boolean}                            [options.arabic]   Whether the request is in Arabic.
 * @param {string}                             [options.baseURL]  The site, for the locale cookie.
 * @param {string}                             [options.hash]     What the address names.
 * @param {boolean}                            [options.refused]  Whether the script never comes.
 * @param {boolean}                            [options.scripts]  Whether scripts are on.
 * @return {Promise<Object>} The context, the page, and `arrive`, which lets the script come and waits for it.
 */
async function visitWaiting(
	browser,
	{
		viewport = DESKTOP,
		arabic = false,
		baseURL,
		hash = '',
		refused = false,
		scripts = true,
	} = {}
) {
	const context = await browser.newContext( {
		storageState: VISITOR,
		viewport,
		reducedMotion: 'no-preference',
		javaScriptEnabled: scripts,
	} );
	if ( arabic ) {
		await context.addCookies( [
			{ name: 'corex_e2e_locale', value: 'ar', url: baseURL },
		] );
	}
	const page = await context.newPage();
	await page.addInitScript( () => {
		window.cx136Shifts = [];
		new window.PerformanceObserver( ( list ) =>
			window.cx136Shifts.push( ...list.getEntries() )
		).observe( { type: 'layout-shift', buffered: true } );
	} );
	let release;
	const held = new Promise( ( resolve ) => {
		release = resolve;
	} );
	await page.route( /\/tabs\/view\.js/, async ( route ) => {
		if ( refused ) {
			await route.abort();
			return;
		}
		await held;
		await route.continue();
	} );
	await page.goto( made.waiting.link + hash, { waitUntil: 'commit' } );
	// The last paragraph is there, so everything above it is.
	await expect(
		page.getByText( 'After around.', { exact: true } )
	).toBeVisible();
	if ( hash ) {
		// The line that marks the tab stands at the page's very end, which can come later.
		await expect(
			page.locator( '[data-corex-tabs-named]' ).first()
		).toBeAttached();
	}
	// The layout asks for the fonts, so it comes before the wait for them. What a font moved is only told
	// with the next frame, so two frames pass before anything counts as the script's. A page with scripts off
	// is never told of a frame.
	await page.evaluate(
		async ( frames ) => {
			document.body.getBoundingClientRect();
			await document.fonts.ready;
			for ( let frame = 0; frame < frames; frame++ ) {
				await new Promise( window.requestAnimationFrame );
			}
		},
		scripts ? 2 : 0
	);

	const arrive = async () => {
		// Only what the script moves: a font that came late moved the page before it.
		await page.evaluate( () => {
			window.cx136From = window.performance.now();
		} );
		release();
		await expect(
			page.locator( '.cx136-waits:is(.is-tabs, .is-accordion)' )
		).toHaveCount( 9 );
	};

	return { context, page, arrive };
}

/**
 * @param {import('@playwright/test').Page} page The page of waiting tabs.
 * @return {Promise<Object>} What a visitor sees of it: the panels shown, and where each paragraph after tabs stands.
 */
const roomOf = ( page ) =>
	page.evaluate( () => {
		const isShown = ( element ) => element.checkVisibility();
		const top = ( element ) =>
			Math.round( element.getBoundingClientRect().top + window.scrollY );

		return {
			panels: [
				...document.querySelectorAll(
					'.cx136-waits .corex-tabs__panel'
				),
			]
				.filter( isShown )
				.map( ( panel ) => `${ panel.id } ${ top( panel ) }` ),
			after: [ ...document.querySelectorAll( '.cx136-waits + p' ) ]
				.filter( isShown )
				.map(
					( element ) =>
						`${ element.textContent } ${ top( element ) }`
				),
			isWider:
				document.documentElement.scrollWidth >
				document.documentElement.clientWidth,
		};
	} );

/**
 * @param {import('@playwright/test').Page} page The page of waiting tabs.
 * @return {Promise<string[]>} The box of every element of the tabs, all the sheet could leave a mark on.
 */
const boxesOf = ( page ) =>
	page.locator( '.cx136-waits, .cx136-waits *' ).evaluateAll( ( all ) =>
		all.map( ( element ) => {
			const box = element.getBoundingClientRect();

			return [ box.x, box.y + window.scrollY, box.width, box.height ]
				.map( Math.round )
				.join();
		} )
	);

// Places that take their width from the tabs, or let them take their own.
const PLACES = {
	'a flex column that starts its items':
		':has( > .cx136-waits ) { display: flex !important; flex-direction: column; align-items: flex-start; }',
	'a grid that starts its items':
		':has( > .cx136-waits ) { display: grid !important; justify-items: start; }',
	'a row':
		':has( > .cx136-waits ) { display: flex !important; flex-wrap: wrap; }',
	'a box that fits its content':
		'.cx136-waits { inline-size: fit-content !important; }',
	'a float': '.cx136-waits { float: inline-start; }',
	'an absolute box': '.cx136-waits { position: absolute; }',
	'a table cell':
		':has( > .cx136-waits ) { display: table-cell !important; }',
	'an inline block':
		':has( > .cx136-waits ) { display: inline-block !important; }',
};

for ( const viewport of [ DESKTOP, PHONE ] ) {
	for ( const arabic of [ false, true ] ) {
		const where = `at ${ viewport.width }px, ${
			arabic ? 'Arabic' : 'English'
		}`;

		test( `FR-034a: before the script only the tab that opens takes room, and nothing moves when it arrives, ${ where }`, async ( {
			browser,
			baseURL,
		} ) => {
			const { context, page, arrive } = await visitWaiting( browser, {
				viewport,
				arabic,
				baseURL,
			} );
			const waiting = await roomOf( page );

			expect(
				waiting.panels.map( ( panel ) => panel.split( ' ' )[ 0 ] )
			).toEqual( [
				'waits-three-1',
				'waits-arabic-1',
				'waits-opens-2',
				'waits-long-1',
				'waits-moving-1',
				'waits-phone-1',
				'waits-many-1',
				'waits-around-1',
				'waits-inside-1',
			] );
			expect( waiting.isWider ).toBe( false );
			await arrive();
			expect( await roomOf( page ) ).toEqual( waiting );
			expect(
				await page.evaluate( () =>
					window.cx136Shifts
						.filter(
							( { startTime } ) => startTime > window.cx136From
						)
						.map( ( { value } ) => value )
				)
			).toEqual( [] );
			await context.close();
		} );
	}

	test( `FR-034a: the tab the address names is the one that waits, one in another tab too, at ${ viewport.width }px`, async ( {
		browser,
	} ) => {
		const { context, page, arrive } = await visitWaiting( browser, {
			viewport,
			hash: '#waits-inside-2',
		} );
		const named = await roomOf( page );

		expect( named.panels.join() ).toContain( 'waits-inside-2' );
		expect( named.panels.join() ).not.toContain( 'waits-inside-1' );
		await arrive();
		expect( await roomOf( page ) ).toEqual( named );
		await context.close();

		const over = await visitWaiting( browser, {
			viewport,
			hash: '#waits-opens-3',
		} );
		expect( ( await roomOf( over.page ) ).panels[ 2 ] ).toContain(
			'waits-opens-3'
		);
		await over.context.close();
	} );

	test( `FR-034a: a script that never comes loses no panel: after some seconds each is under its title, at ${ viewport.width }px`, async ( {
		browser,
	} ) => {
		const { context, page } = await visitWaiting( browser, {
			viewport,
			refused: true,
		} );
		const tabs = page.locator( '.cx136-waits-three' );

		expect( await shownPanels( tabs ) ).toEqual( [ true, false, false ] );
		await expect
			.poll( () => shownPanels( tabs ), { timeout: 10_000 } )
			.toEqual( [ true, true, true ] );
		const tops = await tabs
			.locator( '.corex-tabs__title, .corex-tabs__panel' )
			.evaluateAll( ( all ) =>
				all.map( ( element ) => element.getBoundingClientRect().top )
			);
		expect( tops ).toEqual( [ ...tops ].sort( ( a, b ) => a - b ) );
		expect( new Set( tops ).size ).toBe( 6 );
		await context.close();
	} );

	test( `FR-034a: when the wait is over the page is the one of scripts off, tabs in tabs too, and the wait does not start again, at ${ viewport.width }px`, async ( {
		browser,
	} ) => {
		const { context, page } = await visitWaiting( browser, {
			viewport,
			refused: true,
		} );
		const off = await visitWaiting( browser, { viewport, scripts: false } );
		const tabs = page.locator( '.cx136-waits-three' );

		await expect
			.poll( () => shownPanels( tabs ), { timeout: 10_000 } )
			.toEqual( [ true, true, true ] );
		expect( await boxesOf( page ) ).toEqual( await boxesOf( off.page ) );

		await page.setViewportSize( viewport === PHONE ? DESKTOP : PHONE );
		expect( await shownPanels( tabs ) ).toEqual( [ true, true, true ] );

		// Tabs put on the page now have no script to wait for.
		await tabs.evaluate( ( element ) =>
			element.after( element.cloneNode( true ) )
		);
		expect( await shownPanels( tabs.last() ) ).toEqual( [
			true,
			true,
			true,
		] );
		await off.context.close();
		await context.close();
	} );

	test( `FR-034a: no place on a page loses the tabs while they wait, or after, at ${ viewport.width }px`, async ( {
		browser,
	} ) => {
		const { context, page } = await visitWaiting( browser, {
			viewport,
			refused: true,
		} );
		const narrowest = () =>
			page.evaluate( ( places ) => {
				const style = document.createElement( 'style' );
				document.head.append( style );
				const widths = Object.entries( places ).map(
					( [ name, css ] ) => {
						style.textContent = css;

						return [
							name,
							Math.min(
								...[
									...document.querySelectorAll(
										'.cx136-waits'
									),
								]
									.filter( ( tabs ) =>
										tabs.checkVisibility()
									)
									.map(
										( tabs ) =>
											tabs.getBoundingClientRect().width
									)
							),
						];
					}
				);
				style.remove();

				return widths;
			}, PLACES );
		const lost = ( widths ) =>
			widths.filter( ( [ , width ] ) => width < 200 );

		expect( lost( await narrowest() ) ).toEqual( [] );
		// They were still waiting.
		expect(
			await shownPanels( page.locator( '.cx136-waits-three' ) )
		).toEqual( [ true, false, false ] );
		await expect
			.poll( () => shownPanels( page.locator( '.cx136-waits-three' ) ), {
				timeout: 10_000,
			} )
			.toEqual( [ true, true, true ] );
		expect( lost( await narrowest() ) ).toEqual( [] );
		await context.close();
	} );
}

test( 'FR-034a: whatever a site does to every animation, each panel comes back', async ( {
	browser,
} ) => {
	const visits = await Promise.all(
		[
			'* { animation-play-state: paused !important; }',
			'@layer site { * { animation-play-state: paused !important; } }',
			'* { animation-fill-mode: both !important; }',
			'* { animation-iteration-count: infinite !important; }',
			'* { animation-delay: 60s !important; }',
		].map( async ( content ) => {
			const visited = await visitWaiting( browser, { refused: true } );
			await visited.page.addStyleTag( { content } );

			return { ...visited, content };
		} )
	);

	for ( const { context, page, content } of visits ) {
		await expect
			.poll( () => shownPanels( page.locator( '.cx136-waits-three' ) ), {
				timeout: 10_000,
				message: content,
			} )
			.toEqual( [ true, true, true ] );
		await context.close();
	}
} );

test( 'FR-034a: on paper every panel is there, the script come or not', async ( {
	browser,
} ) => {
	const { context, page } = await visitWaiting( browser );
	await page.emulateMedia( { media: 'print' } );

	await expect
		.poll( () => shownPanels( page.locator( '.cx136-waits-three' ) ) )
		.toEqual( [ true, true, true ] );
	await context.close();
} );

test( 'FR-034a, FR-039: the rules are on a page with tabs that hold blocks, and not on one of old tabs', async ( {
	browser,
} ) => {
	const rules = '#corex-tabs-waiting-css, #corex-tabs-waiting-inline-css';
	const { context, page } = await visit( browser, { url: made.page.link } );
	await expect( page.locator( rules ) ).toHaveCount( 1 );
	await page.goto( made.old.link );
	await expect( page.locator( rules ) ).toHaveCount( 0 );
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

test( 'FR-035: "Advance by itself" and its seconds are set in the sidebar and saved with the block', async ( {
	page,
} ) => {
	await openInEditor( page, made.saved.id );
	await page.evaluate( () => {
		const [ tabs ] = window.wp.data
			.select( 'core/block-editor' )
			.getBlocks();
		window.wp.data
			.dispatch( 'core/block-editor' )
			.selectBlock( tabs.clientId );
		window.wp.data
			.dispatch( 'core/interface' )
			.enableComplementaryArea( 'core', 'edit-post/block' );
	} );
	const toggle = page.getByRole( 'checkbox', { name: 'Advance by itself' } );
	const seconds = page.getByRole( 'spinbutton', {
		name: 'Seconds for each tab',
	} );

	await expect( toggle ).not.toBeChecked();
	await expect( seconds ).toHaveCount( 0 );
	await toggle.check();
	await expect( seconds ).toHaveValue( '5' );
	await seconds.fill( '2' );
	await seconds.blur();
	const saved = () =>
		page.evaluate( () => {
			const { advance, seconds: kept } = window.wp.data
				.select( 'core/block-editor' )
				.getBlocks()[ 0 ].attributes;

			return { advance, seconds: kept };
		} );
	await expect.poll( saved ).toEqual( { advance: true, seconds: 4 } );
} );

test( 'FR-045, FR-047: "Open when the page loads" is off; on for one tab it is off for the others, in one undo step; the canvas shows every panel', async ( {
	page,
} ) => {
	const canvas = await openInEditor( page, made.saved.id );
	const pick = async ( index ) => {
		await page.evaluate( ( place ) => {
			const [ tabs ] = window.wp.data
				.select( 'core/block-editor' )
				.getBlocks();
			window.wp.data
				.dispatch( 'core/block-editor' )
				.selectBlock( tabs.innerBlocks[ place ].clientId );
			window.wp.data
				.dispatch( 'core/interface' )
				.enableComplementaryArea( 'core', 'edit-post/block' );
		}, index );
	};
	const setToOpen = () =>
		page.evaluate( () =>
			window.wp.data
				.select( 'core/block-editor' )
				.getBlocks()
				.map( ( tabs ) =>
					tabs.innerBlocks.map(
						( one ) => one.attributes.openByDefault
					)
				)
		);
	const content = () =>
		page.evaluate( () =>
			window.wp.data.select( 'core/editor' ).getEditedPostContent()
		);
	const toggle = page.getByRole( 'checkbox', {
		name: 'Open when the page loads',
	} );
	const second = [ false, false ];

	await pick( 1 );
	await expect( toggle ).not.toBeChecked();
	expect( await content() ).not.toContain( 'openByDefault' );
	await toggle.check();
	expect( await setToOpen() ).toEqual( [ [ false, true, false ], second ] );
	await pick( 2 );
	await expect( toggle ).not.toBeChecked();
	await toggle.check();
	expect( await setToOpen() ).toEqual( [ [ false, false, true ], second ] );
	expect( ( await content() ).match( /"openByDefault":true/g ) ).toHaveLength(
		1
	);

	await page.evaluate( () =>
		window.wp.data.dispatch( 'core/editor' ).undo()
	);
	await expect
		.poll( setToOpen )
		.toEqual( [ [ false, true, false ], second ] );
	for ( const panel of await canvas
		.locator( '.cx136-tabs > .corex-tabs__section > .corex-tabs__panel' )
		.all() ) {
		await expect( panel ).toBeVisible();
	}
} );

test( 'FR-046, FR-047: "On a phone" starts at Accordion, and Tabs is saved with the block; the canvas shows every tab at a phone\'s width', async ( {
	page,
} ) => {
	const canvas = await openInEditor( page, made.saved.id );
	await page.evaluate( () => {
		const [ tabs ] = window.wp.data
			.select( 'core/block-editor' )
			.getBlocks();
		window.wp.data
			.dispatch( 'core/block-editor' )
			.selectBlock( tabs.clientId );
		window.wp.data
			.dispatch( 'core/interface' )
			.enableComplementaryArea( 'core', 'edit-post/block' );
	} );
	const choice = page.getByRole( 'combobox', { name: 'On a phone' } );
	const content = () =>
		page.evaluate( () =>
			window.wp.data.select( 'core/editor' ).getEditedPostContent()
		);

	await expect( choice ).toHaveValue( 'accordion' );
	expect( await content() ).not.toContain( '"phone"' );
	await choice.selectOption( { label: 'Tabs' } );
	await expect.poll( content ).toContain( '"phone":"tabs"' );
	await page.evaluate( () =>
		window.wp.data.dispatch( 'core/editor' ).setDeviceType( 'Mobile' )
	);
	await expect(
		canvas.locator( '.cx136-tabs .corex-tabs__title' )
	).toHaveText( [ 'Overview', 'Pricing', 'FAQ' ] );
	for ( const panel of await canvas
		.locator( '.cx136-tabs > .corex-tabs__section > .corex-tabs__panel' )
		.all() ) {
		await expect( panel ).toBeVisible();
	}
	await choice.selectOption( { label: 'Accordion' } );
	await expect.poll( content ).not.toContain( '"phone"' );
} );
