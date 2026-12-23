/**
 * Spec 138, slice 1: two bugs of a form built in Forms & Flows (gap G-065 c and e).
 *
 * - FR-001: on an Arabic page an email, a phone and a web address are typed left to right, and
 *   their text stands at the right in line with the other fields.
 * - FR-002: the rules of a field are typed one a line, and a rule with commas reads back whole.
 *
 * The flow is one this spec keeps and reuses; the page that shows it is made for the run and
 * removed after it. ENVIRONMENT-GATED: needs the `corex-e2e-arabic.php` fixture in mu-plugins and
 * the newsletter add-on active.
 */
const { test, expect } = require( '@playwright/test' );
const { collectConsoleErrors } = require( './helpers' );

const FLOW_NAME = 'CoreX E2E form that holds';
const FLOW_SLUG = 'corex-e2e-form-that-holds';

const ANSWERS = {
	name: 'منى',
	email: 'mona@example.test',
	phone: '+201016999700',
	site: 'https://example.test',
};

const CONFIGURATION = {
	schema: [
		{ uuid: 'holds-name', key: 'name', label: 'Name', type: 'text' },
		{ uuid: 'holds-email', key: 'email', label: 'Email', type: 'email' },
		{ uuid: 'holds-phone', key: 'phone', label: 'Phone', type: 'phone' },
		{ uuid: 'holds-site', key: 'site', label: 'Site', type: 'url' },
	],
	validation: { name: [ 'required' ] },
	routing: { rules: [], fallback: { type: 'flow_owner', config: {} } },
	email_routes: [],
	success: { type: 'inline', message: 'Received.' },
	placement_snapshot: { type: 'block' },
};

/**
 * This spec's flow, made and published the first time. Needs a page on the Forms & Flows screen.
 *
 * @param {import('@playwright/test').Page} page The admin's page.
 * @return {Promise<number>} The flow's id.
 */
async function publishedFlow( page ) {
	await page.goto( '/wp-admin/admin.php?page=corex-forms' );
	await expect( page.locator( '.corex-flow-list__catalog' ) ).toHaveAttribute(
		'data-status',
		'ready'
	);

	return page.evaluate(
		async ( [ slug, name, configuration ] ) => {
			const { restUrl, nonce, ownerId } = window.corexFlows;
			const { api } = window.Corex;
			const listed = await api.get( `${ restUrl }?search=${ slug }`, {
				nonce,
			} );
			let flow = listed.envelope.data.flows.find(
				( row ) => row.slug === slug
			);
			if ( ! flow ) {
				const made = await api.post(
					restUrl,
					{ slug, name, owner_id: ownerId, configuration },
					{ nonce }
				);
				flow = made.envelope.data.flow;
			}
			if ( flow.state === 'draft' ) {
				await api.post(
					`${ restUrl }/${ flow.id }/publish`,
					{ expected_version: flow.current_draft_version },
					{ nonce }
				);
			}
			return flow.id;
		},
		[ FLOW_SLUG, FLOW_NAME, CONFIGURATION ]
	);
}

/**
 * How far the drawn text stands from the right edge of its field, in CSS pixels, read from the
 * field's own pixels: what a person sees, whatever the styles say.
 *
 * @param {import('@playwright/test').Locator} field A field with text in it and no focus.
 */
async function gapAtTheRight( field ) {
	const picture = ( await field.screenshot() ).toString( 'base64' );

	return field.evaluate( async ( element, png ) => {
		const image = new window.Image();
		image.src = `data:image/png;base64,${ png }`;
		await image.decode();
		const canvas = document.createElement( 'canvas' );
		canvas.width = image.width;
		canvas.height = image.height;
		const context = canvas.getContext( '2d' );
		context.drawImage( image, 0, 0 );
		const { data } = context.getImageData(
			0,
			0,
			image.width,
			image.height
		);
		const scale = image.width / element.getBoundingClientRect().width;
		// Inside the border, whose line is not text.
		const inset = Math.ceil( ( element.clientLeft + 2 ) * scale );
		const at = ( x, y ) => ( y * image.width + x ) * 4;
		const ground = at( inset, inset );
		const inked = ( x, y ) =>
			[ 0, 1, 2 ].some(
				( channel ) =>
					Math.abs(
						data[ at( x, y ) + channel ] - data[ ground + channel ]
					) > 80
			);
		for ( let x = image.width - inset; x > inset; x-- ) {
			for ( let y = inset; y < image.height - inset; y++ ) {
				if ( inked( x, y ) ) {
					return ( image.width - x ) / scale;
				}
			}
		}
		return null;
	}, picture );
}

