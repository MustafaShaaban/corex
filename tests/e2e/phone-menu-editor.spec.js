/**
 * Corex E2E: the phone menu part as the Site Editor opens it (spec 137 slice 4b, FR-024; DECISIONS #739).
 *
 * DECISIONS #739 left a limit to measure: when a site has a published menu, the Site Editor may give a
 * phone menu part's Navigation block that menu's `ref` as its fallback when the part is opened, so a save
 * writes the `ref` in and FR-024 (which leaves a block with its own `ref` alone) no longer gives the phone
 * menu the header's menu. Opened here with a published menu present, the part's `corex-mobile-menu__nav`
 * block must hold no `ref` and the part must not be changed by opening it.
 *
 * ENVIRONMENT-GATED: needs the site at COREX_BASE_URL with the CoreX theme active.
 */
const { test, expect } = require( '@playwright/test' );

const { STORAGE_STATE } = require( './global-setup' );

const MARK = `cxphoneed${ ( Date.now() % 36 ** 4 ).toString( 36 ) }`;
let menuId = null;

async function adminPage( browser ) {
	const context = await browser.newContext( {
		storageState: STORAGE_STATE,
	} );
	const page = await context.newPage();
	await page.goto( '/wp-admin/' );
	const nonce = await page.evaluate( () => window.wpApiSettings.nonce );

	return { context, page, nonce };
}

test.beforeAll( async ( { browser } ) => {
	const { context, page, nonce } = await adminPage( browser );
	const response = await page.request.post( '/wp-json/wp/v2/navigation', {
		headers: { 'X-WP-Nonce': nonce },
		data: {
			title: `${ MARK } menu`,
			status: 'publish',
			content:
				'<!-- wp:navigation-link {"label":"Fallback","url":"/fallback/","kind":"custom"} /-->',
		},
	} );
	expect( response.ok(), `a menu is published: ${ response.status() }` ).toBe(
		true
	);
	menuId = ( await response.json() ).id;
	await context.close();
} );

test.afterAll( async ( { browser } ) => {
	if ( ! menuId ) {
		return;
	}
	const { context, page, nonce } = await adminPage( browser );
	await page.request.delete( `/wp-json/wp/v2/navigation/${ menuId }`, {
		headers: { 'X-WP-Nonce': nonce },
		params: { force: 'true' },
	} );
	await context.close();
} );

test( 'FR-024: opening the phone menu part in the Site Editor gives its menu no ref and changes nothing', async ( {
	page,
} ) => {
	await page.goto(
		'/wp-admin/site-editor.php?postType=wp_template_part&postId=corex%2F%2Fmobile-menu&canvas=edit'
	);
	await expect(
		page
			.frameLocator( 'iframe[name="editor-canvas"]' )
			.locator( '.corex-mobile-menu' )
	).toBeVisible( { timeout: 30000 } );

	// Give the Navigation block time to resolve its fallback, as a person reading the part would.
	await page.waitForTimeout( 3000 );

	const state = await page.evaluate( () => {
		const { select } = window.wp.data;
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
		const nav = find( select( 'core/block-editor' ).getBlocks() );

		return {
			found: nav !== null,
			ref: nav?.attributes.ref ?? null,
			dirty: select( 'core' )
				.__experimentalGetDirtyEntityRecords()
				.map( ( record ) => `${ record.kind }/${ record.name }` ),
		};
	} );

	expect( state.found, 'the part holds its menu' ).toBe( true );
	expect( state.ref, 'the menu has no ref of its own' ).toBeNull();
	expect( state.dirty, 'opening the part changes nothing' ).toEqual( [] );
} );
