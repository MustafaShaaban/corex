/**
 * Corex E2E — Settings that save what you changed (spec 119, R3.4).
 *
 * The integration suite holds what a save writes. This holds what a person meets: the pages under
 * Settings in the rail, a save bar that knows about unsaved changes and puts them back, the
 * question before leaving, a save that lands on its page and is not sent again on reload, a refused
 * value kept in its field, a save that did not go through said and its edits kept, switches that
 * read On or Off and answer Space, a saved secret removed with a confirmation, a card whose add-on
 * is off, the retention periods, and a page that works without scripts (spec 133, FR-030 to FR-041).
 *
 * ENVIRONMENT-GATED: needs a running site at COREX_BASE_URL and `npx playwright install`. The
 * steps that set or read a stored value go through WP-CLI (`wpEval`); without it they are skipped.
 */
const { test, expect } = require( '@playwright/test' );
const { collectConsoleErrors, wpEval } = require( './helpers' );

const PAGE = '/wp-admin/admin.php?page=corex-settings-config';

/** The save button, which names its page: Save media, Save data retention. */
const SAVE = /^Save /;

/** WordPress's plugin functions, which a WP-CLI eval does not load by itself. */
const PLUGIN_API = "require_once ABSPATH . 'wp-admin/includes/plugin.php'; ";

/**
 * A stored setting, read through WP-CLI; null without it.
 *
 * @param {string} option The option's name.
 * @return {string|null} Its value.
 */
function storedOption( option ) {
	return wpEval( `echo (string) get_option( '${ option }', '' );` );
}

/**
 * Puts an option back as it was, or deletes it when it was not there.
 *
 * @param {string}      option The option's name.
 * @param {string|null} value  What it held.
 */
function restoreOption( option, value ) {
	wpEval(
		value === null || value === ''
			? `delete_option( '${ option }' );`
			: `update_option( '${ option }', ${ JSON.stringify( value ) } );`
	);
}

