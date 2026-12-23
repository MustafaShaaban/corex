/**
 * Corex E2E: the Overview (spec 133 slice 4, user story 2; FR-030 to FR-037, FR-050 to FR-052).
 *
 * The unit and integration suites hold each number, sentence and state. This holds what a person
 * does here: choose a period and a form, with a script and without, read the chart as a table,
 * follow what needs them to the right screen, and use the page on a phone, with a keyboard, in
 * dark and light and from right to left.
 *
 * ENVIRONMENT-GATED: needs a running site at COREX_BASE_URL and `npx playwright install`.
 */
const { test, expect } = require( '@playwright/test' );
const AxeBuilder = require( '@axe-core/playwright' ).default;

const { collectConsoleErrors, pinAppearance, wpEval } = require( './helpers' );
const { wpCliServes } = require( './residue' );

test.describe.configure( { mode: 'serial' } );

const OVERVIEW = '/wp-admin/admin.php?page=corex-settings';
const PHONE = { width: 375, height: 812 };
const DESKTOP = { width: 1280, height: 900 };
const WCAG_TAGS = [ 'wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa' ];

/** A form that exists only as the slug of these four submissions, so its numbers are exact. */
const FORM = 'corex-overview-e2e';
const REMOVE_FIXTURE = `foreach ( get_posts( [ 'post_type' => 'corex_submission', 'post_status' => 'any', 'numberposts' => -1, 'fields' => 'ids', 'meta_key' => 'corex_form_slug', 'meta_value' => '${ FORM }' ] ) as $id ) { wp_delete_post( $id, true ); }`;

const submissions = ( page ) => page.locator( '[data-card="submissions"]' );
const total = ( page ) =>
	submissions( page ).locator( '.corex-overview__sum strong' );
const formFilter = ( page ) =>
	submissions( page ).getByRole( 'combobox', { name: 'Form' } );
const currentPeriod = ( page ) =>
	page
		.getByRole( 'navigation', { name: 'Period' } )
		.locator( '[aria-current="true"]' );

let seeded = false;

test.beforeAll( ( {}, testInfo ) => {
	if ( ! wpCliServes( wpEval, testInfo.project.use.baseURL ) ) {
		return;
	}
	// Three on one day and one on another, all inside the shortest period.
	seeded =
		wpEval(
			`${ REMOVE_FIXTURE } foreach ( [ 2, 2, 2, 4 ] as $i => $ago ) {` +
				" $id = wp_insert_post( [ 'post_type' => 'corex_submission', 'post_status' => 'private', 'post_title' => 'Overview e2e'," +
				" 'post_date' => current_datetime()->modify( \"-{$ago} days\" )->setTime( 12, $i )->format( 'Y-m-d H:i:s' )," +
				` 'meta_input' => [ 'corex_form_slug' => '${ FORM }', 'corex_submission_status' => 'closed', 'corex_read_at' => '1' ] ] ); } echo 'made';`
		) === 'made';
} );
test.afterAll( () => {
	if ( seeded ) {
		wpEval( REMOVE_FIXTURE );
	}
} );

test( 'FR-030, FR-031: the page opens with the state of the site, the version and four tiles', async ( {
	page,
} ) => {
	const errors = collectConsoleErrors( page );
	await page.goto( OVERVIEW );

	const header = page.locator( '.corex-admin__header' );
	await expect( header.getByRole( 'heading', { level: 1 } ) ).toContainText(
		/^(Your site is|You are|The site is|.+\.).*/
	);
	await expect( header ).toContainText( 'Overview' );
	await expect( header ).toContainText( /CoreX v\d+\.\d+\.\d+/ );

	const tiles = page.locator( 'a.corex-overview__tile' );
	await expect( tiles ).toHaveCount( 4 );
	for ( const [ tile, address ] of [
		[ 'health', /site-health\.php/ ],
		[ 'environment', /corex-operations-security&tab=environment/ ],
		[ 'login', /corex-operations-security&tab=login/ ],
		[ 'addons', /corex-addons/ ],
	] ) {
		await expect(
			page.locator( `a[data-tile="${ tile }"]` )
		).toHaveAttribute( 'href', address );
	}
	expect( errors, errors.join( '\n' ) ).toEqual( [] );
} );

test( 'FR-032: every item that needs somebody opens a screen that is there, and only the first is a button', async ( {
	page,
} ) => {
	await page.goto( OVERVIEW );
	const card = page.locator( '[data-card="needs"]' );
	const links = await card
		.locator( '[data-need] a' )
		.evaluateAll( ( all ) => all.map( ( link ) => link.href ) );
	if ( links.length === 0 ) {
		await expect( card ).toContainText(
			/Nothing needs you|Could not check/
		);
		return;
	}
	await expect( card.locator( 'a.corex-overview__button' ) ).toHaveCount( 1 );

	for ( const address of links ) {
		const answer = await page.goto( address );
		expect( answer.status(), address ).toBe( 200 );
		// The screen that was asked for, not a redirect to another.
		expect( new URL( page.url() ).searchParams.get( 'page' ) ).toBe(
			new URL( address ).searchParams.get( 'page' )
		);
	}
} );

