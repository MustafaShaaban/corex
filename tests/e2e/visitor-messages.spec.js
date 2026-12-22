/**
 * Spec 124, FR-007 to FR-010 (User Story 4): the messages for visitors, from the form that writes
 * them to the visitor who reads them.
 *
 * - Saved once, a message and its back-by time are what a signed-out visitor reads: on the
 *   maintenance page with its 503 and Retry-After, and in the panel where a form was.
 * - A message that is too long is refused: nothing is saved, everything typed stays, and the reason
 *   is linked to its field.
 * - The preview is the same page for a person who manages operations, and nothing for a visitor.
 * - The card and the page fit 1280 and 375, in light and dark, left to right and right to left, with
 *   no WCAG A or AA violation.
 *
 * The mode and the messages are changed on the site, so this spec must not run beside the others, and
 * it puts back what it found. It runs only when WP-CLI reaches the install COREX_BASE_URL serves.
 */
const { test, expect } = require( '@playwright/test' );
const AxeBuilder = require( '@axe-core/playwright' ).default;

const { pinAppearance, wpEval } = require( './helpers' );
const { wpCliServes } = require( './residue' );

test.describe.configure( { mode: 'serial' } );

const SCREEN =
	'/wp-admin/admin.php?page=corex-operations-security&tab=environment';
const PREVIEW = '/?corex_maintenance_preview=1';
const CARD = 'section[aria-labelledby="corex-messages-title"]';
const WCAG_TAGS = [ 'wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa' ];
const DAY = 24 * 60 * 60;
const MESSAGE = {
	maintenance: 'We are moving the shop to a new system tonight.',
	'forms-paused': 'We are testing our forms this afternoon.',
	arabic: 'ننقل المتجر الليلة إلى نظام جديد.',
};

/** The options this run found and the page it made: written by beforeAll. */
let fixture = null;

/**
 * Run PHP on the site and read the JSON it answers.
 *
 * @param {string} php The code, which echoes JSON last.
 * @return {Object|Array|string|number|null} What it answered.
 */
function ask( php ) {
	const output = wpEval( php );
	if ( output === null ) {
		throw new Error( 'WP-CLI did not answer.' );
	}
	return JSON.parse( output.trim().split( /\r?\n/ ).pop() );
}

function setMode( mode ) {
	ask( `update_option('corex_operations_mode', '${ mode }'); echo '1';` );
}

function storedMessages() {
	return ask(
		"echo wp_json_encode(get_option('corex_visitor_messages', null));"
	);
}

function forgetMessages() {
	ask( "delete_option('corex_visitor_messages'); echo '1';" );
}

/** A date and a time two days ahead, as the site's clock and the two fields write them. */
function twoDaysAhead() {
	return ask(
		"$when = new DateTimeImmutable('+2 days', wp_timezone()); echo wp_json_encode(['date' => $when->format('Y-m-d'), 'time' => $when->format('H:i')]);"
	);
}

test.beforeAll( ( {}, testInfo ) => {
	test.skip(
		! wpCliServes( wpEval, testInfo.project.use.baseURL ),
		'needs WP-CLI on the install COREX_BASE_URL serves'
	);
	fixture = ask( `
$id = wp_insert_post([
    'post_type' => 'page',
    'post_status' => 'publish',
    'post_title' => 'Visitor messages form',
    'post_content' => '<!-- wp:corex/form {"source":"registry","formSlug":"contact"} /-->',
]);
echo wp_json_encode([
    'page' => $id,
    'link' => get_permalink($id),
    'mode' => get_option('corex_operations_mode', null),
    'messages' => base64_encode(serialize(get_option('corex_visitor_messages', null))),
]);` );
} );

test.beforeEach( () => {
	forgetMessages();
} );

test.afterAll( () => {
	if ( ! fixture ) {
		return;
	}
	ask( `
wp_delete_post(${ fixture.page }, true);
${
	fixture.mode === null
		? "delete_option('corex_operations_mode');"
		: `update_option('corex_operations_mode', '${ fixture.mode }');`
}
delete_option('corex_visitor_messages');
$messages = unserialize(base64_decode('${ fixture.messages }'));
if ($messages !== null) { add_option('corex_visitor_messages', $messages, '', false); }
echo '1';` );
} );

/**
 * A signed-out visitor's page.
 *
 * @param {import('@playwright/test').Browser} browser The browser.
 * @param {Object}                             options More of the context's options.
 * @return {Promise<import('@playwright/test').Page>} The page; close its context after.
 */
async function visitor( browser, options = {} ) {
	const context = await browser.newContext( {
		storageState: { cookies: [], origins: [] },
		...options,
	} );
	return context.newPage();
}