test.describe( 'each Settings page saves on its own', () => {
	test( 'the pages are under Settings in the rail, and the open one is marked', async ( {
		page,
	} ) => {
		const errors = collectConsoleErrors( page );
		await page.goto( `${ PAGE }&section=email` );

		const pages = page.locator( '.corex-admin__subnav' );
		await expect( pages.getByRole( 'link' ) ).toHaveText( [
			'Brand & appearance',
			'Email & forms',
			'Media',
			'Performance checks',
			'Data retention',
			'Advanced',
		] );
		await expect( pages.locator( '[aria-current="page"]' ) ).toHaveText(
			'Email & forms'
		);
		await expect( page.locator( 'h1' ) ).toHaveText( 'Email & forms' );
		expect( errors ).toEqual( [] );
	} );

	test( 'the bar follows an edit, and Discard puts the page back without a reload', async ( {
		page,
	} ) => {
		await page.goto( PAGE );
		const bar = page.locator( '[data-corex-savebar]' );
		const tagline = page.locator( '#brand_tagline' );
		const before = await tagline.inputValue();

		await expect( bar ).toContainText( 'No changes' );
		await expect(
			bar.getByRole( 'button', { name: SAVE } )
		).toBeDisabled();
		await expect(
			bar.getByRole( 'button', { name: 'Discard' } )
		).toBeDisabled();

		await tagline.fill( `${ before } and more` );
		await expect( bar ).toContainText( '1 unsaved change' );
		await expect( bar.getByRole( 'button', { name: SAVE } ) ).toBeEnabled();

		const discard = bar.getByRole( 'button', { name: 'Discard' } );
		await discard.click();
		await expect( tagline ).toHaveValue( before );
		await expect( bar ).toContainText( 'No changes' );
		// It has nothing left to do, and still has the focus: whoever pressed it is not lost.
		await expect( discard ).toBeDisabled();
		await expect( discard ).toBeFocused();
	} );

	test( 'leaving with unsaved changes asks first, and staying keeps the edit', async ( {
		page,
	} ) => {
		await page.goto( PAGE );
		const tagline = page.locator( '#brand_tagline' );
		await tagline.fill( 'Not saved yet' );

		const media = page
			.locator( '.corex-admin__subnav' )
			.getByRole( 'link', { name: 'Media' } );
		const question = page.getByRole( 'dialog', {
			name: 'Leave without saving?',
		} );

		await media.click();
		const stay = question.getByRole( 'button', { name: 'Stay here' } );
		await expect( stay ).toBeFocused();
		await stay.click();
		await expect( question ).toBeHidden();
		await expect( media ).toBeFocused();
		await expect( tagline ).toHaveValue( 'Not saved yet' );

		// Leaving on purpose goes there, and the browser does not ask a second time.
		await media.click();
		await question
			.getByRole( 'button', { name: 'Leave without saving' } )
			.click();
		await expect( page ).toHaveURL( /section=media$/ );
	} );

	test( 'closing the tab with unsaved changes is the browser asking', async ( {
		page,
	} ) => {
		await page.goto( PAGE );
		await page.locator( '#brand_tagline' ).fill( 'Not saved yet' );
		let asked = '';
		page.once( 'dialog', ( dialog ) => {
			asked = dialog.type();
			dialog.accept();
		} );
		await page.reload();
		expect( asked ).toBe( 'beforeunload' );
	} );

	test( 'a save lands on its page, says so, and a reload sends nothing again', async ( {
		page,
	} ) => {
		const before = storedOption( 'corex_brand_tagline' );
		await page.goto( `${ PAGE }&section=general` );
		const typed = `Saved by the browser suite ${ Date.now() }`;
		await page.locator( '#brand_tagline' ).fill( typed );

		await page.getByRole( 'button', { name: SAVE } ).click();
		await expect( page ).toHaveURL( /section=general$/ );
		await expect( page.locator( '.corex-toast' ) ).toContainText(
			'Settings saved.'
		);
		await expect( page.locator( '[data-corex-savebar]' ) ).toContainText(
			'All changes saved'
		);
		await expect( page.locator( '#brand_tagline' ) ).toHaveValue( typed );

		// A reload is a plain GET: no form is sent again, and the message has been said.
		const reload = await page.reload();
		expect( reload.request().method() ).toBe( 'GET' );
		await expect( page.locator( '.corex-toast' ) ).toHaveCount( 0 );

		restoreOption( 'corex_brand_tagline', before );
	} );

	// One person saving two pages, in two tabs or two browsers, before either page is drawn
	// again. Each save's result used to wait in one place per person, so the second overwrote the
	// first and the first page said nothing (DECISIONS #646). The two posts are sent without
	// following their redirects, then each redirect is opened: the order two tabs can meet.
	test( 'two saves made before either page is drawn each say what they did', async ( {
		page,
	} ) => {
		const saved = wpEval(
			"update_option( 'corex_insights_cloudflare_token', 'e2e-token-to-remove' ); echo 'ok';"
		);
		test.skip( saved !== 'ok', 'needs WP-CLI to save a secret first' );
		const before = storedOption( 'corex_brand_tagline' );

		/**
		 * Posts a page's form as its button would, with the changes on top, and answers where
		 * the save sends the browser.
		 *
		 * @param {string}                section The page.
		 * @param {Object<string,string>} changes Field name => value.
		 * @return {Promise<string>} The address of the redirect.
		 */
		const postWithoutFollowing = async ( section, changes ) => {
			await page.goto( `${ PAGE }&section=${ section }` );
			const form = page.locator( 'form.corex-settings-form' );
			const { action, fields } = await form.evaluate( ( element ) => ( {
				action: element.action,
				fields: [ ...new FormData( element ) ],
			} ) );
			const data = new FormData();
			for ( const [ name, value ] of fields ) {
				if ( ! ( name in changes ) ) {
					data.append( name, value );
				}
			}
			for ( const [ name, value ] of Object.entries( changes ) ) {
				data.append( name, value );
			}
			const answer = await page.request.post( action, {
				multipart: data,
				maxRedirects: 0,
			} );
			expect( answer.status() ).toBe( 303 );

			return answer.headers().location;
		};

		try {
			const insights = await postWithoutFollowing( 'insights', {
				'corex_remove_secret[]': 'insights.cloudflare.token',
			} );
			const general = await postWithoutFollowing( 'general', {
				brand_tagline: `Saved second by the browser suite ${ Date.now() }`,
			} );

			await page.goto( insights );
			await expect( page.locator( '.corex-toast' ) ).toContainText(
				'API token was removed.'
			);
			await page.goto( general );
			await expect( page.locator( '.corex-toast' ) ).toContainText(
				'Settings saved.'
			);
		} finally {
			restoreOption( 'corex_brand_tagline', before );
			restoreOption( 'corex_insights_cloudflare_token', null );
		}
	} );

	test( 'a refused value is named, stays in its field and stays unsaved', async ( {
		page,
	} ) => {
		await page.goto( `${ PAGE }&section=general` );
		await page.locator( '#brand_email' ).fill( 'sales@' );
		await page.getByRole( 'button', { name: SAVE } ).click();

		const toast = page.locator( '.corex-toast' );
		await expect( toast ).toHaveAttribute( 'role', 'alert' );
		await expect( toast ).toContainText( 'Contact email was not changed' );
		await expect( toast ).toContainText( 'sales@' );
		await expect( toast ).toBeFocused();
		// In the page above the cards, not over the field it is about.
		const said = await toast.boundingBox();
		const card = await page
			.locator( '.corex-settings-card' )
			.first()
			.boundingBox();
		expect( said.y + said.height ).toBeLessThanOrEqual( card.y );
		expect(
			await toast.evaluate(
				( node ) => window.getComputedStyle( node ).position
			)
		).toBe( 'static' );
		await expect( page.locator( '#brand_email' ) ).toHaveValue( 'sales@' );
		await expect( page.locator( '[data-corex-savebar]' ) ).toContainText(
			'1 unsaved change'
		);
	} );

	test( 'a save that does not go through says so and keeps the edit', async ( {
		page,
	} ) => {
		await page.goto( `${ PAGE }&section=general` );
		await page.locator( '#brand_tagline' ).fill( 'Kept through a failure' );
		await page.route(
			( url ) => url.toString().includes( 'page=corex-settings-config' ),
			( route ) =>
				route.request().method() === 'POST'
					? route.fulfill( { status: 500, body: 'failure' } )
					: route.continue()
		);

		await page.getByRole( 'button', { name: SAVE } ).click();
		await expect(
			page.locator( '[data-corex-savebar-error]' )
		).toContainText( 'did not go through' );
		await expect( page.locator( '#brand_tagline' ) ).toHaveValue(
			'Kept through a failure'
		);
		await expect(
			page.getByRole( 'button', { name: SAVE } )
		).toBeFocused();

		// Discard leaves nothing to save, so nothing that failed to.
		await page.getByRole( 'button', { name: 'Discard' } ).click();
		await expect(
			page.locator( '[data-corex-savebar-error]' )
		).toBeHidden();
	} );
} );