test( 'FR-001: on an Arabic page an email, a phone and a web address line up with the other fields', async ( {
	page,
	browser,
	baseURL,
} ) => {
	const flowId = await publishedFlow( page );
	const shown = await page.evaluate( async ( id ) => {
		const made = await window.Corex.api.post(
			'/wp-json/wp/v2/pages',
			{
				title: 'Form that holds',
				status: 'publish',
				content: `<!-- wp:corex/flow {"flowId":${ id }} /--><!-- wp:corex/newsletter-signup /-->`,
			},
			{ nonce: window.corexFlows.nonce }
		);
		return made.envelope.data;
	}, flowId );
	const visitorContext = await browser.newContext( {
		storageState: { cookies: [], origins: [] },
	} );
	await visitorContext.addCookies( [
		{ name: 'corex_e2e_locale', value: 'ar', url: baseURL },
	] );
	const visitor = await visitorContext.newPage();

	try {
		for ( const width of [ 375, 1280 ] ) {
			await visitor.setViewportSize( { width, height: 900 } );
			await visitor.goto( shown.link );
			await expect( visitor.locator( 'html' ) ).toHaveAttribute(
				'dir',
				'rtl'
			);
			const field = ( name ) =>
				visitor.locator( `form.corex-form [name="${ name }"]` );
			for ( const [ name, answer ] of Object.entries( ANSWERS ) ) {
				await field( name ).fill( answer );
			}
			await field( 'site' ).blur();

			const line = await gapAtTheRight( field( 'name' ) );
			for ( const name of [ 'email', 'phone', 'site' ] ) {
				await expect( field( name ) ).toHaveCSS( 'direction', 'ltr' );
				const gap = await gapAtTheRight( field( name ) );
				expect(
					Math.abs( gap - line ),
					`${ name } at ${ width }px: ${ gap }px from the right, the name ${ line }px`
				).toBeLessThanOrEqual( 3 );
			}

			// The newsletter signup's email, in a block and a style sheet of its own.
			const letter = visitor.locator( '.corex-newsletter-signup__email' );
			await letter.fill( ANSWERS.email );
			await letter.blur();
			await expect( letter ).toHaveCSS( 'direction', 'ltr' );
			const padding = await letter.evaluate( ( element ) =>
				parseFloat( window.getComputedStyle( element ).paddingRight )
			);
			expect(
				( await gapAtTheRight( letter ) ) - padding,
				`the newsletter's email at ${ width }px, past its padding`
			).toBeLessThanOrEqual( 5 );
		}
	} finally {
		await visitorContext.close();
		await page.evaluate(
			( id ) =>
				window.Corex.api.delete(
					`/wp-json/wp/v2/pages/${ id }?force=true`,
					{ nonce: window.corexFlows.nonce }
				),
			shown.id
		);
	}
} );

test( 'FR-002: rules are typed one a line, and a rule with commas reads back whole', async ( {
	page,
} ) => {
	const errors = collectConsoleErrors( page );
	const flowId = await publishedFlow( page );
	const openRules = async () => {
		await page.goto(
			`/wp-admin/admin.php?page=corex-forms&corex_flow=${ flowId }`
		);
		await page
			.locator( '.corex-flow-editor__stages button', {
				hasText: 'Validation',
			} )
			.click();
	};
	const rules = page.locator( '#corex-validation-holds-email' );
	const typed = 'required_if:name,Mona,Omar\nemail';

	await openRules();
	await expect( page.getByText( 'All changes saved' ) ).toBeVisible();
	// Left by a run before this one, or nothing: typed anew either way.
	await rules.press( 'ControlOrMeta+a' );
	await rules.press( 'Delete' );
	await rules.pressSequentially( 'required_if:name,Mona,Omar' );
	await rules.press( 'Enter' );
	await rules.pressSequentially( 'email' );
	await expect( rules ).toHaveValue( typed );
	await page.getByRole( 'button', { name: 'Save draft' } ).click();
	await expect( page.getByText( 'All changes saved' ) ).toBeVisible();

	await openRules();
	await expect( rules ).toHaveValue( typed );
	await expect( page.getByText( 'All changes saved' ) ).toBeVisible();

	expect( errors, `console errors:\n${ errors.join( '\n' ) }` ).toEqual( [] );
} );