/**
 * Ask the site to offer English and Arabic, and to answer in one of them.
 *
 * @param {import('@playwright/test').BrowserContext} context The context.
 * @param {string}                                    baseURL The site.
 * @param {string}                                    locale  'en' or 'ar'.
 */
async function offerTwoLanguages( context, baseURL, locale ) {
	const cookies = [
		{ name: 'corex_e2e_languages', value: 'two', url: baseURL },
	];
	if ( locale === 'ar' ) {
		cookies.push( {
			name: 'corex_e2e_locale',
			value: 'ar',
			url: baseURL,
		} );
	}
	await context.addCookies( cookies );
}

/**
 * The card's part for one mode.
 *
 * @param {import('@playwright/test').Page} page The screen.
 * @param {string}                          mode 'maintenance' or 'forms-paused'.
 * @return {import('@playwright/test').Locator} The part.
 */
function part( page, mode ) {
	return page.locator( `[aria-labelledby="corex-messages-${ mode }"]` );
}

async function expectNoViolations( page, selector ) {
	const { violations } = await new AxeBuilder( { page } )
		.include( selector )
		// The shell's primary button is a known contrast failure on every CoreX screen
		// (tests/e2e/quality/known-failures.json, US-BRD-02), not this card's.
		.exclude( '.button-primary' )
		.withTags( WCAG_TAGS )
		.analyze();
	expect(
		violations.map(
			( violation ) =>
				`${ violation.id }: ${ violation.nodes[ 0 ].target }`
		)
	).toEqual( [] );
}

async function expectNoSidewaysScroll( page ) {
	expect(
		await page.evaluate(
			() =>
				document.documentElement.scrollWidth -
				document.documentElement.clientWidth
		)
	).toBeLessThanOrEqual( 0 );
}

for ( const mode of [ 'maintenance', 'forms-paused' ] ) {
	test( `FR-007, FR-008: a message and a time saved for ${ mode } are what a signed-out visitor reads`, async ( {
		page,
		browser,
	} ) => {
		setMode( mode );
		const when = twoDaysAhead();
		await page.goto( SCREEN );
		const fields = part( page, mode );
		await expect(
			fields.getByText( 'Shown to visitors now' )
		).toBeVisible();
		await fields.locator( 'textarea' ).fill( MESSAGE[ mode ] );
		await fields.locator( 'input[type=date]' ).fill( when.date );
		await fields.locator( 'input[type=time]' ).fill( when.time );
		await expect(
			page.getByText(
				'You have unsaved changes. The preview shows what is saved.'
			)
		).toBeVisible();
		await page.getByRole( 'button', { name: 'Save messages' } ).click();
		await expect( page.getByText( 'Messages saved.' ) ).toBeInViewport( {
			ratio: 1,
		} );
		await expect(
			page.locator( CARD ).getByText( 'Messages for visitors' )
		).toBeInViewport( { ratio: 1 } );
		await expect( fields.locator( 'textarea' ) ).toHaveValue(
			MESSAGE[ mode ]
		);
		await expect( fields.locator( 'input[type=time]' ) ).toHaveValue(
			when.time
		);

		const reader = await visitor( browser );
		const answer = await reader.goto(
			mode === 'maintenance' ? '/' : fixture.link
		);
		await expect( reader.getByText( MESSAGE[ mode ] ) ).toBeVisible();
		await expect( reader.getByText( /Back by .+ at / ) ).toBeVisible();

		if ( mode === 'maintenance' ) {
			expect( answer.status() ).toBe( 503 );
			const seconds = Number( answer.headers()[ 'retry-after' ] );
			expect( seconds ).toBeGreaterThan( 2 * DAY - 180 );
			expect( seconds ).toBeLessThanOrEqual( 2 * DAY );
		} else {
			expect( answer.status() ).toBe( 200 );
			await expect( reader.locator( 'form.corex-form' ) ).toHaveCount(
				0
			);
		}
		await reader.context().close();
	} );
}

