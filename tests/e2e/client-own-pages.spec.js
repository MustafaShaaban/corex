/**
 * Corex E2E: a client site's own admin pages keep working in the new admin (spec 133, User Story 5;
 * FR-010, FR-011, SC-002, SC-003, SC-006).
 *
 * The pages come from `fixtures/corex-e2e-client-pages.php`, written from the public guide
 * (`docs-app/.../guides/option-pages.md`): two option pages, a page added with `add_submenu_page()` and
 * drawn with `AdminPage`, one drawn without it, a header action and a `corex_admin_screens` entry. The fixture answers only a
 * browser that carries its cookie.
 *
 * ENVIRONMENT-GATED: needs a running site at COREX_BASE_URL with the fixtures in its mu-plugins. What a
 * save stored, and the people without a full role, go through WP-CLI (`wpEval`); without it those are
 * skipped.
 */
const { test, expect } = require( '@playwright/test' );
const AxeBuilder = require( '@axe-core/playwright' ).default;
const {
	collectConsoleErrors,
	pinAppearance,
	signInAs,
	wpEval,
} = require( './helpers' );

const SHOP = '/wp-admin/admin.php?page=corex-page-e2e-shop';
const STOCK = '/wp-admin/admin.php?page=corex-page-e2e-stock';
const REPORTS = '/wp-admin/admin.php?page=acme-reports';
const EXPORT = '/wp-admin/tools.php?page=acme-export';
const PLAIN = '/wp-admin/admin.php?page=acme-plain';

const PAGES = [
	{ slug: 'corex-page-e2e-shop', url: SHOP, name: 'shop', group: 'Site' },
	{ slug: 'corex-page-e2e-stock', url: STOCK, name: 'stock', group: 'More' },
	{ slug: 'acme-reports', url: REPORTS, name: 'reports', group: 'More' },
];

const OPTIONS = [
	'text',
	'email',
	'url',
	'password',
	'logo',
	'mode',
	'enabled',
]
	.map( ( key ) => `'corex_e2e_client_${ key }'` )
	.join( ', ' );
const REMOVE_OPTIONS = `foreach ( [ ${ OPTIONS } ] as $name ) { delete_option( $name ); }`;

const PASSWORD = 'e2e-Client-pages-9!';
const LIMITED = 'corex-e2e-client-stock';
const OUTSIDER = 'corex-e2e-client-outsider';
const REMOVE_PEOPLE = `require_once ABSPATH . 'wp-admin/includes/user.php';
foreach ( [ '${ LIMITED }', '${ OUTSIDER }' ] as $login ) { $user = get_user_by( 'login', $login ); if ( $user ) { wp_delete_user( $user->ID ); } }`;

const WCAG_TAGS = [ 'wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa' ];

/**
 * The cookie the fixture answers, and for some tests the Arabic proof's.
 *
 * @param {import('@playwright/test').BrowserContext} context The browser.
 * @param {string}                                    baseURL Where the site is.
 */
async function asClientSite( context, baseURL ) {
	await context.addCookies( [
		{ name: 'corex_e2e_client', value: 'on', url: baseURL },
	] );
}

/**
 * A stored setting of the fixture's, or null without WP-CLI.
 *
 * @param {string} key The field's key after `e2e_client.`.
 * @return {string|null} What is stored, `(none)` when nothing is.
 */
const stored = ( key ) =>
	wpEval( `echo get_option( 'corex_e2e_client_${ key }', '(none)' );` );

/**
 * Makes one of the two people, with or without the client's ability.
 *
 * @param {string}  login Their login.
 * @param {boolean} stock Whether they hold `acme_manage_stock`.
 */
function makePerson( login, stock ) {
	const made = wpEval(
		`${ REMOVE_PEOPLE }
		$id = wp_insert_user( [ 'user_login' => '${ login }', 'user_pass' => '${ PASSWORD }', 'user_email' => '${ login }@example.com', 'role' => 'subscriber' ] );
		${ stock ? "( new WP_User( $id ) )->add_cap( 'acme_manage_stock' );" : '' }
		echo 'ok';`
	);
	test.skip( made !== 'ok', 'needs WP-CLI to make a person' );
}