test.describe( 'on/off settings are switches', () => {
	test( 'a switch reads On or Off, is named by its label and answers Space', async ( {
		page,
	} ) => {
		await page.goto( `${ PAGE }&section=email` );
		const live = page.getByRole( 'switch', {
			name: 'Live delivery',
		} );
		const word = page
			.locator( '.corex-switch' )
			.filter( { has: live } )
			.locator( '.corex-switch__state span:visible' );
		const was = await live.isChecked();

		await expect( word ).toHaveText( was ? 'On' : 'Off' );
		await live.focus();
		await page.keyboard.press( 'Space' );
		await expect( live ).toBeChecked( { checked: ! was } );
		await expect( word ).toHaveText( was ? 'Off' : 'On' );
		await expect(
			page.locator(
				'input[type="checkbox"]:not([role="switch"]):visible'
			)
		).toHaveCount( 0 );
	} );
} );

test.describe( 'a saved secret can be removed', () => {
	test( 'Remove asks, the save deletes the secret, and the field says none is saved', async ( {
		page,
	} ) => {
		const saved = wpEval(
			"update_option( 'corex_insights_cloudflare_token', 'e2e-token-to-remove' ); echo 'ok';"
		);
		test.skip( saved !== 'ok', 'needs WP-CLI to save a secret first' );

		await page.goto( `${ PAGE }&section=insights` );
		await expect( page.locator( 'body' ) ).not.toContainText(
			'e2e-token-to-remove'
		);
		const field = page.locator(
			'#corex-setting-insights_cloudflare_token'
		);
		await expect( field ).toContainText( 'A value is saved' );

		// The box to tick is for a page without scripts; here the button stands in for it.
		await expect( field.locator( 'input[type="checkbox"]' ) ).toBeHidden();

		await field.getByRole( 'button', { name: 'Remove' } ).click();
		const question = page.getByRole( 'dialog', {
			name: 'Remove the saved value?',
		} );
		await expect( question ).toContainText( 'security scan stops' );
		await question.getByRole( 'button', { name: 'Remove' } ).click();
		await expect( field ).toContainText( 'Removed when you save.' );

		await page.getByRole( 'button', { name: SAVE } ).click();
		await expect( page.locator( '.corex-toast' ) ).toContainText(
			'API token was removed.'
		);
		await expect(
			page.locator( '#corex-setting-insights_cloudflare_token' )
		).toContainText( 'No value saved' );
		expect( storedOption( 'corex_insights_cloudflare_token' ) ).toBe( '' );
	} );
} );

