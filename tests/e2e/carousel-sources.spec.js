/**
 * Spec 149, slice 2 (User Story 2, scenarios 1 and 2; FR-010 to FR-013): a carousel whose slides are the
 * records of a Query Loop or the images of a Gallery, as a browser draws it and as the editor does.
 *
 * A published page holds four carousels, three in view: "loop", the four posts of this spec, with a heading
 * and page links beside its records; "gallery", five images that open WordPress's larger view, two with a
 * caption; "none", a loop that finds nothing; and "caption", a gallery with words of its own. Two drafts
 * hold the same page and an empty carousel.
 *
 * - each record, and each image, is a slide the arrows and the dots move to, at 375, 782 and 1280px, left to
 *   right and right to left, and with scripts off the row still scrolls;
 * - "Expand on click" opens from inside the row, by mouse and by keyboard, and hands the focus back to an
 *   image that is in view;
 * - in the editor an empty carousel offers its three sources, one takes the place of the offer, the others
 *   can no longer be put in, and an undo brings the offer back; the row of a loop and of a gallery stands in
 *   the canvas as on the page.
 *
 * The spec makes its records and pages and removes them. ENVIRONMENT-GATED: needs the site at COREX_BASE_URL.
 */
const { test, expect } = require( '@playwright/test' );

const { STORAGE_STATE } = require( './global-setup' );
const { collectConsoleErrors } = require( './helpers' );

const VISITOR = { cookies: [], origins: [] };
const DESKTOP = { width: 1280, height: 900 };

/** An editor screen takes most of a minute to load and settle on a small server. */
const SLOW = 300000;

/** What this spec made, as `[ route, id ]`, removed at the end. */
const made = [];
const site = {};

const block = ( name, attributes, inner ) =>
	`<!-- wp:${ name } ${ JSON.stringify( attributes ) } -->${ inner }<!-- /wp:${ name } -->`;
const carousel = ( className, inner ) =>
	block(
		'corex/carousel',
		{ className: `cx149-${ className }`, label: className, perView: 3 },
		inner
	);
const loop = ( queryId, search ) =>
	block(
		'query',
		{
			queryId,
			query: {
				perPage: 4,
				offset: 0,
				postType: 'post',
				order: 'asc',
				orderBy: 'date',
				search,
				inherit: false,
			},
		},
		`<div class="wp-block-query"><!-- wp:heading --><h2 class="wp-block-heading">Latest</h2><!-- /wp:heading --><!-- wp:post-template {"layout":{"type":"grid","columnCount":2}} --><!-- wp:post-featured-image {"isLink":true} /--><!-- wp:post-title {"isLink":true,"level":3} /--><!-- /wp:post-template --><!-- wp:query-no-results --><!-- wp:paragraph --><p>cx149 nothing here</p><!-- /wp:paragraph --><!-- /wp:query-no-results --><!-- wp:query-pagination --><!-- wp:query-pagination-numbers /--><!-- /wp:query-pagination --></div>`
	);
const gallery = ( pictures, words = '' ) =>
	block(
		'gallery',
		{ linkTo: 'none' },
		`<figure class="wp-block-gallery has-nested-images columns-default is-cropped">${ pictures
			.map( ( { id, source_url: url }, index ) =>
				block(
					'image',
					{
						id,
						lightbox: { enabled: true },
						sizeSlug: 'full',
						linkDestination: 'none',
					},
					`<figure class="wp-block-image size-full"><img src="${ url }" alt="Picture ${ index + 1 }" class="wp-image-${ id }"/>${
						index % 4 === 0
							? `<figcaption class="wp-element-caption">Caption ${ index + 1 }</figcaption>`
							: ''
					}</figure>`
				)
			)
			.join( '' ) }${
			words &&
			`<figcaption class="blocks-gallery-caption wp-element-caption">${ words }</figcaption>`
		}</figure>`
	);