test( 'FR-007: a message that is too long is refused with everything typed, and its link leads to the field', async ( {
	page,
} ) => {
	setMode( 'production' );
	await page.goto( SCREEN );
	const long = 'a'.repeat( 301 );
	const field = part( page, 'maintenance' ).locator( 'textarea' );
	const other = part( page, 'forms-paused' ).locator( 'textarea' );
	await field.fill( long );
	await other.fill( MESSAGE[ 'forms-paused' ] );
	await expect( page.getByText( '301 of 300 characters' ) ).toBeVisible();
	await page.getByRole( 'button', { name: 'Save messages' } ).click();

	const alert = page.locator( `${ CARD } [role="alert"]` );
	await expect( alert ).toContainText(
		'Nothing was saved. Correct these and save again.'
	);
	await expect( alert ).toBeFocused();
	await expect( field ).toHaveValue( long );
	await expect( other ).toHaveValue( MESSAGE[ 'forms-paused' ] );
	await expect( field ).toHaveAttribute( 'aria-invalid', 'true' );
	await expect( field ).toHaveAccessibleDescription(
		/^Shorten this message to 300 characters\. It is 301\./
	);
	await alert.getByRole( 'link', { name: 'Maintenance page' } ).click();
	await expect( field ).toBeFocused();
	expect( storedMessages() ).toBeNull();
	await expectNoViolations( page, CARD );
} );

for ( const width of [ 1280, 700 ] ) {
	test( `FR-007: the refusal and what its link leads to stand clear of the admin bar (${ width }px)`, async ( {
		page,
	} ) => {
		await page.setViewportSize( { width, height: 500 } );
		await page.goto( SCREEN );
		const field = part( page, 'maintenance' ).locator( 'textarea' );
		await field.fill( 'a'.repeat( 301 ) );
		await page.getByRole( 'button', { name: 'Save messages' } ).click();

		const alert = page.locator( `${ CARD } [role="alert"]` );
		await expect( alert ).toBeFocused();
		const bar = await page.locator( '#wpadminbar' ).boundingBox();
		const barEnd = bar.y + bar.height;
		// The ring is 3px wide, 2px outside the box.
		expect( ( await alert.boundingBox() ).y - 5 ).toBeGreaterThanOrEqual(
			barEnd
		);

		await page.evaluate( () =>
			window.scrollTo( 0, document.body.scrollHeight )
		);
		await alert
			.getByRole( 'link', { name: 'Maintenance page' } )
			.evaluate( ( link ) => link.click() );
		await expect( field ).toBeFocused();
		const label = part( page, 'maintenance' ).locator( 'label' ).first();
		expect( ( await label.boundingBox() ).y ).toBeGreaterThanOrEqual(
			barEnd
		);
	} );
}

test( 'FR-007: what somebody else saved meanwhile is said, and replaced only by a second save', async ( {
	page,
} ) => {
	setMode( 'production' );
	await page.goto( SCREEN );
	await part( page, 'maintenance' )
		.locator( 'textarea' )
		.fill( MESSAGE.maintenance );
	ask( `
update_option('corex_visitor_messages', [
    'maintenance' => ['messages' => ['en-US' => 'Back at noon.']],
    'forms-paused' => ['messages' => ['en-US' => 'Call us instead.']],
], false);
echo '1';` );
	await page.getByRole( 'button', { name: 'Save messages' } ).click();

	const field = part( page, 'maintenance' ).locator( 'textarea' );
	await expect( field ).toHaveValue( MESSAGE.maintenance );
	await expect( field ).toHaveAccessibleDescription(
		/^This was changed while you had the page open\. It now says: “Back at noon\.”\. Save again to replace it\./
	);
	expect( storedMessages().maintenance.messages[ 'en-US' ] ).toBe(
		'Back at noon.'
	);

	await page.getByRole( 'button', { name: 'Save messages' } ).click();
	await expect( page.getByText( 'Messages saved.' ) ).toBeVisible();
	expect( storedMessages().maintenance.messages[ 'en-US' ] ).toBe(
		MESSAGE.maintenance
	);
	expect( storedMessages()[ 'forms-paused' ].messages[ 'en-US' ] ).toBe(
		'Call us instead.'
	);
} );

test( 'FR-007: applying a mode asks before it leaves messages that are not saved', async ( {
	page,
} ) => {
	setMode( 'production' );
	await page.goto( SCREEN );
	const field = part( page, 'maintenance' ).locator( 'textarea' );
	await field.fill( MESSAGE.maintenance );
	await page.locator( 'input[type=radio][value=development]' ).check( {
		force: true,
	} );
	const apply = page.locator( '[data-corex-mode-apply]' );
	await expect( apply ).toHaveAttribute( 'aria-disabled', 'false' );

	const asked = page.waitForEvent( 'dialog' );
	const pressed = apply.click( { noWaitAfter: true } );
	const dialog = await asked;
	expect( dialog.type() ).toBe( 'beforeunload' );
	await dialog.dismiss();
	await pressed;

	await expect( field ).toHaveValue( MESSAGE.maintenance );
	await expect( apply ).toHaveAttribute( 'aria-busy', 'false' );
	expect(
		ask( "echo wp_json_encode(get_option('corex_operations_mode'));" )
	).toBe( 'production' );
} );