const save = ( page ) =>
	page.getByRole( 'button', { name: 'Save settings' } ).click();

// The page's own heading, which says the page was drawn and not refused.
const heading = ( page ) => page.locator( '#corex-page-title' );

test.beforeAll( () => {
	wpEval( REMOVE_OPTIONS + REMOVE_PEOPLE );
} );

test.afterAll( () => {
	wpEval( REMOVE_OPTIONS + REMOVE_PEOPLE );
} );

test.beforeEach( async ( { context, baseURL } ) => {
	await asClientSite( context, baseURL );
} );

test.describe( 'each page opens cleanly (SC-006)', () => {
	for ( const { url, name } of PAGES ) {
		test( `SC-006 the ${ name } page opens with no PHP notice and no console error`, async ( {
			page,
		} ) => {
			const errors = collectConsoleErrors( page );
			const answer = await page.goto( url );
			await page.waitForLoadState( 'networkidle' );

			expect( answer.status() ).toBe( 200 );
			await expect( heading( page ) ).toHaveText(
				`Test fixture: ${ name }`
			);
			expect(
				await page.evaluate( () => window.__corexE2eClientErrors )
			).toEqual( [] );
			expect( errors ).toEqual( [] );
		} );
	}
} );

test.describe( 'each page has its place in the rail (FR-010, FR-011)', () => {
	for ( const { slug, url, name, group } of PAGES ) {
		test( `FR-011 the ${ name } page, and only it, is current, under ${ group }`, async ( {
			page,
		} ) => {
			await page.goto( url );

			const rail = page.locator( '.corex-admin__rail nav' );
			const current = rail.locator( '[aria-current="page"]' );
			await expect( current ).toHaveCount( 1 );
			await expect( current ).toHaveAttribute(
				'href',
				new RegExp( `page=${ slug }$` )
			);
			await expect(
				rail
					.getByRole( 'group', { name: group, exact: true } )
					.getByRole( 'link', { name: `Test fixture: ${ name }` } )
			).toHaveAttribute( 'aria-current', 'page' );
		} );
	}
} );

test.describe( 'the client pages wear the CoreX frame', () => {
	for ( const { url, name } of PAGES ) {
		test( `FR-010 the ${ name } page draws the rail beside its content at 1280px`, async ( {
			page,
		} ) => {
			await page.setViewportSize( { width: 1280, height: 900 } );
			await page.goto( url );

			const rail = await page
				.locator( '.corex-admin__rail' )
				.boundingBox();
			const main = await page
				.locator( '.corex-admin__main' )
				.boundingBox();
			expect( rail.x + rail.width ).toBeLessThanOrEqual( main.x + 1 );
		} );
	}
} );

test.describe( 'the frame is whole and drawn once', () => {
	for ( const { url, name } of PAGES ) {
		test( `SC-006 the ${ name } page shows one bell and its styles once`, async ( {
			page,
		} ) => {
			await page.goto( url );

			await expect( page.locator( '.corex-admin__bar' ) ).toBeVisible();
			await expect(
				page.locator( '#wp-admin-bar-corex-notifications' )
			).toBeHidden();
			await expect(
				page.locator( 'link#corex-admin-shell-css' )
			).toHaveCount( 1 );
			await expect( page.locator( 'body' ) ).toHaveClass(
				/corex-admin-screen/
			);
		} );
	}

	test( 'SC-006 an option page shows its title once, with no tabs and no stock description', async ( {
		page,
	} ) => {
		await page.goto( SHOP );

		const main = page.locator( '.corex-admin__main' );
		await expect(
			main.getByText( 'Test fixture: shop', { exact: true } )
		).toHaveCount( 1 );
		await expect( main.getByRole( 'tab' ) ).toHaveCount( 0 );
		await expect( main ).not.toContainText( 'Configure this CoreX' );
	} );
} );