async function adminSession( browser ) {
	const context = await browser.newContext( { storageState: STORAGE_STATE } );
	const page = await context.newPage();
	await page.goto( '/wp-admin/' );
	const { nonce, root } = await page.evaluate( () => window.wpApiSettings );
	// WordPress's own address for a route: `/wp-json/` or, under plain permalinks, `?rest_route=`.
	const route = ( path, query = '' ) =>
		`${ root }${ path }${ query && ( root.includes( '?' ) ? '&' : '?' ) }${ query }`;
	const headers = { 'X-WP-Nonce': nonce };
	const post = async ( type, options ) => {
		const answer = await page.request.post( route( `wp/v2/${ type }` ), {
			...options,
			headers: { ...headers, ...options.headers },
		} );
		expect( answer.status(), await answer.text() ).toBe( 201 );
		const record = await answer.json();
		made.push( [ type, record.id ] );

		return record;
	};

	return {
		close: () => context.close(),
		create: ( type, data ) =>
			post( type, { data: { status: 'publish', ...data } } ),
		async upload( index, width, height ) {
			const file = await page.evaluate(
				( [ hue, w, h ] ) => {
					const canvas = document.createElement( 'canvas' );
					Object.assign( canvas, { width: w, height: h } );
					const pen = canvas.getContext( '2d' );
					pen.fillStyle = `hsl(${ hue } 50% 45%)`;
					pen.fillRect( 0, 0, w, h );

					return canvas.toDataURL( 'image/png' ).split( ',' )[ 1 ];
				},
				[ index * 70, width, height ]
			);

			return post( 'media', {
				headers: {
					'Content-Type': 'image/png',
					'Content-Disposition': `attachment; filename="cx149-${ index }.png"`,
				},
				data: Buffer.from( file, 'base64' ),
			} );
		},
		remove: ( type, id ) =>
			page.request.delete(
				route( `wp/v2/${ type }/${ id }`, 'force=true' ),
				{ headers }
			),
	};
}

test.beforeAll( async ( { browser } ) => {
	test.setTimeout( SLOW );
	const admin = await adminSession( browser );
	const pictures = [];
	for ( const [ index, [ width, height ] ] of [
		[ 1200, 800 ],
		[ 800, 1000 ],
		[ 1200, 600 ],
		[ 900, 900 ],
		[ 1200, 800 ],
	].entries() ) {
		pictures.push( await admin.upload( index, width, height ) );
	}
	for ( const [ index, title ] of [
		'One',
		'Two, whose title is long enough to take more than one line of its slide',
		'Three',
		'Four',
	].entries() ) {
		await admin.create( 'posts', {
			title: `cx149src ${ title }`,
			date: `2020-01-0${ index + 1 }T00:00:00`,
			featured_media: pictures[ index ].id,
		} );
	}
	const content = [
		carousel( 'loop', loop( 1491, 'cx149src' ) ),
		carousel( 'gallery', gallery( pictures ) ),
		carousel( 'none', loop( 1492, 'cx149-finds-nothing' ) ),
		carousel( 'caption', gallery( pictures.slice( 0, 3 ), 'Our office' ) ),
	].join( '' );
	site.page = await admin.create( 'pages', {
		title: 'cx149 carousel sources',
		content,
	} );
	site.draft = await admin.create( 'pages', {
		title: 'cx149 carousel sources in the editor',
		status: 'draft',
		content,
	} );
	site.empty = await admin.create( 'pages', {
		title: 'cx149 empty carousel',
		status: 'draft',
		content: carousel( 'empty', '' ),
	} );
	await admin.close();
} );

test.afterAll( async ( { browser } ) => {
	test.setTimeout( SLOW );
	const admin = await adminSession( browser );
	for ( const [ type, id ] of made.reverse() ) {
		await admin.remove( type, id );
	}
	await admin.close();
} );