test.describe( 'a card whose add-on is off', () => {
	test( 'says so, is read-only and links to the add-on, and the rest of its page still saves', async ( {
		page,
	} ) => {
		const was = wpEval(
			PLUGIN_API +
				"echo is_plugin_active( 'corex-guides/corex-guides.php' ) ? 'on' : 'off';"
		);
		test.skip( was === null, 'needs WP-CLI to turn an add-on off' );
		wpEval(
			PLUGIN_API +
				"deactivate_plugins( 'corex-guides/corex-guides.php' );"
		);

		try {
			// The address Guides had as a page of its own (spec 133, FR-033).
			await page.goto( `${ PAGE }&section=guides` );
			await expect( page ).toHaveURL(
				/section=email#corex-settings-card-guides$/
			);
			const card = page.locator( '#corex-settings-card-guides' );
			await expect( card ).toContainText(
				'Corex Guides is off. These settings apply when it is on.'
			);
			await expect(
				page.locator( '#guides_support_email' )
			).toHaveAttribute( 'readonly', '' );
			await expect(
				page.locator( '#mail_from_name' )
			).not.toHaveAttribute( 'readonly', '' );
			await expect(
				page.locator( '[data-corex-savebar]' )
			).toBeVisible();

			await card.getByRole( 'link', { name: 'Open Add-ons' } ).click();
			await expect( page ).toHaveURL(
				/page=corex-addons#corex-addon-corex-guides$/
			);
			await expect(
				page.locator( '#corex-addon-corex-guides' )
			).toBeVisible();
		} finally {
			if ( was === 'on' ) {
				wpEval(
					PLUGIN_API +
						"activate_plugin( 'corex-guides/corex-guides.php' );"
				);
			}
		}
	} );
} );