test.describe( 'a framed page under Tools that loads the stylesheet itself', () => {
	test( 'SC-006 has the frame, one bell and its styles once', async ( {
		page,
	} ) => {
		const errors = collectConsoleErrors( page );
		await page.goto( EXPORT );

		await expect( heading( page ) ).toHaveText( 'Test fixture: export' );
		await expect( page.locator( 'body' ) ).toHaveClass(
			/corex-admin-screen/
		);
		await expect(
			page.getByRole( 'button', { name: /^Notifications/ } )
		).toHaveCount( 1 );
		await expect(
			page.locator( '#wp-admin-bar-corex-notifications' )
		).toBeHidden();
		await expect( page.locator( '#corex-admin-shell-css' ) ).toHaveCount(
			1
		);
		const rail = await page.locator( '.corex-admin__rail' ).boundingBox();
		const main = await page.locator( '.corex-admin__main' ).boundingBox();
		expect( rail.x + rail.width ).toBeLessThanOrEqual( main.x );
		expect( errors ).toEqual( [] );
	} );

	test( 'SC-006 its card, its toast and a colour it takes from CoreX are drawn', async ( {
		page,
	} ) => {
		await page.goto( EXPORT );

		await expect( page.locator( '.corex-surface' ) ).not.toHaveCSS(
			'background-color',
			'rgba(0, 0, 0, 0)'
		);
		await expect( page.locator( '.corex-toast' ) ).toHaveCSS(
			'position',
			'fixed'
		);
		await expect( page.locator( '#acme-own' ) ).toHaveCSS(
			'border-top-style',
			'solid'
		);
	} );

	test( 'SC-006 its menu opens and closes on a phone', async ( { page } ) => {
		await page.setViewportSize( { width: 375, height: 812 } );
		await page.goto( EXPORT );
		const list = page.locator( '.corex-admin__rail nav' );
		await expect( list ).toBeHidden();

		await page.locator( '.corex-admin__menu-open' ).click();
		await expect( list ).toBeVisible();
		await page.keyboard.press( 'Escape' );
		await expect( list ).toBeHidden();
	} );
} );

test.describe( 'a page the client draws without the frame', () => {
	test( 'SC-006 stays as WordPress draws it, with its padding and its help tab', async ( {
		page,
	} ) => {
		await page.goto( PLAIN );

		await expect(
			page.getByRole( 'heading', { name: 'Test fixture: plain' } )
		).toBeVisible();
		await expect( page.locator( 'body' ) ).not.toHaveClass(
			/corex-admin-screen/
		);
		await expect(
			page.locator( 'link#corex-admin-shell-css' )
		).toHaveCount( 0 );
		await expect( page.locator( '#wpcontent' ) ).toHaveCSS(
			'padding-left',
			'20px'
		);
		await page.getByRole( 'button', { name: 'Help' } ).click();
		await expect(
			page.getByText( 'Test fixture: how the plain page works.' )
		).toBeVisible();
	} );
} );