/**
 * The indexes of the slides wholly inside a carousel's row, measured (a pixel of rounding).
 *
 * @param {import('@playwright/test').Locator} root     The carousel.
 * @param {string}                             row      What scrolls, in it.
 * @param {string}                             children The slides, in the row.
 * @return {Promise<Array<number>>} The slides in view.
 */
const inView = (
	root,
	row = '.corex-carousel__viewport',
	children = '.corex-carousel__slide'
) =>
	root.locator( row ).evaluate( ( element, selector ) => {
		const frame = element.getBoundingClientRect();

		return Array.from( element.querySelectorAll( selector ) )
			.filter( ( slide ) => slide.style.display !== 'none' )
			.map( ( slide ) => slide.getBoundingClientRect() )
			.flatMap( ( { left, right }, index ) =>
				left >= frame.left - 1 && right <= frame.right + 1
					? [ index ]
					: []
			);
	}, children );

/**
 * A visitor's page, in English or in Arabic (right to left).
 *
 * @param {import('@playwright/test').Browser} browser           The browser.
 * @param {string}                             baseURL           The site.
 * @param {Object}                             options
 * @param {number}                             [options.width]   The window's width.
 * @param {boolean}                            [options.arabic]  Whether the request is in Arabic.
 * @param {boolean}                            [options.scripts] Whether scripts run.
 * @return {Promise<import('@playwright/test').Page>} The page, loaded.
 */
async function visit(
	browser,
	baseURL,
	{ width = 1280, arabic = false, scripts = true } = {}
) {
	const context = await browser.newContext( {
		storageState: VISITOR,
		javaScriptEnabled: scripts,
		viewport: { width, height: 900 },
	} );
	if ( arabic ) {
		await context.addCookies( [
			{ name: 'corex_e2e_locale', value: 'ar', url: baseURL },
		] );
	}
	const page = await context.newPage();
	await page.goto( site.page.link );

	return page;
}

for ( const width of [ 375, 782, 1280 ] ) {
	for ( const arabic of [ false, true ] ) {
		test( `FR-011: records and images are slides the controls move to, at ${ width }px ${ arabic ? 'right to left' : 'left to right' }`, async ( {
			browser,
			baseURL,
		} ) => {
			const page = await visit( browser, baseURL, { width, arabic } );
			for ( const [ name, count ] of [
				[ 'loop', 4 ],
				[ 'gallery', 5 ],
			] ) {
				const root = page.locator( `.cx149-${ name }` );
				const slides = root.locator( '.corex-carousel__slide' );
				await root.scrollIntoViewIfNeeded();
				await expect( slides ).toHaveCount( count );
				expect( await inView( root ) ).toEqual( [ 0, 1, 2 ] );

				// One row, each a third of it and from the reading side on, and its picture fills it.
				const boxes = await slides.evaluateAll( ( all ) =>
					all.map( ( slide ) => {
						const {
							left,
							top,
							width: wide,
						} = slide.getBoundingClientRect();
						const picture = slide
							.querySelector( 'img' )
							.getBoundingClientRect();

						return { left, top, wide, picture: picture.width };
					} )
				);
				for ( const [ index, box ] of boxes.entries() ) {
					expect( box.top ).toBeCloseTo( boxes[ 0 ].top, 0 );
					expect( box.wide ).toBeCloseTo( boxes[ 0 ].wide, 0 );
					expect(
						Math.abs( box.picture - box.wide )
					).toBeLessThanOrEqual( 1 );
					expect(
						index === 0 ||
							box.left > boxes[ index - 1 ].left !== arabic
					).toBe( true );
				}

				const last = count - 1;
				await root.locator( '.corex-carousel__arrow--next' ).click();
				await expect
					.poll( () => inView( root ) )
					.toEqual( [ 1, 2, 3 ] );
				await root
					.locator( '.corex-carousel__dot' )
					.nth( last )
					.click();
				await expect
					.poll( () => inView( root ) )
					.toEqual( [ last - 2, last - 1, last ] );
			}

			// What stands beside the records is not in the row, and a loop with none shows its own words.
			const records = page.locator( '.cx149-loop' );
			await expect( records.locator( 'h2' ) ).toBeVisible();
			await expect(
				records.locator( '.corex-carousel__row h2' )
			).toHaveCount( 0 );
			const none = page.locator( '.cx149-none' );
			await expect( none ).toContainText( 'cx149 nothing here' );
			await expect( none.locator( 'button' ) ).toHaveCount( 0 );

			// The rows scroll, the page does not.
			expect(
				await page.evaluate(
					() =>
						document.documentElement.scrollWidth -
						document.documentElement.clientWidth
				)
			).toBe( 0 );
			await page.context().close();
		} );
	}
}