test( 'FR-007: a visitor reads the line breaks of the paused notice as they were typed', async ( {
	browser,
} ) => {
	setMode( 'forms-paused' );
	ask( `
update_option('corex_visitor_messages', ['forms-paused' => ['messages' => ['en-US' => "Closed today.\\nCall us."]]], false);
echo '1';` );
	const reader = await visitor( browser );
	await reader.goto( fixture.link );
	const message = reader.getByText( 'Closed today.' );
	expect( await message.evaluate( ( line ) => line.innerText ) ).toBe(
		'Closed today.\nCall us.'
	);
	await reader.context().close();
} );

for ( const width of [ 1280, 375 ] ) {
	test( `FR-007: a short maintenance page does not scroll (${ width }px)`, async ( {
		browser,
	} ) => {
		setMode( 'maintenance' );
		const reader = await visitor( browser, {
			viewport: { width, height: 800 },
		} );
		await reader.goto( '/' );
		expect(
			await reader.evaluate(
				() => document.documentElement.scrollHeight - window.innerHeight
			)
		).toBeLessThanOrEqual( 0 );
		await reader.context().close();
	} );
}

test( 'FR-007: Clear empties the date and the time, and is offered only while there is one', async ( {
	page,
} ) => {
	await page.goto( SCREEN );
	const fields = part( page, 'forms-paused' );
	const clear = fields.getByRole( 'button', { name: 'Clear' } );
	await expect( clear ).toBeHidden();
	await fields.locator( 'input[type=time]' ).fill( '09:30' );
	await clear.click();
	await expect( fields.locator( 'input[type=time]' ) ).toHaveValue( '' );
	await expect( fields.locator( 'input[type=date]' ) ).toBeFocused();
	await expect( clear ).toBeHidden();
} );

test( 'FR-010: the preview is the maintenance page for a person who manages operations, and nothing for a visitor', async ( {
	page,
	browser,
} ) => {
	setMode( 'production' );
	await page.goto( SCREEN );
	await expect(
		page.getByRole( 'link', { name: 'Preview the maintenance page' } )
	).toHaveAttribute( 'href', /corex_maintenance_preview=1/ );

	const preview = await page.goto( PREVIEW );
	expect( preview.status() ).toBe( 503 );
	expect( preview.headers()[ 'retry-after' ] ).toBe( '3600' );
	await expect(
		page.getByRole( 'heading', { level: 1, name: 'We’ll be back soon' } )
	).toBeVisible();

	const reader = await visitor( browser );
	expect( ( await reader.goto( PREVIEW ) ).status() ).toBe( 200 );
	await expect( reader.locator( '.corex-maintenance' ) ).toHaveCount( 0 );
	await reader.context().close();
} );

for ( const theme of [ 'light', 'dark' ] ) {
	for ( const locale of [ 'en', 'ar' ] ) {
		for ( const width of [ 1280, 375 ] ) {
			test( `FR-007: the card and the page fit and are accessible (${ theme }, ${ locale }, ${ width }px)`, async ( {
				page,
				browser,
				baseURL,
			} ) => {
				setMode( 'maintenance' );
				ask( `
update_option('corex_visitor_messages', ['maintenance' => [
    'messages' => ['en-US' => '${ MESSAGE.maintenance }', 'ar' => '${ MESSAGE.arabic }'],
    'back_by' => gmdate('Y-m-d\\\\TH:i:s\\\\Z', time() + ${ 2 * DAY }),
]], false);
echo '1';` );
				const viewport = { width, height: 900 };
				await page.setViewportSize( viewport );
				await offerTwoLanguages( page.context(), baseURL, locale );
				await page.goto( SCREEN );
				await pinAppearance(
					page,
					theme,
					locale === 'ar' ? 'rtl' : 'ltr'
				);
				await expect(
					part( page, 'maintenance' ).locator( 'textarea' )
				).toHaveCount( 2 );
				await expect(
					part( page, 'maintenance' ).locator( 'textarea[lang=ar]' )
				).toHaveAttribute( 'dir', 'rtl' );
				await expectNoSidewaysScroll( page );
				await expectNoViolations( page, CARD );

				const reader = await visitor( browser, {
					viewport,
					colorScheme: theme,
				} );
				await offerTwoLanguages( reader.context(), baseURL, locale );
				await reader.goto( '/' );
				await expect(
					reader.locator( '[lang=ar][dir=rtl]', {
						hasText: MESSAGE.arabic,
					} )
				).toBeVisible();
				await expect(
					reader.getByText( MESSAGE.maintenance )
				).toBeVisible();
				await expectNoSidewaysScroll( reader );
				await expectNoViolations( reader, 'main' );
				await reader.context().close();
			} );
		}
	}
}