test( 'FR-033: Open, Yours and Unread open the inbox on what they counted', async ( {
	page,
} ) => {
	await page.goto( OVERVIEW );
	const links = submissions( page ).locator( '.corex-overview__inbox a' );
	await expect( links ).toHaveCount( 3 );
	await expect( links.nth( 0 ) ).toHaveAttribute( 'href', /status=open$/ );
	await expect( links.nth( 1 ) ).toHaveAttribute( 'href', /owner=user/ );
	await expect( links.nth( 2 ) ).toHaveAttribute( 'href', /unread=1/ );

	await links.nth( 0 ).click();
	await expect( page ).toHaveURL( /page=corex-submissions&status=open/ );
} );

test( 'FR-034, FR-051: the period is a link that keeps the form, and the table says what the chart says', async ( {
	page,
} ) => {
	test.skip( ! seeded, 'WP-CLI is needed to make the submissions.' );
	await page.goto( `${ OVERVIEW }&form=${ FORM }` );
	await expect( currentPeriod( page ) ).toHaveText( '30 days' );

	await page
		.getByRole( 'navigation', { name: 'Period' } )
		.getByRole( 'link', { name: '7 days' } )
		.click();
	await expect( page ).toHaveURL( new RegExp( `period=7&form=${ FORM }` ) );
	await expect( currentPeriod( page ) ).toHaveText( '7 days' );
	await expect( formFilter( page ) ).toHaveValue( FORM );
	await expect( total( page ) ).toHaveText( '4' );

	// The chart is one picture with a sentence; the table holds every day.
	await expect( submissions( page ).getByRole( 'img' ) ).toHaveAttribute(
		'aria-label',
		/^Submissions per day over 7 days: between 0 and 3, highest on \w+/
	);
	const summary = submissions( page ).getByText( 'Show as a table' );
	await summary.focus();
	await page.keyboard.press( 'Enter' );
	const table = submissions( page ).getByRole( 'table' );
	await expect( table ).toBeVisible();
	const counts = ( await table.locator( 'tbody td' ).allInnerTexts() ).map(
		Number
	);
	expect( counts ).toEqual( [ 0, 0, 1, 0, 3, 0, 0 ] );
} );

test( 'FR-033: choosing a form changes this card alone, says so, and keeps the focus and the address', async ( {
	page,
} ) => {
	test.skip( ! seeded, 'WP-CLI is needed to make the submissions.' );
	await page.goto( `${ OVERVIEW }&period=7` );
	await page.evaluate( () => ( window.stillHere = true ) );

	const select = formFilter( page );
	await select.focus();
	await select.selectOption( FORM );

	await expect( total( page ) ).toHaveText( '4' );
	await expect( page.locator( '[data-overview-status]' ) ).toHaveText(
		'4 submissions in the last 7 days'
	);
	await expect( formFilter( page ) ).toBeFocused();
	await expect( page ).toHaveURL( new RegExp( `period=7&form=${ FORM }` ) );
	expect( await page.evaluate( () => window.stillHere ) ).toBe( true );
	// The period keeps the form just chosen.
	await expect(
		page.getByRole( 'link', { name: '90 days' } )
	).toHaveAttribute( 'href', new RegExp( `form=${ FORM }` ) );
} );

test( 'FR-033: when the numbers do not load, the old ones stay under the form they are of', async ( {
	page,
} ) => {
	test.skip( ! seeded, 'WP-CLI is needed to make the submissions.' );
	await page.goto( `${ OVERVIEW }&period=7&form=${ FORM }` );
	await page.route( /admin\.php\?page=corex-settings/, ( route ) =>
		route.fulfill( { status: 500, body: '' } )
	);
	await formFilter( page ).selectOption( '' );

	const problem = submissions( page ).locator( '[data-overview-problem]' );
	await expect( problem ).toBeVisible();
	await expect( problem ).toContainText( FORM );
	await expect( formFilter( page ) ).toHaveValue( FORM );
	await expect( total( page ) ).toHaveText( '4' );
} );

test( 'FR-034: with no script the period and the form still work', async ( {
	browser,
	baseURL,
}, testInfo ) => {
	test.skip( ! seeded, 'WP-CLI is needed to make the submissions.' );
	const context = await browser.newContext( {
		baseURL,
		javaScriptEnabled: false,
		storageState: testInfo.project.use.storageState,
	} );
	const page = await context.newPage();
	await page.goto( `${ OVERVIEW }&period=7` );

	await formFilter( page ).selectOption( FORM );
	await submissions( page ).getByRole( 'button', { name: 'Show' } ).click();
	await expect( currentPeriod( page ) ).toHaveText( '7 days' );
	await expect( total( page ) ).toHaveText( '4' );

	await page.getByRole( 'link', { name: '90 days' } ).click();
	await expect( currentPeriod( page ) ).toHaveText( '90 days' );
	await expect( formFilter( page ) ).toHaveValue( FORM );
	await expect( total( page ) ).toHaveText( '4' );
	await context.close();
} );