test.describe( 'data retention', () => {
	test( 'the periods save here, and one out of range is refused', async ( {
		page,
	} ) => {
		const was = storedOption( 'corex_retention_submissions_days' );
		test.skip( was === null, 'needs WP-CLI to put the period back' );
		try {
			await page.goto( `${ PAGE }&section=retention` );
			const days = page.getByLabel( 'Keep for days', { exact: true } );
			await days.fill( '3649' );
			await page.getByRole( 'button', { name: SAVE } ).click();
			await expect( page.locator( '.corex-toast' ) ).toContainText(
				'Settings saved.'
			);
			await expect( days ).toHaveValue( '3649' );

			await days.evaluate( ( field ) => {
				field.form.noValidate = true;
			} );
			await days.fill( '99999' );
			await page.getByRole( 'button', { name: SAVE } ).click();
			await expect( page.locator( '.corex-toast' ) ).toContainText(
				'was not changed'
			);
			await expect( days ).toHaveAttribute( 'aria-invalid', 'true' );
			expect( storedOption( 'corex_retention_submissions_days' ) ).toBe(
				'3649'
			);
		} finally {
			restoreOption( 'corex_retention_submissions_days', was );
		}
	} );

	test( 'Apply it now asks to be confirmed, and answers on this page (FR-041)', async ( {
		page,
	} ) => {
		const was = storedOption( 'corex_retention_submissions_days' );
		test.skip( was === null, 'needs WP-CLI to put the period back' );
		try {
			restoreOption( 'corex_retention_submissions_days', '1' );
			await page.goto( `${ PAGE }&section=retention` );
			const apply = page.locator( '#corex-settings-card-apply' );
			const confirm = apply.getByRole( 'checkbox', { name: /^Confirm/ } );
			test.skip(
				( await confirm.count() ) === 0,
				'needs a submission older than a day'
			);
			// A long label beside it must not squash the box.
			const box = await confirm.boundingBox();
			expect( Math.round( box.width ) ).toBe( Math.round( box.height ) );

			// Not confirmed: nothing is changed, and the page says why.
			await apply
				.getByRole( 'button', { name: 'Apply retention now' } )
				.click();
			await expect( page ).toHaveURL( /section=retention/ );
			await expect( apply ).toContainText( /confirm/i );
			await expect(
				apply.locator( '.corex-settings-notice' )
			).toBeVisible();
		} finally {
			restoreOption( 'corex_retention_submissions_days', was );
		}
	} );
} );

/**
 * Every control of the form Tab reaches before the save bar, and how far each lies under it.
 *
 * @param {Object} page The page the form is on.
 */
async function tabThrough( page ) {
	const stops = [];
	for ( let press = 0; press < 80; press++ ) {
		await page.keyboard.press( 'Tab' );
		const stop = await page
			.locator( ':focus' )
			.first()
			.evaluate( ( at ) => {
				const bar = at.ownerDocument.querySelector(
					'[data-corex-savebar]'
				);
				return {
					inForm: Boolean( at.closest( '.corex-settings-form' ) ),
					inBar: bar.contains( at ),
					name: at.id || at.textContent.trim(),
					under:
						at.getBoundingClientRect().bottom -
						bar.getBoundingClientRect().top,
				};
			} );
		if ( stop.inBar ) {
			break;
		}
		if ( stop.inForm ) {
			stops.push( stop );
		}
	}
	return stops;
}