test( 'FR-011: with scripts off every record and image is there and the row scrolls', async ( {
	browser,
	baseURL,
} ) => {
	const page = await visit( browser, baseURL, { scripts: false } );
	for ( const [ name, count ] of [
		[ 'loop', 4 ],
		[ 'gallery', 5 ],
	] ) {
		const root = page.locator( `.cx149-${ name }` );
		await root.scrollIntoViewIfNeeded();
		await root.locator( '.corex-carousel__viewport' ).hover();
		await page.mouse.wheel( 5000, 0 );
		await expect
			.poll( () => inView( root ) )
			.toEqual( [ count - 3, count - 2, count - 1 ] );
	}
	await page.context().close();
} );

test( 'FR-012: "Expand on click" opens from inside the row and hands the focus back to an image in view', async ( {
	browser,
	baseURL,
} ) => {
	const page = await visit( browser, baseURL );
	const errors = collectConsoleErrors( page );
	const root = page.locator( '.cx149-gallery' );
	const slides = root.locator( '.corex-carousel__slide' );
	const button = ( index ) => slides.nth( index ).locator( 'button' );
	const view = page.locator( '.wp-lightbox-overlay' );
	const focused = () =>
		slides.evaluateAll( ( all ) =>
			all.findIndex( ( slide ) =>
				slide.contains( slide.ownerDocument.activeElement )
			)
		);
	await root.scrollIntoViewIfNeeded();
	await expect( slides.nth( 0 ) ).toContainText( 'Caption 1' );

	// By mouse, on an image that the row had to be moved to.
	await root.locator( '.corex-carousel__dot' ).nth( 4 ).click();
	await expect.poll( () => inView( root ) ).toEqual( [ 2, 3, 4 ] );
	await slides.nth( 4 ).locator( 'img' ).click();
	// WordPress reads the keys where the focus is: in the larger view, a moment after it opens.
	await expect( view ).toBeFocused();
	await page.keyboard.press( 'Escape' );
	await expect( view ).not.toHaveClass( /\bactive\b/ );
	await expect.poll( focused ).toBe( 4 );
	expect( await inView( root ) ).toEqual( [ 2, 3, 4 ] );

	// By keyboard; the row moves behind the larger view, as a carousel that advances by itself does.
	await button( 3 ).focus();
	await page.keyboard.press( 'Enter' );
	await expect( view ).toBeFocused();
	await root
		.locator( '.corex-carousel__viewport' )
		.evaluate( ( row ) =>
			row.scrollTo( { left: 0, behavior: 'instant' } )
		);
	await expect.poll( () => inView( root ) ).toEqual( [ 0, 1, 2 ] );
	await page.keyboard.press( 'Escape' );
	await expect( view ).not.toHaveClass( /\bactive\b/ );
	await expect.poll( focused ).toBe( 3 );
	await expect.poll( () => inView( root ) ).toEqual( [ 1, 2, 3 ] );
	expect( errors ).toEqual( [] );
	await page.context().close();
} );