test.describe( 'an option page keeps what was typed', () => {
	test( 'SC-006 text, email, address and password are all kept after a reload', async ( {
		page,
	} ) => {
		await page.goto( SHOP );
		await page.getByLabel( 'Test fixture: tax ID' ).fill( 'TAX-42 "a\\b"' );
		await page
			.getByLabel( 'Test fixture: email' )
			.fill( 'shop@example.com' );
		await page
			.getByLabel( 'Test fixture: website' )
			.fill( 'https://example.com/shop?a=1' );
		await page.getByLabel( 'Test fixture: secret' ).fill( 's3cret-value' );
		await save( page );
		await page.waitForLoadState();
		await page.goto( SHOP );

		await expect( page.getByLabel( 'Test fixture: tax ID' ) ).toHaveValue(
			'TAX-42 "a\\b"'
		);
		await expect( page.getByLabel( 'Test fixture: email' ) ).toHaveValue(
			'shop@example.com'
		);
		await expect( page.getByLabel( 'Test fixture: website' ) ).toHaveValue(
			'https://example.com/shop?a=1'
		);
		// Never drawn back, and still stored.
		await expect( page.getByLabel( 'Test fixture: secret' ) ).toHaveValue(
			''
		);
		expect( await page.content() ).not.toContain( 's3cret-value' );
		const secret = stored( 'password' );
		if ( secret !== null ) {
			expect( secret ).toBe( 's3cret-value' );
		}
	} );

	test( 'SC-006 a saved password is said to be saved, and an empty one keeps it', async ( {
		page,
	} ) => {
		await page.goto( SHOP );
		await page.getByLabel( 'Test fixture: secret' ).fill( 'kept-secret' );
		await save( page );
		await page.waitForLoadState();
		await page.goto( SHOP );
		await save( page );
		await page.waitForLoadState();
		await page.goto( SHOP );

		const secret = stored( 'password' );
		if ( secret !== null ) {
			expect( secret ).toBe( 'kept-secret' );
		}
		await expect(
			page.locator( '#corex-setting-e2e_client_password' )
		).toContainText( 'A value is saved' );
	} );

	test( 'SC-006 an image address, a choice and a switch are kept, and the switch can be turned off', async ( {
		page,
	} ) => {
		const logo = 'https://example.com/logo.png';
		const enabled = page.getByRole( 'switch', {
			name: 'Test fixture: enabled',
		} );
		const mode = page.getByRole( 'combobox', {
			name: 'Test fixture: mode',
		} );

		await page.goto( STOCK );
		await page.locator( '#e2e_client_logo' ).fill( logo );
		await mode.click();
		await page.getByRole( 'option', { name: 'Test fixture live' } ).click();
		await enabled.check();
		await save( page );
		await page.waitForLoadState();
		await page.goto( STOCK );

		await expect( page.locator( '#e2e_client_logo' ) ).toHaveValue( logo );
		await expect( mode ).toContainText( 'Test fixture live' );
		await expect( enabled ).toBeChecked();

		await enabled.uncheck();
		await save( page );
		await page.waitForLoadState();
		await page.goto( STOCK );
		await expect( enabled ).not.toBeChecked();
	} );

	test( 'SC-006 saving leaves the person on the page they saved', async ( {
		page,
	} ) => {
		await page.goto( SHOP );
		await page.getByLabel( 'Test fixture: tax ID' ).fill( 'Stay here' );
		await save( page );
		await page.waitForLoadState();

		await expect( page ).toHaveURL( /page=corex-page-e2e-shop/ );
	} );

	test( 'SC-006 a save says so in the frame, on that visit only', async ( {
		page,
	} ) => {
		await page.goto( SHOP );
		await expect( page.getByText( 'Settings saved.' ) ).toHaveCount( 0 );
		await save( page );

		await expect(
			page
				.locator( '.corex-admin__content' )
				.getByRole( 'status' )
				.filter( { hasText: 'Settings saved.' } )
		).toBeVisible();
		await page.goto( SHOP );
		await expect( page.getByText( 'Settings saved.' ) ).toHaveCount( 0 );
	} );

	test( 'SC-006 a saved password can be removed', async ( { page } ) => {
		await page.goto( SHOP );
		await page.getByLabel( 'Test fixture: secret' ).fill( 'to-remove' );
		await save( page );
		const row = page.locator( '#corex-setting-e2e_client_password' );
		await row
			.getByRole( 'checkbox', {
				name: 'Remove the saved value when I save',
			} )
			.check();
		await save( page );

		await expect( row ).toContainText( 'No value saved' );
		const secret = stored( 'password' );
		if ( secret !== null ) {
			expect( secret ).toBe( '(none)' );
		}
	} );

	// The guide: "a **media picker**" and "the same control as Corex -> Settings".
	test( 'SC-006 the media field opens the media library', async ( {
		page,
	} ) => {
		await page.goto( STOCK );
		await page
			.getByRole( 'button', { name: /(Select|Change) image/ } )
			.click();

		await expect( page.locator( '.media-modal' ) ).toBeVisible( {
			timeout: 10_000,
		} );
	} );

	// The guide, "Read the values": field keys are ordinary Config dot-keys.
	test( 'SC-006 a saved value is read through Config by its key', async ( {
		page,
	} ) => {
		await page.goto( SHOP );
		await page.getByLabel( 'Test fixture: tax ID' ).fill( 'Read me back' );
		await save( page );
		await page.waitForLoadState();

		const read = wpEval(
			"echo \\Corex\\Support\\Facades\\Corex::make( \\Corex\\Support\\Config\\ConfigInterface::class )->get( 'e2e_client.text' );"
		);
		test.skip( read === null, 'needs WP-CLI to read the value' );
		expect( read ).toBe( 'Read me back' );
	} );
} );