test.describe( 'the save bar covers nothing (WCAG 2.4.11)', () => {
	for ( const [ width, height ] of [
		[ 1280, 900 ],
		[ 1280, 700 ],
		[ 375, 812 ],
	] ) {
		test( `no control has the focus under the bar at ${ width }x${ height }`, async ( {
			page,
		} ) => {
			await page.setViewportSize( { width, height } );
			for ( const section of [ 'general', 'email', 'insights' ] ) {
				await page.goto( `${ PAGE }&section=${ section }` );
				await page.locator( '.corex-admin h1' ).evaluate( ( title ) => {
					title.tabIndex = -1;
					title.focus();
				} );
				const stops = await tabThrough( page );
				expect( stops.length, section ).toBeGreaterThan( 4 );
				expect(
					stops
						.filter( ( { under } ) => under > 0 )
						.map( ( { name } ) => `${ section }: ${ name }` )
				).toEqual( [] );
			}
		} );
	}

	test( 'nor when it is taller, saying that a save failed', async ( {
		page,
	} ) => {
		await page.setViewportSize( { width: 375, height: 667 } );
		await page.goto( `${ PAGE }&section=general` );
		await page.locator( '#brand_tagline' ).fill( 'Not saved' );
		await page.route(
			( url ) => url.toString().includes( 'page=corex-settings-config' ),
			( route ) =>
				route.request().method() === 'POST'
					? route.fulfill( { status: 500, body: 'failure' } )
					: route.continue()
		);
		await page.getByRole( 'button', { name: SAVE } ).click();
		await expect(
			page.locator( '[data-corex-savebar-error]' )
		).toBeVisible();
		await page.locator( '.corex-admin h1' ).evaluate( ( title ) => {
			title.tabIndex = -1;
			title.focus();
		} );
		const stops = await tabThrough( page );
		expect( stops.length ).toBeGreaterThan( 4 );
		expect(
			stops
				.filter( ( { under } ) => under > 0 )
				.map( ( { name } ) => name )
		).toEqual( [] );
	} );

	test( 'on a low window it is part of the page', async ( { page } ) => {
		await page.setViewportSize( { width: 812, height: 375 } );
		await page.goto( `${ PAGE }&section=general` );
		const bar = page.locator( '[data-corex-savebar]' );
		expect(
			await bar.evaluate(
				( node ) => window.getComputedStyle( node ).position
			)
		).toBe( 'static' );
	} );
} );

test.describe( 'the appearance control', () => {
	test( 'takes a click at the edge of an option as that option', async ( {
		page,
	} ) => {
		await page.goto( `${ PAGE }&section=general` );
		const options = page.locator( '.corex-segmented__option' );
		await options.first().scrollIntoViewIfNeeded();
		for ( let index = 0; index < ( await options.count() ); index++ ) {
			const option = options.nth( index );
			const box = await option.boundingBox();
			for ( const x of [ box.x + 1, box.x + box.width - 1.5 ] ) {
				// From another option each time, so that a click that does nothing is seen.
				await options.nth( ( index + 1 ) % 3 ).click();
				await page.mouse.click( x, box.y + box.height / 2 );
				await expect( option.locator( 'input' ) ).toBeChecked();
			}
		}
	} );
} );

test.describe( 'without scripts', () => {
	test.use( { javaScriptEnabled: false } );

	test( 'a page saves with its own button and shows the result', async ( {
		page,
	} ) => {
		const before = storedOption( 'corex_brand_address' );
		await page.goto( `${ PAGE }&section=general` );
		await page.locator( '#brand_address' ).fill( 'No-script Street 1' );
		await page.getByRole( 'button', { name: SAVE } ).click();

		// The save's id stays in the address here: taking it out is the script's job.
		await expect( page ).toHaveURL(
			/section=general&corex_saved=[a-f0-9-]+$/
		);
		await expect( page.locator( '.corex-toast' ) ).toContainText(
			'Settings saved.'
		);
		await expect( page.locator( '#brand_address' ) ).toHaveValue(
			'No-script Street 1'
		);

		restoreOption( 'corex_brand_address', before );
	} );
} );

