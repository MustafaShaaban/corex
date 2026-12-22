/**
 * The Login Protection tab (spec 124, slice 10: User Stories 6 to 8, FR-013, FR-015, FR-016).
 *
 * No test here saves a switch, so `wp-login.php` is never hidden on the site under test; the
 * limits a test does save are put back after it, whatever became of the test.
 *
 * ENVIRONMENT-GATED: needs a running site at COREX_BASE_URL and `npx playwright install`.
 */
const { test, expect } = require( '@playwright/test' );
const { collectConsoleErrors } = require( './helpers' );

const TAB = '/wp-admin/admin.php?page=corex-operations-security&tab=login';

/** The attempts limit the site had before the test, to put back. */
let attemptsBefore;

test.beforeEach( async ( { page } ) => {
	await page.goto( TAB );
	attemptsBefore = await page.evaluate(
		() => window.corexSecurity.loginPolicy.max_attempts
	);
} );

test.afterEach( async ( { page } ) => {
	await page.goto( TAB );
	const answer = await page.evaluate( ( attempts ) => {
		const { restUrl, nonce } = window.corexSecurity;

		return window.Corex.api.post(
			`${ restUrl.replace( /\/$/, '' ) }/login-protection`,
			{ max_attempts: attempts },
			{ nonce }
		);
	}, attemptsBefore );

	expect( answer.ok, 'the limit is put back' ).toBe( true );
} );

test( 'says where to sign in, and warns before wp-login.php is hidden', async ( {
	page,
} ) => {
	await expect(
		page.locator( '.corex-security__login-url a' )
	).toHaveAttribute( 'href', /^https?:\/\/.+/ );

	const hide = page.getByRole( 'switch', {
		name: 'Hide wp-login.php: sign in only at your own address',
	} );
	const warning = page.getByText( 'Bookmark your address before you save.' );
	await expect( hide ).not.toBeChecked();
	await expect( warning ).toHaveCount( 0 );

	await hide.press( 'Space' );
	await expect( warning ).toBeVisible();
	await expect( page.getByText( 'You have unsaved changes.' ) ).toBeVisible();

	await hide.press( 'Space' );
	await expect( warning ).toHaveCount( 0 );
} );

test( 'keeps a changed limit, and says why one is refused', async ( {
	page,
} ) => {
	const errors = collectConsoleErrors( page );
	const attempts = page.getByLabel( 'Failed attempts' );
	const save = page.getByRole( 'button', { name: 'Save login protection' } );
	const changed = String( attemptsBefore === 7 ? 8 : 7 );

	await attempts.fill( changed );
	await save.click();
	await expect( page.locator( '.corex-toast' ) ).toContainText(
		'Login protection settings saved.'
	);
	await expect( save ).toBeFocused();

	await page.reload();
	await expect( attempts ).toHaveValue( changed );
	expect( errors, `console errors:\n${ errors.join( '\n' ) }` ).toEqual( [] );

	await attempts.fill( '99' );
	await save.click();
	const refusal = page.getByRole( 'alert' );
	await expect( refusal ).toBeVisible();
	await refusal.getByRole( 'link', { name: 'Failed attempts' } ).click();
	await expect( attempts ).toBeFocused();
	await expect( attempts ).toHaveValue( '99' );
	await expect( attempts ).toHaveAttribute( 'aria-invalid', 'true' );

	await page.reload();
	await expect( attempts ).toHaveValue( changed );
} );