/**
 * Opens a page of this spec in the block editor.
 *
 * @param {import('@playwright/test').Page} page The admin's page.
 * @param {number}                          id   The page's id.
 * @return {Promise<import('@playwright/test').FrameLocator>} The canvas.
 */
async function openInEditor( page, id ) {
	await page.setViewportSize( DESKTOP );
	await page.goto( `/wp-admin/post.php?post=${ id }&action=edit` );
	const canvas = page.frameLocator( 'iframe[name="editor-canvas"]' );
	await expect(
		canvas.locator( '.wp-block-corex-carousel' ).first()
	).toBeVisible( { timeout: 60_000 } );
	await page.evaluate( () =>
		window.wp.data
			.dispatch( 'core/preferences' )
			.set( 'core/edit-post', 'welcomeGuide', false )
	);

	return canvas;
}

const isDirty = ( page ) =>
	page.evaluate( () =>
		window.wp.data.select( 'core/editor' ).isEditedPostDirty()
	);

test( 'FR-010: an empty carousel offers its three sources, takes one, and an undo brings the offer back', async ( {
	page,
} ) => {
	test.setTimeout( SLOW );
	const canvas = await openInEditor( page, site.empty.id );
	const root = canvas.locator( '.cx149-empty' );
	const choice = ( name ) =>
		root.getByRole( 'button', { name, exact: true } );
	const state = () =>
		page.evaluate( () => {
			const { getBlocks, canInsertBlockType } =
				window.wp.data.select( 'core/block-editor' );
			const [ { clientId, innerBlocks } ] = getBlocks();

			return {
				holds: innerBlocks.map( ( { name } ) => name ),
				takes: [
					'corex/slide',
					'core/query',
					'core/gallery',
					'core/paragraph',
				].filter( ( name ) => canInsertBlockType( name, clientId ) ),
			};
		} );
	const empty = {
		holds: [],
		takes: [ 'corex/slide', 'core/query', 'core/gallery' ],
	};
	const undo = () =>
		page.evaluate( () => window.wp.data.dispatch( 'core/editor' ).undo() );
	await expect( choice( 'My own slides' ) ).toBeVisible();
	expect( await state() ).toEqual( empty );
	expect( await isDirty( page ) ).toBe( false );

	for ( const [ name, holds, takes ] of [
		[
			'My own slides',
			[ 'corex/slide', 'corex/slide' ],
			[ 'corex/slide' ],
		],
		[ 'Posts from the site', [ 'core/query' ], [ 'core/query' ] ],
		[ 'Pictures', [ 'core/gallery' ], [] ],
	] ) {
		await choice( name ).click();
		await expect.poll( state ).toEqual( { holds, takes } );
		await expect( choice( 'My own slides' ) ).toHaveCount( 0 );
		await undo();
		await expect.poll( state ).toEqual( empty );
		await expect( choice( name ) ).toBeVisible();
	}
	await expect( canvas.locator( '.block-editor-warning' ) ).toHaveCount( 0 );
} );

test( 'FR-011: on a phone the first press of an arrow in the canvas moves the row', async ( {
	page,
} ) => {
	test.setTimeout( SLOW );
	const canvas = await openInEditor( page, site.draft.id );
	await page.setViewportSize( { width: 375, height: 800 } );
	const root = canvas.locator( '.cx149-loop' );
	await expect( root.locator( '.corex-carousel__dot' ) ).toHaveCount( 4, {
		timeout: 60_000,
	} );
	const next = root.locator( '.corex-carousel__arrow--next' );
	await next.scrollIntoViewIfNeeded();
	await next.hover();
	await page.mouse.down();
	// A finger or a hand takes this long to let go; a toolbar shown meanwhile would move the canvas.
	await page.waitForTimeout( 150 );
	await page.mouse.up();
	await expect
		.poll( () =>
			inView( root, '.corex-carousel__track', ':scope > .wp-block-post' )
		)
		.toEqual( [ 1, 2, 3 ] );
} );