test( 'the page reads in one order on a phone and a desktop: tiles, what needs you, submissions', async ( {
	page,
} ) => {
	await page.setViewportSize( DESKTOP );
	await page.goto( OVERVIEW );
	const boxOf = ( key ) =>
		page.locator( `[data-card="${ key }"]` ).boundingBox();

	const order = await page
		.locator( '[data-card]' )
		.evaluateAll( ( cards ) => cards.map( ( card ) => card.dataset.card ) );
	expect( order.slice( 0, 3 ) ).toEqual( [
		'tiles',
		'needs',
		'submissions',
	] );
	const [ needs, chart ] = [
		await boxOf( 'needs' ),
		await boxOf( 'submissions' ),
	];
	expect( Math.abs( needs.y - chart.y ) ).toBeLessThan( 1 );
	expect( chart.x ).toBeLessThan( needs.x );

	await page.setViewportSize( PHONE );
	expect( ( await boxOf( 'tiles' ) ).y ).toBeLessThan(
		( await boxOf( 'needs' ) ).y
	);
	expect( ( await boxOf( 'needs' ) ).y ).toBeLessThan(
		( await boxOf( 'submissions' ) ).y
	);
} );

test( 'nothing is wider than a phone, in either direction, with every table open', async ( {
	page,
} ) => {
	await page.setViewportSize( PHONE );
	await page.goto( `${ OVERVIEW }&period=90` );
	await page
		.locator( '.corex-overview details' )
		.evaluateAll( ( all ) =>
			all.forEach( ( one ) => ( one.open = true ) )
		);

	for ( const direction of [ 'ltr', 'rtl' ] ) {
		await pinAppearance( page, 'light', direction );
		const wider = await page
			.locator( '.corex-overview' )
			.evaluate( ( root ) => root.scrollWidth - root.clientWidth );
		expect( wider, direction ).toBeLessThanOrEqual( 0 );
	}
	for ( const target of await page
		.locator( '.corex-overview summary, .corex-overview__inbox a' )
		.all() ) {
		expect( ( await target.boundingBox() ).height ).toBeGreaterThanOrEqual(
			40
		);
	}
} );

test( 'FR-034: the newest day is at the end of the line in either direction', async ( {
	page,
} ) => {
	test.skip( ! seeded, 'WP-CLI is needed to make the submissions.' );
	await page.goto( `${ OVERVIEW }&period=7&form=${ FORM }` );
	const line = submissions( page ).locator( '.corex-overview__chart svg' );
	const flipped = () =>
		line.evaluate(
			( svg ) =>
				new window.DOMMatrix( window.getComputedStyle( svg ).transform )
					.a < 0
		);

	await pinAppearance( page, 'light', 'ltr' );
	expect( await flipped() ).toBe( false );
	await pinAppearance( page, 'light', 'rtl' );
	expect( await flipped() ).toBe( true );
} );

test( 'FR-034: the first day and today are written at the ends of the line in either direction', async ( {
	page,
} ) => {
	await page.goto( OVERVIEW );
	const outside = () =>
		submissions( page )
			.locator( '.corex-overview__chart svg' )
			.evaluate( ( svg ) => {
				const line = svg.getBoundingClientRect();
				const dates = svg
					.closest( '.corex-overview__chart' )
					.querySelectorAll( '.is-first, .is-last' );
				return [ ...dates ].map( ( date ) => {
					const box = date.getBoundingClientRect();
					return Math.round(
						Math.min(
							Math.abs( box.left - line.left ),
							Math.abs( box.right - line.right )
						)
					);
				} );
			} );

	for ( const direction of [ 'ltr', 'rtl' ] ) {
		await pinAppearance( page, 'light', direction );
		expect( await outside(), direction ).toEqual( [ 0, 0 ] );
	}
} );

for ( const theme of [ 'dark', 'light' ] ) {
	for ( const [ name, viewport ] of [
		[ 'desktop', DESKTOP ],
		[ 'phone', PHONE ],
	] ) {
		test( `axe finds nothing on the Overview in ${ theme } on a ${ name }`, async ( {
			page,
		} ) => {
			await page.setViewportSize( viewport );
			await page.goto( OVERVIEW );
			await page
				.locator( '.corex-overview details' )
				.evaluateAll( ( all ) =>
					all.forEach( ( one ) => ( one.open = true ) )
				);
			await pinAppearance( page, theme, 'ltr' );

			const { violations } = await new AxeBuilder( { page } )
				.include( '.corex-admin__main' )
				.withTags( WCAG_TAGS )
				.analyze();
			expect(
				violations.map(
					( { id, nodes } ) => `${ id }: ${ nodes[ 0 ].target }`
				)
			).toEqual( [] );
		} );
	}
}