test.describe( 'who may save an option page', () => {
	/**
	 * Posts the stock page's form as its button would, with a switch turned on.
	 *
	 * @param {import('@playwright/test').Page} page  A page showing the form.
	 * @param {string}                          logo  The image address to send.
	 * @param {string|null}                     nonce A nonce to send in place of the form's.
	 * @return {Promise<number>} The answer's status.
	 */
	async function post( page, logo, nonce = null ) {
		const { action, fields } = await page
			.locator( 'form.corex-settings-form' )
			.evaluate( ( form ) => ( {
				action: form.action,
				fields: [ ...new FormData( form ) ],
			} ) );
		const data = new FormData();
		for ( const [ name, value ] of fields ) {
			if ( name === 'e2e_client_logo' ) {
				data.append( name, logo );
			} else if ( name === 'corex_optionpage_nonce' && nonce !== null ) {
				data.append( name, nonce );
			} else {
				data.append( name, value );
			}
		}
		const answer = await page.request.post( action, {
			multipart: data,
			maxRedirects: 0,
		} );
		return answer.status();
	}

	test( 'SC-006 a save with a wrong nonce changes nothing', async ( {
		page,
	} ) => {
		test.skip(
			stored( 'logo' ) === null,
			'needs WP-CLI to read the value'
		);
		await page.goto( STOCK );
		// The same post with the form's own nonce does save, so the refusal below is the nonce's.
		await post( page, 'https://example.com/right.png' );
		expect( stored( 'logo' ) ).toBe( 'https://example.com/right.png' );

		await post( page, 'https://example.com/wrong.png', 'not-a-nonce' );

		expect( stored( 'logo' ) ).toBe( 'https://example.com/right.png' );

		// A person whose page was open too long is told that nothing was saved.
		await page.goto( STOCK );
		await page
			.locator( '[name="corex_optionpage_nonce"]' )
			.evaluate( ( field ) => {
				field.value = 'not-a-nonce';
			} );
		await page.getByRole( 'button', { name: 'Save settings' } ).click();
		await expect(
			page.getByRole( 'alert' ).getByText( 'could not be saved' )
		).toBeVisible();
	} );

	test( 'SC-006 a person without the ability can neither open the page nor save it', async ( {
		browser,
		baseURL,
	} ) => {
		// Their form and its nonce are real: the ability is taken away after the page is open.
		makePerson( LIMITED, true );
		const person = await signInAs( browser, baseURL, LIMITED, PASSWORD );
		await asClientSite( person.context(), baseURL );
		await person.goto( STOCK );
		await expect( heading( person ) ).toHaveText( 'Test fixture: stock' );
		const before = stored( 'logo' );
		wpEval(
			`( new WP_User( get_user_by( 'login', '${ LIMITED }' )->ID ) )->remove_cap( 'acme_manage_stock' );`
		);

		await post( person, 'https://example.com/refused.png' );
		expect( stored( 'logo' ) ).toBe( before );

		const answer = await person.goto( STOCK );
		expect( answer.status() ).toBe( 403 );
		await expect(
			person.locator( 'form.corex-settings-form' )
		).toHaveCount( 0 );
		await person.context().close();
	} );

	test( 'SC-006 a person with only the page ability opens it', async ( {
		browser,
		baseURL,
	} ) => {
		makePerson( LIMITED, true );
		const person = await signInAs( browser, baseURL, LIMITED, PASSWORD );
		await asClientSite( person.context(), baseURL );

		const answer = await person.goto( STOCK );

		expect( answer.status() ).toBe( 200 );
		await expect( heading( person ) ).toHaveText( 'Test fixture: stock' );
		expect(
			await person.evaluate( () => window.__corexE2eClientErrors )
		).toEqual( [] );
		await person.context().close();
	} );

	test( 'SC-006 a person with only the page ability saves it', async ( {
		browser,
		baseURL,
	} ) => {
		makePerson( OUTSIDER, true );
		const person = await signInAs( browser, baseURL, OUTSIDER, PASSWORD );
		await asClientSite( person.context(), baseURL );
		await person.goto( STOCK );
		await person
			.locator( '#e2e_client_logo' )
			.fill( 'https://example.com/theirs.png' );

		await save( person );
		await person.waitForLoadState();

		expect( stored( 'logo' ) ).toBe( 'https://example.com/theirs.png' );
		await person.context().close();
	} );
} );