test( 'FR-011: in the canvas the row of a loop and of a gallery stands as on the page', async ( {
	page,
	browser,
	baseURL,
} ) => {
	test.setTimeout( SLOW );
	const canvas = await openInEditor( page, site.draft.id );
	await expect( canvas.locator( '.block-editor-warning' ) ).toHaveCount( 0 );

	for ( const [ name, slide, count ] of [
		[ 'loop', ':scope > .wp-block-post', 4 ],
		[ 'gallery', ':scope > .wp-block-image', 5 ],
	] ) {
		const root = canvas.locator( `.cx149-${ name }` );
		const visible = () => inView( root, '.corex-carousel__track', slide );
		await root.scrollIntoViewIfNeeded();
		await expect( root.locator( '.corex-carousel__dot' ) ).toHaveCount(
			count,
			{ timeout: 60_000 }
		);
		await expect.poll( visible ).toEqual( [ 0, 1, 2 ] );
		await root.locator( '.corex-carousel__arrow--next' ).click();
		await expect.poll( visible ).toEqual( [ 1, 2, 3 ] );
		await root
			.locator( '.corex-carousel__dot' )
			.nth( count - 1 )
			.click();
		await expect
			.poll( visible )
			.toEqual( [ count - 3, count - 2, count - 1 ] );
	}

	// The row stands as far under the heading beside it, and the arrows as far under a gallery, as on the page.
	const visitor = await visit( browser, baseURL );
	const gap = async ( where, name, above, below ) => {
		const root = where.locator( `.cx149-${ name }` );
		// A picture keeps no space in the canvas until it is there.
		await expect
			.poll( () =>
				root
					.locator( '.corex-carousel__track img' )
					.first()
					.evaluate( ( image ) => image.naturalWidth )
			)
			.toBeGreaterThan( 0 );

		return root.evaluate(
			( element, [ first, second ] ) =>
				Math.round(
					element.querySelector( second ).getBoundingClientRect()
						.top -
						element.querySelector( first ).getBoundingClientRect()
							.bottom
				),
			[ above, below ]
		);
	};
	const heading = [ 'loop', 'h2', '.corex-carousel__track img' ];
	const arrows = [ 'gallery', '.wp-block-image', '.corex-carousel__arrow' ];
	expect( await gap( canvas, ...heading ) ).toBe(
		await gap( visitor, ...heading )
	);
	// The gap between the parts of any carousel, whatever its slides come from.
	const between = await visitor
		.locator( '.cx149-gallery' )
		.evaluate( ( root ) =>
			Math.round(
				parseFloat(
					root.ownerDocument.defaultView.getComputedStyle( root )
						.rowGap
				)
			)
		);
	expect( await gap( visitor, ...arrows ) ).toBe( between );
	expect( await gap( canvas, ...arrows ) ).toBe( between );
	// And under a gallery's own caption, which stands as far under the pictures.
	const words = [ 'caption', '.blocks-gallery-caption' ];
	for ( const where of [ visitor, canvas ] ) {
		expect( await gap( where, ...words, '.corex-carousel__arrow' ) ).toBe(
			between
		);
	}
	const under = [ 'caption', '.wp-block-image', '.blocks-gallery-caption' ];
	expect( await gap( canvas, ...under ) ).toBe(
		await gap( visitor, ...under )
	);
	await visitor.context().close();

	const none = canvas.locator( '.cx149-none' );
	await expect( none.locator( '.corex-carousel__controls' ) ).toHaveCount(
		0
	);
	expect( await isDirty( page ) ).toBe( false );

	// An image is edited where it stands.
	const caption = canvas
		.locator( '.cx149-gallery figcaption' )
		.filter( { hasText: 'Caption 5' } );
	await caption.click();
	await page.keyboard.press( 'End' );
	await page.keyboard.type( ' changed' );
	await expect( caption ).toHaveText( 'Caption 5 changed' );
} );
