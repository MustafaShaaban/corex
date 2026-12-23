/**
 * The frame around every CoreX admin screen (spec 133 slice 2, FR-010 to FR-016): the grouped rail,
 * WordPress's menu, the mode badge, "Skip to content", and the list on a phone.
 */

const { test, expect } = require( '@playwright/test' );
const { collectConsoleErrors, wpEval } = require( './helpers' );

const OVERVIEW = '/wp-admin/admin.php?page=corex-settings';
const PHONE = { width: 375, height: 812 };

/** @param {string|null} mode The site's mode, or null to remove the stored one. */
function setMode( mode ) {
	return wpEval(
		mode === null
			? "delete_option('corex_operations_mode'); echo 'set';"
			: `update_option('corex_operations_mode', '${ mode }'); echo 'set';`
	);
}

test( 'FR-010: the rail opens with Overview and then its groups', async ( {
	page,
} ) => {
	const errors = collectConsoleErrors( page );
	await page.goto( OVERVIEW );
	const rail = page.getByRole( 'navigation', { name: 'CoreX', exact: true } );
	await expect( rail.getByRole( 'link' ).first() ).toHaveText( 'Overview' );
	for ( const [ group, first ] of [
		[ 'Work', 'Inbox' ],
		[ 'Insights', 'Performance' ],
		[ 'Site', 'Security & mode' ],
		[ 'Account', 'Add-ons' ],
	] ) {
		await expect(
			rail
				.getByRole( 'group', { name: group, exact: true } )
				.getByRole( 'link' )
				.first()
		).toContainText( first );
	}
	expect( errors ).toEqual( [] );
} );

test( "FR-012: WordPress's menu shows CoreX as one item on a CoreX screen, and its pages elsewhere", async ( {
	page,
} ) => {
	const item = page.locator( '#toplevel_page_corex-settings' );
	await page.goto( OVERVIEW );
	await expect( item.locator( '.wp-menu-name' ) ).toHaveText( 'CoreX' );
	await expect( item.locator( '.wp-submenu' ) ).toBeHidden();

	// Only hidden, never taken out: elsewhere the pages open beside the item, by their new names.
	await page.goto( '/wp-admin/index.php' );
	await item.locator( '> a' ).hover();
	await expect(
		item.getByRole( 'link', { name: 'Inbox', exact: true } )
	).toBeVisible();
} );

test( 'FR-014: a mode other than Production is named in the bar and links to where it is set', async ( {
	page,
} ) => {
	const before = wpEval(
		"echo get_option('corex_operations_mode', 'none');"
	);
	test.skip( ! before, 'WP-CLI is needed to change the mode.' );
	const badge = page.locator( '.corex-admin__bar .corex-admin__mode' );
	try {
		setMode( 'staging' );
		await page.goto( OVERVIEW );
		await expect( badge ).toHaveText( 'Site mode: Staging' );
		await expect( badge ).toHaveAttribute(
			'href',
			/page=corex-operations-security&tab=environment$/
		);
		// A chip's words keep the text's colour, though this chip is a link.
		const colour = ( element ) => window.getComputedStyle( element ).color;
		expect( await badge.evaluate( colour ) ).toBe(
			await page.locator( '#corex-page-title' ).evaluate( colour )
		);

		setMode( 'production' );
		await page.goto( OVERVIEW );
		await expect( badge ).toHaveCount( 0 );
	} finally {
		setMode( before.trim() === 'none' ? null : before.trim() );
	}
} );

test( 'FR-015: the first stop of the Tab key goes past both menus to the heading', async ( {
	page,
} ) => {
	await page.goto( OVERVIEW );
	await page.keyboard.press( 'Tab' );
	const skip = page.getByRole( 'link', { name: 'Skip to content' } );
	await expect( skip ).toBeFocused();
	await expect( skip ).toBeInViewport();
	await page.keyboard.press( 'Enter' );
	await expect( page.locator( '#corex-page-title' ) ).toBeFocused();
} );

/**
 * Files one notification for the signed-in administrator only, and answers its uuid.
 * @param {string} title The title, which no other notification has.
 */
function fileNotification( title ) {
	const login = process.env.COREX_ADMIN_USER || 'admin';

	return wpEval( `
$user = get_user_by( 'login', '${ login }' );
echo \\Corex\\Boot::app()->container()->make( \\Corex\\Notifications\\NotificationService::class )->publish(
	\\Corex\\Notifications\\Notification::create(
		type: 'e2e.frame.unread',
		category: 'system',
		severity: 'information',
		sourceModule: 'e2e',
		titleKey: 'e2e.title',
		messageKey: 'e2e.body',
		rendered: array( 'title' => '${ title }', 'body' => 'Filed by a browser test.' ),
		dedupKey: '${ title }',
		recipient: \\Corex\\Notifications\\NotificationRecipient::forUser( $user->ID ),
		occurredAt: new DateTimeImmutable( 'now' ),
	)
)->uuid;
` );
}

/**
 * Deletes what `fileNotification()` left: the row and what was recorded about reading it.
 * @param {string} title The title, which no other notification has.
 */
function removeNotification( title ) {
	return wpEval( `
global $wpdb;
$names = \\Corex\\Boot::app()->container()->make( \\Corex\\Database\\Schema\\Migrator::class );
$table = $names->fullName( \\Corex\\Config\\Notifications\\NotificationTable::NAME );
$state = $names->fullName( \\Corex\\Config\\Notifications\\NotificationUserStateTable::NAME );
$id    = (int) $wpdb->get_var( $wpdb->prepare( "SELECT id FROM {$table} WHERE dedup_key = %s", '${ title }' ) );
$wpdb->delete( $state, array( 'notification_id' => $id ) );
echo $wpdb->delete( $table, array( 'id' => $id ) );
` );
}