test.describe( 'at phone width', () => {
	test.use( { viewport: { width: 375, height: 812 } } );

	test( 'no page scrolls sideways, and the Section list opens each page', async ( {
		page,
	} ) => {
		for ( const section of [
			'general',
			'email',
			'media',
			'insights',
			'retention',
			'advanced',
		] ) {
			await page.goto( `${ PAGE }&section=${ section }` );
			const overflow = await page.evaluate(
				() =>
					document.documentElement.scrollWidth -
					document.documentElement.clientWidth
			);
			expect( overflow, section ).toBeLessThanOrEqual( 0 );
			await expect(
				page.getByRole( 'combobox', { name: 'Section' } )
			).toHaveValue( section );
		}

		// A page that is not there has no name in the list to stand on.
		await page.goto( `${ PAGE }&section=no-such-page` );
		const none = page.getByRole( 'combobox', { name: 'Section' } );
		await expect( none ).toHaveValue( '' );
		await expect( none.locator( 'option:checked' ) ).toHaveText(
			'Choose a page'
		);
		await page.goto( `${ PAGE }&section=advanced` );

		// Without a pointer the choice waits for Open, so arrowing through the list goes nowhere.
		const list = page.getByRole( 'combobox', { name: 'Section' } );
		await list.focus();
		await list.selectOption( 'retention' );
		await expect( page ).toHaveURL( /section=advanced$/ );
		// Open is out of sight until the keyboard reaches it; then it is as tall as the list.
		await page.keyboard.press( 'Tab' );
		const open = page.getByRole( 'button', { name: 'Open', exact: true } );
		await expect( open ).toBeFocused();
		const button = await open.boundingBox();
		expect( button.width ).toBeGreaterThan( 40 );
		expect( button.height ).toBe( ( await list.boundingBox() ).height );
		await page.keyboard.press( 'Enter' );
		await expect( page.locator( 'h1' ) ).toHaveText( 'Data retention' );
	} );

	test( 'the bar stays in reach, and its buttons wrap when the text is at 200%', async ( {
		page,
	} ) => {
		await page.goto( `${ PAGE }&section=general` );
		const bar = page.locator( '[data-corex-savebar]' );
		const edge = async () => {
			const box = await bar.boundingBox();
			return Math.round( box.y + box.height );
		};
		expect( await edge() ).toBe( 812 );

		await page.addStyleTag( { content: 'html { font-size: 200%; }' } );
		// That large it would cover the fields, so it waits at the end of the page.
		await expect( bar ).toHaveCSS( 'position', 'static' );
		const save = page.getByRole( 'button', { name: SAVE } );
		await save.scrollIntoViewIfNeeded();
		const box = await save.boundingBox();
		expect( box.x ).toBeGreaterThanOrEqual( 0 );
		expect( box.x + box.width ).toBeLessThanOrEqual( 375 );
		expect(
			await save.evaluate(
				( node ) => node.scrollWidth - node.clientWidth
			)
		).toBeLessThanOrEqual( 0 );
	} );
} );

test.describe( 'at phone width with the text at 200%', () => {
	test.use( { viewport: { width: 375, height: 812 } } );

	for ( const [ section, words ] of [
		[ 'retention', '.corex-kept-records tbody td' ],
		[ 'media', '.corex-media-conversion__summary' ],
	] ) {
		test( `${ section }: what stands beside a name or a button goes under it, and can be read`, async ( {
			page,
		} ) => {
			await page.goto( `${ PAGE }&section=${ section }` );
			await page.addStyleTag( { content: 'html { font-size: 200%; }' } );
			for ( const line of await page.locator( words ).all() ) {
				expect( ( await line.boundingBox() ).width ).toBeGreaterThan(
					200
				);
			}
			for ( const button of await page
				.locator( '.corex-settings-page .button:visible' )
				.all() ) {
				const box = await button.boundingBox();
				expect( box.x + box.width ).toBeLessThanOrEqual( 375 );
			}
		} );
	}
} );

test.describe( 'the Media library can be converted from the admin', () => {
	test( 'a conversion starts, is followed to its end, and says what it did', async ( {
		page,
	} ) => {
		await page.goto( `${ PAGE }&section=media` );
		const panel = page.locator( '[data-corex-media-conversion]' );
		test.skip(
			( await panel.getAttribute( 'data-available' ) ) !== '1',
			'this server cannot write WebP, or conversion is off'
		);

		await panel
			.getByRole( 'button', { name: 'Convert the library' } )
			.click();
		await expect(
			panel.locator( '[data-corex-conversion-summary]' )
		).toContainText(
			/Finished on .+ converted, .+ skipped, .+ failed, of .+ images\./,
			{ timeout: 60_000 }
		);
		await expect(
			panel.getByRole( 'button', { name: 'Cancel' } )
		).toBeHidden();

		// Reopened, the page shows the same run.
		await page.reload();
		await expect(
			panel.locator( '[data-corex-conversion-summary]' )
		).toContainText( 'Finished on' );
	} );
} );