test.describe( 'a header action', () => {
	test( 'SC-006 is on a CoreX screen and leads where it says', async ( {
		page,
	} ) => {
		await page.goto( '/wp-admin/admin.php?page=corex-settings' );
		const action = page
			.locator( '.corex-admin__header' )
			.getByRole( 'link', { name: 'Test fixture: open reports' } );

		await expect( action ).toBeVisible();
		await action.click();
		await expect( heading( page ) ).toHaveText( 'Test fixture: reports' );
	} );
} );

/**
 * What of the CoreX shell reaches outside the window, and how far the page scrolls sideways.
 *
 * @param {import('@playwright/test').Page} page An open page.
 * @return {Promise<{scrolls: number, outside: string[]}>} Both, empty when nothing overflows.
 */
const overflow = ( page ) =>
	page.evaluate( () => {
		const root = document.documentElement;
		const width = root.clientWidth;
		const outside = [
			...document.querySelectorAll(
				'.corex-admin__bar *, .corex-admin__main *'
			),
		]
			.filter( ( node ) => {
				const box = node.getBoundingClientRect();
				return (
					node.checkVisibility() &&
					! node.closest( '.screen-reader-text, .corex-skip-link' ) &&
					box.width > 1 &&
					( box.left < -1 || box.right > width + 1 )
				);
			} )
			.map( ( node ) => `${ node.tagName } ${ node.className }` );

		return { scrolls: root.scrollWidth - width, outside };
	} );

test.describe( 'at 375px (SC-003)', () => {
	for ( const { url, name } of PAGES ) {
		test( `SC-003 nothing on the ${ name } page scrolls sideways`, async ( {
			page,
		} ) => {
			await page.setViewportSize( { width: 375, height: 812 } );
			await page.goto( url );
			await expect( heading( page ) ).toBeVisible();

			expect( await overflow( page ) ).toEqual( {
				scrolls: 0,
				outside: [],
			} );
		} );
	}
} );

test.describe( 'in Arabic', () => {
	for ( const { url, name } of PAGES ) {
		test( `SC-002 the ${ name } page is right to left with nothing overflowing`, async ( {
			page,
			context,
			baseURL,
		} ) => {
			await context.addCookies( [
				{ name: 'corex_e2e_locale', value: 'ar', url: baseURL },
			] );
			for ( const width of [ 1280, 375 ] ) {
				await page.setViewportSize( { width, height: 812 } );
				await page.goto( url );

				await expect( page.locator( 'html' ) ).toHaveAttribute(
					'dir',
					'rtl'
				);
				await expect( page.locator( '.corex-admin' ) ).toHaveCSS(
					'direction',
					'rtl'
				);
				expect( await overflow( page ), `${ width }px` ).toEqual( {
					scrolls: 0,
					outside: [],
				} );
			}
		} );
	}
} );

test.describe( 'axe (SC-002)', () => {
	for ( const theme of [ 'light', 'dark' ] ) {
		for ( const { url, name } of PAGES ) {
			test( `SC-002 axe finds nothing on the ${ name } page in ${ theme }`, async ( {
				page,
			} ) => {
				await page.goto( url );
				await pinAppearance( page, theme, 'ltr' );

				const { violations } = await new AxeBuilder( { page } )
					.include( '.corex-admin' )
					.withTags( WCAG_TAGS )
					.analyze();
				expect(
					violations.map(
						( { id, nodes } ) =>
							`${ id }: ${ nodes
								.map( ( node ) => node.target.join( ' ' ) )
								.join( ', ' ) }`
					)
				).toEqual( [] );
			} );
		}
	}
} );