test( 'FR-013: reading a notification changes the bell and the rail to the same number', async ( {
	page,
} ) => {
	const title = `Unread count ${ Date.now() }`;
	const filed = fileNotification( title );
	test.skip( ! filed, 'needs WP-CLI to file a notification' );

	const bell = page.locator( '[data-corex-notification-bell]' );
	const entry = page.locator(
		'.corex-admin__nav-item[href$="page=corex-notifications"]'
	);
	const shown = () =>
		page.evaluate( () => {
			const number = ( within, badge ) =>
				document.querySelector( `${ within } ${ badge }` )
					?.textContent ?? '0';
			return {
				bell: number(
					'[data-corex-notification-bell]',
					'.corex-notification-bell__badge'
				),
				rail: number(
					'.corex-admin__nav-item[href$="page=corex-notifications"]',
					'.corex-admin__nav-count'
				),
			};
		} );
	// Asked of the server, because the badge stops at "99+".
	const unread = () =>
		page.evaluate(
			async () =>
				(
					await window.wp.apiFetch( {
						path: '/corex/v1/notifications/count',
					} )
				).data.unread
		);
	const drawn = ( count ) => ( count > 99 ? '99+' : String( count ) );

	try {
		await page.goto( '/wp-admin/admin.php?page=corex-notifications' );
		await page
			.locator( '.corex-notifications-screen__view', {
				hasText: 'Updates',
			} )
			.click();
		const card = page
			.locator( '.corex-notification' )
			.filter( { hasText: title } );
		await expect( card ).toBeVisible();
		const before = await unread();
		expect( await shown() ).toEqual( {
			bell: drawn( before ),
			rail: drawn( before ),
		} );

		await card.getByRole( 'button', { name: 'Mark read' } ).click();

		const after = before - 1;
		await expect
			.poll( shown )
			.toEqual( { bell: drawn( after ), rail: drawn( after ) } );
		await expect( bell ).toHaveAccessibleName(
			after === 0 ? 'Notifications' : `Notifications, ${ after } unread`
		);
		const said = after === 0 ? '' : `, ${ after } unread`;
		await expect( entry.locator( '.screen-reader-text' ) ).toHaveText(
			after === 0 ? [] : [ said ]
		);

		// And the page as the server draws it next says the same.
		await page.reload();
		expect( await shown() ).toEqual( {
			bell: drawn( after ),
			rail: drawn( after ),
		} );
	} finally {
		removeNotification( title );
	}
} );

test.describe( 'FR-016: the list of screens on a phone', () => {
	test.use( { viewport: PHONE } );

	// WordPress opens a submenu on a phone instead of following the link, and this one is hidden.
	test( "leaves CoreX in WordPress's menu a link that works (FR-012)", async ( {
		page,
	} ) => {
		await page.goto( '/wp-admin/admin.php?page=corex-submissions' );
		await page.locator( '#wp-admin-bar-menu-toggle a' ).click();
		await page.locator( '#toplevel_page_corex-settings > a' ).click();
		await expect( page ).toHaveURL( /page=corex-settings$/ );
	} );

	test( 'opens from its button, closes with Escape, and gives the focus back', async ( {
		page,
	} ) => {
		await page.goto( OVERVIEW );
		const open = page.getByRole( 'button', {
			name: 'Open the CoreX menu',
		} );
		const close = page.getByRole( 'button', {
			name: 'Close the CoreX menu',
		} );
		const inbox = page.locator( '.corex-admin__rail a', {
			hasText: 'Inbox',
		} );
		await expect( inbox ).toBeHidden();

		await open.focus();
		await page.keyboard.press( 'Enter' );
		await expect( inbox ).toBeVisible();
		await expect( close ).toBeFocused();

		// The page behind the list stays where it is.
		await page.mouse.move( 360, 600 );
		await page.mouse.wheel( 0, 400 );
		await page.waitForTimeout( 200 );
		expect( await page.evaluate( () => window.scrollY ) ).toBe( 0 );

		await page.keyboard.press( 'Escape' );
		await expect( inbox ).toBeHidden();
		await expect( open ).toBeFocused();
		await expect( open ).toHaveAttribute( 'aria-expanded', 'false' );

		await open.click();
		await close.click();
		await expect( inbox ).toBeHidden();
		await expect( open ).toBeFocused();
	} );

	test( 'a chosen screen opens with the list closed', async ( { page } ) => {
		await page.goto( OVERVIEW );
		await page
			.getByRole( 'button', { name: 'Open the CoreX menu' } )
			.click();
		await page
			.locator( '.corex-admin__rail a', { hasText: 'Access' } )
			.click();
		await expect( page ).toHaveURL( /page=corex-access$/ );
		await expect( page.locator( '.corex-admin__nav' ) ).toBeHidden();
	} );

	test( 'with scripts off the list is in the page and the button is not', async ( {
		browser,
		baseURL,
	}, testInfo ) => {
		const context = await browser.newContext( {
			baseURL,
			viewport: PHONE,
			javaScriptEnabled: false,
			storageState: testInfo.project.use.storageState,
		} );
		try {
			const page = await context.newPage();
			await page.goto( OVERVIEW );
			await expect(
				page.locator( '.corex-admin__rail a', { hasText: 'Inbox' } )
			).toBeVisible();
			await expect(
				page.locator( '.corex-admin__menu-open' )
			).toBeHidden();
		} finally {
			await context.close();
		}
	} );
} );
