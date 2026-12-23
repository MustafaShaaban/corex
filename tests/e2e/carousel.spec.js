/**
 * Spec 136, slice 7 (User Story 6 criteria 1 to 3; FR-036, FR-039): the carousel as a browser draws
 * it, with slides that hold blocks.
 *
 * A published page holds three carousels: "work", one slide in view, whose slides hold an image, a
 * testimonial and a group of columns with a link; "logos", three in view, with four slides; and
 * "outer", two in view, whose first slide holds "inner", a carousel of its own, one in view. A second
 * page holds a carousel saved before this slice (its slides' text in `slides`, a self-closing block),
 * and a third the same one, for the editor to open and save. A draft holds the first page's content.
 * A last page holds carousels that advance by themselves, one below the fold and one inside another,
 * and rows of buttons at the content's width and at the page's edge.
 *
 * - criterion 1: each slide shows its blocks, at 1280px and 375px, in English and in Arabic;
 * - FR-036: the arrows and the dots move the slides, right to left in Arabic, with a pointer and with
 *   the keyboard; with scripts off every slide is present and the row scrolls;
 * - a carousel moves its own row only, never the page or a carousel around it; its marked dot is the
 *   first slide in view; the row has room above and below for a focus ring, and no slide moved for it;
 * - the edge case "a container block inside itself": two carousels, and one inside another, work apart;
 * - criterion 2, FR-039: the old carousel keeps its slides; opened in the editor it becomes slide
 *   blocks, and the page saved from it keeps the text;
 * - criterion 3: in the editor the slides stand one after another, each edited in place, and the
 *   arrows, the dots and "Add slide" bring any of them into view.
 *
 * Spec 149 slice 3 (User Story 2; FR-020 to FR-021a, FR-027, FR-029, FR-085), on a page of its own: how
 * many slides each screen shows, one slide width, the slides a phone stacks, a carousel whose slides all
 * fit, and the same under a client theme that sets every token of the carousel
 * (`fixtures/themes/corex-e2e-carousel-child`). Boxes are measured, never text. The spec
 * makes the pages and the draft and removes them. ENVIRONMENT-GATED: needs the site at COREX_BASE_URL.
 */
const { test, expect } = require( '@playwright/test' );

const { STORAGE_STATE } = require( './global-setup' );

const VISITOR = { cookies: [], origins: [] };
const DESKTOP = { width: 1280, height: 900 };
const PHONE = { width: 375, height: 800 };

const comment = ( name, attributes ) =>
	`wp:${ name }${ attributes ? ` ${ JSON.stringify( attributes ) }` : '' }`;
const block = ( name, attributes, inner ) =>
	`<!-- ${ comment( name, attributes ) } -->${ inner }<!-- /wp:${ name } -->`;
const paragraph = ( text ) => block( 'paragraph', null, `<p>${ text }</p>` );
const slide = ( inner ) => block( 'corex/slide', null, inner );
const slidesOf = ( ...texts ) =>
	texts.map( ( text ) => slide( paragraph( text ) ) ).join( '' );

const IMAGE = block(
	'image',
	null,
	'<figure class="wp-block-image"><img src="/wp-includes/images/w-logo-blue.png" alt="The WordPress mark"/></figure>'
);
const QUOTE = `<!-- ${ comment( 'corex/testimonial', {
	quote: 'They answered the same day.',
	author: 'Mona',
} ) } /-->`;
const COLUMNS = block(
	'columns',
	null,
	`<div class="wp-block-columns">${ [
		'<p><a href="/">Read the case</a></p>',
		'<p>Two weeks of work.</p>',
	]
		.map( ( text ) =>
			block(
				'column',
				null,
				`<div class="wp-block-column">${ block(
					'paragraph',
					null,
					text
				) }</div>`
			)
		)
		.join( '' ) }</div>`
);

const PAGE = [
	block(
		'corex/carousel',
		{ className: 'cx136-work', label: 'Our work' },
		slide( IMAGE ) + slide( QUOTE ) + slide( COLUMNS )
	),
	block(
		'corex/carousel',
		{ className: 'cx136-logos', label: 'Partners', perView: 3 },
		slidesOf( 'Logo 1', 'Logo 2', 'Logo 3', 'Logo 4' )
	),
	block(
		'corex/carousel',
		{ className: 'cx136-outer', label: 'Outer', perView: 2 },
		slide(
			block(
				'corex/carousel',
				{ className: 'cx136-inner', label: 'Inner' },
				slidesOf( 'Inner 1', 'Inner 2', 'Inner 3' )
			)
		) + slidesOf( 'Outer 2', 'Outer 3', 'Outer 4' )
	),
].join( '' );

/** A carousel as a page saved before this slice holds it. */
const OLD = `<!-- ${ comment( 'corex/carousel', {
	slides: [
		{ content: 'Fast <strong>replies</strong>.' },
		{ content: '' },
		{ content: 'A partner we trust.' },
	],
	perView: 1,
	label: 'Clients',
} ) } /-->`;

const BUTTON = block(
	'buttons',
	null,
	`<div class="wp-block-buttons">${ block(
		'button',
		{ width: 100 },
		'<div class="wp-block-button has-custom-width wp-block-button__width-100"><a class="wp-block-button__link wp-element-button" href="/">Go</a></div>'
	) }</div>`
);
const buttons = ( className, attributes ) =>
	block(
		'corex/carousel',
		{ className, ...attributes },
		slide( BUTTON ).repeat( 4 )
	);

const MOVING = [
	buttons( 'cx136-one', {} ),
	buttons( 'cx136-three', { perView: 3 } ),
	buttons( 'cx136-full', { perView: 3, align: 'full' } ),
	block(
		'group',
		{
			align: 'full',
			layout: { type: 'constrained' },
			style: { spacing: { padding: { left: '0', right: '0' } } },
		},
		`<div class="wp-block-group alignfull" style="padding-right:0;padding-left:0">${ buttons(
			'cx136-flush',
			{ perView: 3 }
		) }</div>`
	),
	block(
		'corex/carousel',
		{ className: 'cx136-long' },
		slidesOf( `https://example.test/${ 'address'.repeat( 12 ) }` )
	),
	block(
		'corex/carousel',
		{ className: 'cx136-still', perView: 2 },
		slide(
			block(
				'corex/carousel',
				{ className: 'cx136-inner-auto', autoplay: true },
				slidesOf( 'Inner 1', 'Inner 2', 'Inner 3' )
			)
		) + slidesOf( 'Outer 2', 'Outer 3', 'Outer 4' )
	),
	block(
		'spacer',
		{ height: '1500px' },
		'<div style="height:1500px" aria-hidden="true" class="wp-block-spacer"></div>'
	),
	block(
		'corex/carousel',
		{ className: 'cx136-below', autoplay: true },
		slidesOf( 'Below 1', 'Below 2', 'Below 3' )
	),
].join( '' );

/** Carousels with sizes, and one saved before them (spec 149 slice 3). */
const EIGHT = slidesOf( '1', '2', '3', '4', '5', '6', '7', '8' );
const sized = ( name, attributes, inner = EIGHT ) =>
	block(
		'corex/carousel',
		{ className: `cx149-${ name }`, ...attributes },
		inner
	);
const FIT = { fitScreen: true };
const SIZES = [
	...[ 1, 2, 3, 4, 5, 6 ].map( ( perView ) =>
		sized( `fit-${ perView }`, { perView, ...FIT } )
	),
	sized( 'saved', { perView: 4 } ),
	sized( 'width', { sizeBy: 'width', slideWidth: '20rem' } ),
	sized(
		'width-few',
		{ sizeBy: 'width', slideWidth: '20rem' },
		slidesOf( '1', '2' )
	),
	sized( 'few', { perView: 4, ...FIT }, slidesOf( '1', '2', '3' ) ),
	sized( 'saved-few', { perView: 4 }, slidesOf( '1', '2', '3' ) ),
	sized( 'one', { perView: 3, ...FIT }, slidesOf( '1' ) ),
	sized( 'stack', { perView: 3, stackPhone: 3, ...FIT } ),
	sized(
		'edge',
		{ perView: 3, align: 'full', ...FIT },
		slide( BUTTON ).repeat( 4 )
	),
	sized( 'ring', { perView: 3, ...FIT }, slide( BUTTON ).repeat( 4 ) ),
	sized(
		'around',
		{ perView: 2, ...FIT },
		slide( sized( 'inside', { perView: 2 }, slidesOf( 'a', 'b', 'c' ) ) ) +
			slidesOf( '2', '3' )
	),
].join( '' );
const CHILD = 'corex-e2e-carousel-child';

const made = {
	sizes: null,
	moving: null,
	page: null,
	old: null,
	migrated: null,
	draft: null,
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
	const create = async ( title, status, content ) =>
		(
			await page.request.post( route( 'wp/v2/pages' ), {
				headers: { 'X-WP-Nonce': nonce },
				data: { title, status, content },
			} )
		).json();
	made.page = await create( 'cx136-carousel', 'publish', PAGE );
	made.sizes = await create( 'cx149-carousel-sizes', 'publish', SIZES );
	made.moving = await create( 'cx136-carousel-moving', 'publish', MOVING );
	made.old = await create( 'cx136-carousel-old', 'publish', OLD );
	made.migrated = await create( 'cx136-carousel-migrated', 'publish', OLD );
	made.draft = await create( 'cx136 carousel in the editor', 'draft', PAGE );
	await context.close();
} );

test.afterAll( async ( { browser } ) => {
	const { context, page, nonce, route } = await adminSession( browser );
	for ( const entry of Object.values( made ) ) {
		if ( entry?.id ) {
			await page.request.delete(
				route( `wp/v2/pages/${ entry.id }`, 'force=true' ),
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
 * @param {Object}                             [options.viewport] The window.
 * @param {string}                             [options.baseURL]  The site, for the cookies.
 * @param {string}                             [options.child]    A child theme of the fixtures to draw it under.
 * @return {Promise<{context: import('@playwright/test').BrowserContext, page: import('@playwright/test').Page}>} The page, loaded.
 */
async function visit(
	browser,
	{ url, scripts = true, arabic = false, viewport = DESKTOP, baseURL, child }
) {
	const context = await browser.newContext( {
		storageState: VISITOR,
		javaScriptEnabled: scripts,
		viewport,
	} );
	if ( arabic ) {
		await context.addCookies( [
			{ name: 'corex_e2e_locale', value: 'ar', url: baseURL },
		] );
	}
	if ( child ) {
		await context.addCookies( [
			{ name: 'corex_e2e_child', value: child, url: baseURL },
		] );
	}
	const page = await context.newPage();
	await page.goto( url );

	return { context, page };
}

/**
 * A carousel's own elements, not those of a carousel inside one of its slides.
 *
 * @param {import('@playwright/test').Locator} carousel The carousel's root.
 * @return {Object} Its viewport, slides, arrows and dots.
 */
function partsOf( carousel ) {
	const viewport = carousel.locator( ':scope > .corex-carousel__viewport' );
	const controls = carousel.locator( ':scope > .corex-carousel__controls' );

	return {
		viewport,
		slides: viewport.locator(
			':scope > .corex-carousel__track > .corex-carousel__slide'
		),
		prev: controls.locator( '.corex-carousel__arrow--prev' ),
		next: controls.locator( '.corex-carousel__arrow--next' ),
		dots: controls.locator( '.corex-carousel__dot' ),
	};
}

/**
 * The indexes of the slides wholly inside the carousel's viewport, measured (a pixel of rounding).
 *
 * @param {import('@playwright/test').Locator} carousel The carousel's root.
 * @return {Promise<Array<number>>} The slides in view.
 */
function inView( carousel ) {
	return carousel.evaluate( ( root ) => {
		const viewport = root.querySelector( '.corex-carousel__viewport' );
		const frame = viewport.getBoundingClientRect();

		return Array.from(
			root.querySelector( '.corex-carousel__track' ).children
		)
			.filter( ( child ) =>
				child.classList.contains( 'corex-carousel__slide' )
			)
			.map( ( child ) => child.getBoundingClientRect() )
			.flatMap( ( box, index ) =>
				box.left >= frame.left - 1 && box.right <= frame.right + 1
					? [ index ]
					: []
			);
	} );
}

/**
 * How much wider than the window the page is.
 *
 * @param {import('@playwright/test').Page} page The page.
 * @return {Promise<number>} Pixels, 0 when it does not scroll sideways.
 */
const pageOverflow = ( page ) =>
	page.evaluate(
		() =>
			document.documentElement.scrollWidth -
			document.documentElement.clientWidth
	);

const currentDots = ( dots ) =>
	dots.evaluateAll( ( all ) =>
		all.flatMap( ( dot, index ) =>
			dot.getAttribute( 'aria-current' ) === 'true' ? [ index ] : []
		)
	);

for ( const [ size, viewport ] of [
	[ '1280px', DESKTOP ],
	[ '375px', PHONE ],
] ) {
	for ( const arabic of [ false, true ] ) {
		const language = arabic ? 'in Arabic, right to left' : 'in English';

		test( `US6 criterion 1, FR-036: slides hold an image, a testimonial and columns, moved by the arrows and dots, at ${ size } ${ language }`, async ( {
			browser,
			baseURL,
		} ) => {
			const { context, page } = await visit( browser, {
				url: made.page.link,
				viewport,
				arabic,
				baseURL,
			} );
			const work = page.locator( '.cx136-work' );
			const { slides, prev, next, dots } = partsOf( work );
			await work.scrollIntoViewIfNeeded();

			expect(
				await work.evaluate(
					( root ) => window.getComputedStyle( root ).direction
				)
			).toBe( arabic ? 'rtl' : 'ltr' );
			await expect( slides ).toHaveCount( 3 );
			await expect( slides.nth( 0 ).locator( 'img' ) ).toHaveAttribute(
				'alt',
				'The WordPress mark'
			);
			await expect(
				slides.nth( 1 ).locator( 'blockquote' )
			).toContainText( 'They answered the same day.' );
			await expect(
				slides.nth( 2 ).getByRole( 'link', { name: 'Read the case' } )
			).toHaveCount( 1 );

			// One in view, as wide as the carousel, and the next one on the reading side of it.
			expect( await inView( work ) ).toEqual( [ 0 ] );
			const [ whole, first, second ] = await Promise.all( [
				work.boundingBox(),
				slides.nth( 0 ).boundingBox(),
				slides.nth( 1 ).boundingBox(),
			] );
			expect( Math.abs( first.width - whole.width ) ).toBeLessThan( 1 );
			expect( arabic ? second.x < first.x : second.x > first.x ).toBe(
				true
			);

			await next.click();
			await expect.poll( () => inView( work ) ).toEqual( [ 1 ] );
			await expect.poll( () => currentDots( dots ) ).toEqual( [ 1 ] );
			await dots.nth( 2 ).click();
			await expect.poll( () => inView( work ) ).toEqual( [ 2 ] );
			await expect.poll( () => currentDots( dots ) ).toEqual( [ 2 ] );
			await expect(
				slides.nth( 2 ).getByRole( 'link', { name: 'Read the case' } )
			).toBeInViewport();
			await prev.click();
			await expect.poll( () => inView( work ) ).toEqual( [ 1 ] );

			// The row scrolls, the page does not.
			expect( await pageOverflow( page ) ).toBe( 0 );
			await context.close();
		} );
	}
}

test( 'FR-036: the first and the last block sit flush with their slide, as its text did', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, { url: made.page.link } );
	const { slides } = partsOf( page.locator( '.cx136-logos' ) );
	const gaps = await slides.first().evaluate( ( element ) => {
		const box = element.getBoundingClientRect();
		const text = element.querySelector( 'p' ).getBoundingClientRect();

		return [ text.top - box.top, text.left - box.left ];
	} );

	expect( gaps ).toEqual( [ 0, 0 ] );
	await context.close();
} );

for ( const arabic of [ false, true ] ) {
	const language = arabic ? 'in Arabic' : 'in English';

	test( `FR-036: the keyboard reaches the row and the controls and moves the slides, ${ language }`, async ( {
		browser,
		baseURL,
	} ) => {
		const { context, page } = await visit( browser, {
			url: made.page.link,
			arabic,
			baseURL,
		} );
		const work = page.locator( '.cx136-work' );
		const { viewport: row, next, prev } = partsOf( work );

		// The row is a stop of its own: the arrow key that points at the next slide scrolls it.
		await row.focus();
		await expect( row ).toBeFocused();
		await page.keyboard.press( arabic ? 'ArrowLeft' : 'ArrowRight' );
		await expect.poll( () => inView( work ) ).toEqual( [ 1 ] );

		// From the row, Tab goes through the slides' links to the controls.
		const reached = work.locator( '.corex-carousel__arrow--prev:focus' );
		for (
			let presses = 0;
			presses < 10 && ( await reached.count() ) === 0;
			presses++
		) {
			await page.keyboard.press( 'Tab' );
		}
		await expect( prev ).toBeFocused();
		await page.keyboard.press( 'Enter' );
		await expect.poll( () => inView( work ) ).not.toEqual( [ 2 ] );

		await next.focus();
		await page.keyboard.press( 'Space' );
		await page.keyboard.press( 'Space' );
		await expect.poll( () => inView( work ) ).toEqual( [ 2 ] );
		await context.close();
	} );
}

test( "FR-036: a site's own width for a slide wins with one in view, and gives way to the count with more", async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, { url: made.page.link } );
	// One class, as a site writes it; the carousel's own rule weighs two where the count sets the width.
	await page.addStyleTag( {
		content: '.corex-carousel__slide { flex-basis: 85% }',
	} );
	const share = ( name ) =>
		page
			.locator( `.${ name } .corex-carousel__slide` )
			.first()
			.evaluate(
				( first ) =>
					first.getBoundingClientRect().width /
					first.closest( '.corex-carousel__viewport' ).clientWidth
			);

	expect( await share( 'cx136-work' ) ).toBeCloseTo( 0.85, 2 );
	expect( await share( 'cx136-logos' ) ).toBeLessThan( 0.34 );
	await context.close();
} );

test( 'FR-036: with scripts off every slide is present and the row scrolls', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, {
		url: made.page.link,
		scripts: false,
	} );
	const work = page.locator( '.cx136-work' );
	const { viewport: row, slides } = partsOf( work );

	await expect( slides ).toHaveCount( 3 );
	for ( let index = 0; index < 3; index++ ) {
		await expect( slides.nth( index ) ).toBeVisible();
	}
	await row.focus();
	await page.keyboard.press( 'ArrowRight' );
	await expect.poll( () => inView( work ) ).toEqual( [ 1 ] );
	await context.close();
} );

test( 'edge case: two carousels on a page, and one inside another, work apart', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, { url: made.page.link } );
	const work = page.locator( '.cx136-work' );
	const logos = page.locator( '.cx136-logos' );
	const outer = page.locator( '.cx136-outer' );
	const inner = page.locator( '.cx136-inner' );

	// Each counts its own slides: the inner one's are not the outer one's.
	await expect( partsOf( outer ).slides ).toHaveCount( 4 );
	await expect( partsOf( outer ).dots ).toHaveCount( 4 );
	await expect( partsOf( inner ).slides ).toHaveCount( 3 );
	await expect( partsOf( inner ).dots ).toHaveCount( 3 );
	expect(
		await partsOf( outer ).slides.evaluateAll( ( all ) =>
			all.map( ( one ) => one.getAttribute( 'aria-label' ) )
		)
	).toEqual( [ '1 of 4', '2 of 4', '3 of 4', '4 of 4' ] );

	// And keeps its own count in view: three, two, and one inside it.
	expect( await inView( logos ) ).toEqual( [ 0, 1, 2 ] );
	expect( await inView( outer ) ).toEqual( [ 0, 1 ] );
	expect( await inView( inner ) ).toEqual( [ 0 ] );

	await partsOf( logos ).next.click();
	await expect.poll( () => inView( logos ) ).toEqual( [ 1, 2, 3 ] );
	expect( await inView( work ) ).toEqual( [ 0 ] );

	await partsOf( inner ).next.click();
	await expect.poll( () => inView( inner ) ).toEqual( [ 1 ] );
	expect( await inView( outer ) ).toEqual( [ 0, 1 ] );
	expect( await currentDots( partsOf( outer ).dots ) ).toHaveLength( 1 );
	await expect
		.poll( () => currentDots( partsOf( inner ).dots ) )
		.toEqual( [ 1 ] );

	await partsOf( outer ).dots.nth( 2 ).click();
	await expect.poll( () => inView( outer ) ).toEqual( [ 2, 3 ] );
	expect( await inView( inner ) ).toEqual( [ 1 ] );
	await context.close();
} );

for ( const arabic of [ false, true ] ) {
	const language = arabic ? 'in Arabic' : 'in English';

	test( `FR-036: a carousel that advances by itself moves its own row, not the page or the carousel around it, ${ language }`, async ( {
		browser,
		baseURL,
	} ) => {
		const { context, page } = await visit( browser, {
			url: made.moving.link,
			arabic,
			baseURL,
		} );
		const below = page.locator( '.cx136-below' );
		const outer = page.locator( '.cx136-still' );
		const inner = page.locator( '.cx136-inner-auto' );
		await expect( below ).not.toBeInViewport();

		// Autoplay moves a slide every five seconds.
		for ( const carousel of [ below, inner ] ) {
			await expect
				.poll( () => inView( carousel ), { timeout: 9000 } )
				.not.toEqual( [ 0 ] );
		}
		expect( await inView( outer ) ).toEqual( [ 0, 1 ] );
		expect(
			await partsOf( outer ).viewport.evaluate(
				( row ) => row.scrollLeft
			)
		).toBe( 0 );
		expect( await page.evaluate( () => window.scrollY ) ).toBe( 0 );
		await context.close();
	} );
}

test( 'FR-036: the marked dot is the first slide in view, and the arrows reach both ends of the row', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, { url: made.page.link } );
	const logos = page.locator( '.cx136-logos' );
	const { viewport: row, prev, next, dots } = partsOf( logos );
	await logos.scrollIntoViewIfNeeded();
	expect( await currentDots( dots ) ).toEqual( [ 0 ] );

	// Four slides, three in view: the row ends at the second, the arrows go on to the fourth.
	for ( const [ arrow, dot, seen ] of [
		[ next, 1, [ 1, 2, 3 ] ],
		[ next, 2, [ 1, 2, 3 ] ],
		[ next, 3, [ 1, 2, 3 ] ],
		[ prev, 2, [ 1, 2, 3 ] ],
		[ prev, 1, [ 1, 2, 3 ] ],
		[ prev, 0, [ 0, 1, 2 ] ],
	] ) {
		await arrow.click();
		await expect.poll( () => inView( logos ) ).toEqual( seen );
		expect( await currentDots( dots ) ).toEqual( [ dot ] );
	}

	// Scrolled by hand, the row marks what it shows.
	await row.focus();
	await page.keyboard.press( 'ArrowRight' );
	await expect.poll( () => inView( logos ) ).toEqual( [ 1, 2, 3 ] );
	await expect.poll( () => currentDots( dots ) ).toEqual( [ 1 ] );
	await context.close();
} );

for ( const viewport of [ DESKTOP, PHONE ] ) {
	test( `the row has room above and below for a focus ring, its own is whole, and no slide moves for it, at ${ viewport.width }px`, async ( {
		browser,
	} ) => {
		const { context, page } = await visit( browser, {
			url: made.moving.link,
			viewport,
		} );

		for ( const name of [ 'one', 'three', 'full', 'flush' ] ) {
			const carousel = page.locator( `.cx136-${ name }` );
			await partsOf( carousel ).viewport.focus();
			const own = await carousel.evaluate( ( root ) => {
				const row = root.querySelector( '.corex-carousel__viewport' );
				const { outlineWidth, outlineOffset, outlineStyle } =
					window.getComputedStyle( row );
				const [ whole, frame, controls, first ] = [
					root,
					row,
					row.nextElementSibling,
					row.firstElementChild.firstElementChild,
				].map( ( element ) => element.getBoundingClientRect() );

				return {
					style: outlineStyle,
					outside:
						parseFloat( outlineWidth ) +
						parseFloat( outlineOffset ),
					aboveControls: controls.top - frame.bottom,
					sides: [
						frame.left - whole.left,
						whole.right - frame.right,
					],
					moved: [ first.left - whole.left, first.top - whole.top ],
				};
			} );
			expect( own, name ).toMatchObject( {
				style: 'solid',
				outside: 0,
				sides: [ 0, 0 ],
				moved: [ 0, 0 ],
			} );
			expect( own.aboveControls, name ).toBeGreaterThan( 0 );

			await page.keyboard.press( 'Tab' );
			const button = await carousel.evaluate( ( root ) => {
				const row = root.querySelector( '.corex-carousel__viewport' );
				const link = row.querySelector( 'a:focus-visible' );
				const style = window.getComputedStyle( link );
				const frame = row.getBoundingClientRect();
				const box = link.getBoundingClientRect();

				return {
					ring:
						parseFloat( style.outlineWidth ) +
						parseFloat( style.outlineOffset ),
					above: box.top - frame.top,
					below: frame.bottom - box.bottom,
				};
			} );
			expect( button.ring, name ).toBeGreaterThan( 0 );
			expect( button.above, name ).toBeGreaterThanOrEqual( button.ring );
			expect( button.below, name ).toBeGreaterThanOrEqual( button.ring );
		}
		expect( await pageOverflow( page ) ).toBe( 0 );
		await context.close();
	} );
}

test( 'a long word or address wraps in its slide at 375px', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, {
		url: made.moving.link,
		viewport: PHONE,
	} );
	const { slides } = partsOf( page.locator( '.cx136-long' ) );
	const widths = await slides
		.first()
		.evaluate( ( element ) => [
			element.scrollWidth,
			element.clientWidth,
		] );

	expect( widths[ 0 ] ).toBe( widths[ 1 ] );
	await context.close();
} );

test( 'US6 criterion 2, FR-039: a carousel saved before the change keeps its slides', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, { url: made.old.link } );
	const carousel = page.locator( '.corex-carousel' );
	const { slides, next, dots } = partsOf( carousel );

	await expect( slides ).toHaveText( [
		'Fast replies.',
		'A partner we trust.',
	] );
	await expect( slides.first().locator( 'strong' ) ).toHaveText( 'replies' );
	await expect( dots ).toHaveCount( 2 );
	await next.click();
	await expect.poll( () => inView( carousel ) ).toEqual( [ 1 ] );
	await context.close();
} );

/**
 * Opens a page in the editor and waits for its carousel.
 *
 * @param {import('@playwright/test').Page} page The admin's page.
 * @param {number}                          id   The page's id.
 * @return {Promise<import('@playwright/test').FrameLocator>} The editor's canvas.
 */
async function openInEditor( page, id ) {
	await page.setViewportSize( DESKTOP );
	await page.goto( `/wp-admin/post.php?post=${ id }&action=edit` );
	const canvas = page.frameLocator( 'iframe[name="editor-canvas"]' );
	await expect(
		canvas.locator( '.wp-block-corex-carousel' ).first()
	).toBeVisible( { timeout: 45_000 } );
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

test( 'FR-039: opened in the editor an old carousel becomes slides, and the page saved from it keeps the text', async ( {
	page,
	browser,
} ) => {
	const canvas = await openInEditor( page, made.migrated.id );
	const carousel = canvas.locator( '.wp-block-corex-carousel' );
	const shape = () =>
		page.evaluate( () => {
			const [ root ] = window.wp.data
				.select( 'core/block-editor' )
				.getBlocks();

			return {
				slides: root.attributes.slides,
				label: root.attributes.label,
				inner: root.innerBlocks.map( ( child ) => [
					child.name,
					child.innerBlocks
						.map( ( one ) => String( one.attributes.content ) )
						.join( '|' ),
				] ),
			};
		} );

	expect( await shape() ).toEqual( {
		slides: [],
		label: 'Clients',
		inner: [
			[ 'corex/slide', 'Fast <strong>replies</strong>.' ],
			// The slide with no text is kept, for the editor to fill or remove.
			[ 'corex/slide', '' ],
			[ 'corex/slide', 'A partner we trust.' ],
		],
	} );
	await expect( canvas.locator( '.block-editor-warning' ) ).toHaveCount( 0 );
	// Opened and left alone, the page has nothing to save.
	await page.waitForTimeout( 1000 );
	expect( await isDirty( page ) ).toBe( false );

	// The text is typed where it stands.
	await partsOf( carousel ).slides.first().locator( 'p' ).click();
	await page.keyboard.press( 'End' );
	await page.keyboard.type( ' Always.' );
	await page.evaluate( () =>
		window.wp.data.dispatch( 'core/editor' ).savePost()
	);
	await expect.poll( () => isDirty( page ) ).toBe( false );
	const saved = await page.evaluate( () =>
		window.wp.data.select( 'core/editor' ).getEditedPostContent()
	);
	expect( saved ).not.toContain( '"slides"' );
	expect( saved.match( /<!-- wp:corex\/slide /g ) ).toHaveLength( 3 );

	const visitor = await visit( browser, { url: made.migrated.link } );
	await expect(
		partsOf( visitor.page.locator( '.corex-carousel' ) ).slides
	).toHaveText( [ 'Fast replies. Always.', 'A partner we trust.' ] );
	await visitor.context.close();
} );

test( 'US6 criterion 3: in the editor each slide is edited where it stands, and every one is in reach', async ( {
	page,
} ) => {
	const canvas = await openInEditor( page, made.draft.id );
	const work = canvas.locator( '.cx136-work' );
	const { slides, next, prev, dots } = partsOf( work );

	await expect( canvas.locator( '.block-editor-warning' ) ).toHaveCount( 0 );
	await expect( slides ).toHaveCount( 3 );
	expect( await isDirty( page ) ).toBe( false );

	// One after another in the row, as on the page: the same width, side by side.
	const whole = await work.boundingBox();
	const boxes = await slides.evaluateAll( ( all ) =>
		all.map( ( one ) => {
			const { left, top, width } = one.getBoundingClientRect();

			return { left, top, width };
		} )
	);
	expect( boxes.map( ( { top } ) => top ) ).toEqual(
		Array( 3 ).fill( boxes[ 0 ].top )
	);
	expect( boxes[ 1 ].left ).toBeGreaterThan( boxes[ 0 ].left );
	expect( Math.abs( boxes[ 0 ].width - whole.width ) ).toBeLessThan( 1 );

	await next.click();
	await expect.poll( () => inView( work ) ).toEqual( [ 1 ] );
	await next.click();
	await expect.poll( () => inView( work ) ).toEqual( [ 2 ] );
	await prev.click();
	await expect.poll( () => inView( work ) ).toEqual( [ 1 ] );
	await dots.nth( 2 ).click();
	await expect.poll( () => inView( work ) ).toEqual( [ 2 ] );
	expect( await currentDots( dots ) ).toEqual( [ 2 ] );

	await slides.nth( 2 ).getByText( 'Two weeks of work.' ).click();
	await page.keyboard.press( 'End' );
	await page.keyboard.type( ' No more.' );
	await expect( slides.nth( 2 ) ).toContainText(
		'Two weeks of work. No more.'
	);

	// A carousel in a slide has its own dots, and its arrows move only its slides.
	const inner = canvas.locator( '.cx136-inner' );
	await expect( partsOf( inner ).dots ).toHaveCount( 3 );
	await partsOf( inner ).next.click();
	await expect.poll( () => inView( inner ) ).toEqual( [ 1 ] );
	expect( await inView( canvas.locator( '.cx136-outer' ) ) ).toEqual( [
		0, 1,
	] );

	// "Add slide", in the carousel's toolbar, puts one at the end and goes to it. The editor hides the
	// toolbar while a person types, until the pointer moves.
	await page.mouse.move( 400, 400 );
	await page.mouse.move( 420, 420, { steps: 4 } );
	await page.evaluate( () => {
		const [ first ] = window.wp.data
			.select( 'core/block-editor' )
			.getBlocks();
		window.wp.data
			.dispatch( 'core/block-editor' )
			.selectBlock( first.clientId );
	} );
	await page
		.getByRole( 'button', { name: 'Add slide', exact: true } )
		.click();
	await expect( slides ).toHaveCount( 4 );
	await expect.poll( () => inView( work ) ).toEqual( [ 3 ] );
	await expect( dots ).toHaveCount( 4 );

	// Selected, it has no "+" of the editor's over a slide.
	await expect(
		partsOf( work ).viewport.locator(
			':scope > .corex-carousel__track > .block-list-appender'
		)
	).toHaveCount( 0 );

	// Emptied, it asks where its slides come from (spec 149, FR-010): "My own slides" starts it with two.
	await page.evaluate( () => {
		const [ first ] = window.wp.data
			.select( 'core/block-editor' )
			.getBlocks();
		const { removeBlocks, selectBlock } =
			window.wp.data.dispatch( 'core/block-editor' );
		removeBlocks(
			first.innerBlocks.map( ( { clientId } ) => clientId ),
			false
		);
		selectBlock( first.clientId );
	} );
	await work
		.getByRole( 'button', { name: 'My own slides', exact: true } )
		.click();
	await expect( slides ).toHaveCount( 2 );
} );

/**
 * What a carousel shows, measured from its boxes.
 *
 * @param {import('@playwright/test').Page} page The page.
 * @param {string}                          name The carousel's class, less its prefix.
 * @return {Promise<Object>} How many slides are whole, how much of the next shows, the gap between the first two, whether
 *         the controls show, how many slides are drawn, whether they stand under each other, and the row's width.
 */
function sizeOf( page, name ) {
	return page.locator( `.cx149-${ name }` ).evaluate( ( root ) => {
		const row = root.querySelector( '.corex-carousel__track' );
		const slides = Array.from( row.children ).filter(
			( one ) => one.getClientRects().length
		);
		const frame = row.getBoundingClientRect();
		const boxes = slides.map( ( one ) => one.getBoundingClientRect() );
		const isWhole = ( box ) =>
			box.left >= frame.left - 1 && box.right <= frame.right + 1;
		const next = boxes.find(
			( box ) =>
				! isWhole( box ) &&
				box.right > frame.left + 1 &&
				box.left < frame.right - 1
		);
		const isStacked =
			boxes.length > 1 && boxes[ 1 ].top >= boxes[ 0 ].bottom;
		let gap = null;
		if ( isStacked ) {
			gap = boxes[ 1 ].top - boxes[ 0 ].bottom;
		} else if ( boxes.length > 1 ) {
			gap = Math.max(
				boxes[ 1 ].left - boxes[ 0 ].right,
				boxes[ 0 ].left - boxes[ 1 ].right
			);
		}

		return {
			whole: boxes.filter( isWhole ).length,
			part: next
				? Math.round(
						Math.min( next.right, frame.right ) -
							Math.max( next.left, frame.left )
					)
				: 0,
			gap: gap === null ? null : Math.round( gap ),
			hasControls:
				root
					.querySelector( ':scope > .corex-carousel__controls' )
					.getClientRects().length > 0,
			drawn: slides.length,
			isStacked,
			width: Math.round( boxes[ 0 ].width ),
			row: Math.round( frame.width ),
			startsAtStart:
				Math.abs(
					window.getComputedStyle( row ).direction === 'rtl'
						? frame.right - boxes[ 0 ].right
						: boxes[ 0 ].left - frame.left
				) <= 1,
		};
	} );
}

const TABLET = { width: 900, height: 900 };
/** Design 149-D1: the whole slides, and whether part of the next shows, for 1 to 6 on a desktop. */
const TABLE = [
	[ 'a desktop', DESKTOP, [ 1, 2, 3, 4, 5, 6 ], [] ],
	[ 'a tablet', TABLET, [ 1, 2, 2, 3, 4, 4 ], [] ],
	[ 'a phone', PHONE, [ 1, 1, 1, 1, 2, 2 ], [ 2, 3, 4 ] ],
];

for ( const [ screen, viewport, counts, peeks ] of TABLE ) {
	for ( const [ how, options ] of [
		[ 'left to right', {} ],
		[ 'right to left', { arabic: true } ],
		[ 'with scripts off', { scripts: false } ],
	] ) {
		test( `spec 149 FR-020, FR-021, FR-027: ${ screen } shows the slides that fit it, ${ how }`, async ( {
			browser,
			baseURL,
		} ) => {
			const { context, page } = await visit( browser, {
				url: made.sizes.link,
				viewport,
				baseURL,
				...options,
			} );

			for ( const [ at, count ] of counts.entries() ) {
				const perView = at + 1;
				expect(
					await sizeOf( page, `fit-${ perView }` ),
					`${ perView } on a desktop`
				).toMatchObject( {
					whole: count,
					part: peeks.includes( perView ) ? 40 : 0,
					gap: 24,
					startsAtStart: true,
					drawn: 8,
				} );
			}
			// One saved before keeps its count, and its gap (FR-029).
			expect( await sizeOf( page, 'saved' ) ).toMatchObject( {
				whole: 4,
				gap: 16,
			} );
			expect( await sizeOf( page, 'inside' ) ).toMatchObject( {
				whole: 2,
				gap: 16,
			} );
			expect( await pageOverflow( page ) ).toBe( 0 );
			await context.close();
		} );
	}
}

test( 'spec 149 FR-020: one slide width shows as many as fit, and none wider than the row', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, { url: made.sizes.link } );
	const wide = await sizeOf( page, 'width' );

	expect( wide.width ).toBe( 320 );
	expect( wide.whole ).toBe( Math.floor( ( wide.row + 24 ) / 344 ) );
	await page.setViewportSize( { width: 320, height: 800 } );
	const narrow = await sizeOf( page, 'width' );
	expect( narrow.row ).toBeLessThan( 320 );
	expect( narrow ).toMatchObject( { width: narrow.row, whole: 1 } );
	expect( await pageOverflow( page ) ).toBe( 0 );
	await context.close();
} );

test( 'spec 149, edge case: slides that all fit stand still at the start, with no control', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, { url: made.sizes.link } );
	const still = { hasControls: false, startsAtStart: true };

	expect( await sizeOf( page, 'few' ) ).toMatchObject( still );
	expect( await sizeOf( page, 'one' ) ).toMatchObject( still );
	await expect(
		page.locator( '.cx149-width-few > .corex-carousel__controls' )
	).toBeHidden();
	// One saved before keeps them, as it did (FR-029).
	expect( ( await sizeOf( page, 'saved-few' ) ).hasControls ).toBe( true );

	await page.setViewportSize( PHONE );
	await expect(
		page.locator( '.cx149-width-few > .corex-carousel__controls' )
	).toBeVisible();
	expect( ( await sizeOf( page, 'few' ) ).hasControls ).toBe( true );
	expect( await sizeOf( page, 'one' ) ).toMatchObject( still );
	const one = await sizeOf( page, 'one' );
	expect( one.width ).toBe( one.row );
	await context.close();
} );

for ( const scripts of [ true, false ] ) {
	test( `spec 149 FR-021a: a phone stacks the first slides, with no control, scripts ${
		scripts ? 'on' : 'off'
	}`, async ( { browser } ) => {
		const { context, page } = await visit( browser, {
			url: made.sizes.link,
			viewport: PHONE,
			scripts,
		} );
		const stacked = await sizeOf( page, 'stack' );

		expect( stacked ).toMatchObject( {
			drawn: 3,
			isStacked: true,
			gap: 24,
			hasControls: false,
			width: stacked.row,
		} );
		await page.setViewportSize( TABLET );
		expect( await sizeOf( page, 'stack' ) ).toMatchObject( {
			drawn: 8,
			isStacked: false,
			whole: 2,
		} );
		await context.close();
	} );
}

for ( const arabic of [ false, true ] ) {
	test( `spec 149: the row keeps room at its two ends for a focus ring, and none at the window's edge, ${
		arabic ? 'right to left' : 'left to right'
	}`, async ( { browser, baseURL } ) => {
		const { context, page } = await visit( browser, {
			url: made.sizes.link,
			arabic,
			baseURL,
		} );
		// The least room between a slide and what clips it, for the slide at an end of the row.
		const room = ( name, at ) =>
			page.locator( `.cx149-${ name }` ).evaluate( ( root, index ) => {
				const row = root.querySelector( '.corex-carousel__viewport' );
				const isRtl =
					window.getComputedStyle( row ).direction === 'rtl';
				row.scrollTo( {
					left: index * row.scrollWidth * ( isRtl ? 1 : -1 ),
					behavior: 'instant',
				} );
				const clip = row.getBoundingClientRect();
				const box = Array.from(
					root.querySelector( '.corex-carousel__track' ).children
				)
					.at( index )
					.getBoundingClientRect();

				return Math.min( box.left - clip.left, clip.right - box.right );
			}, at );

		for ( const at of [ 0, -1 ] ) {
			expect( await room( 'ring', at ) ).toBeGreaterThan( 2.9 );
			expect( Math.abs( await room( 'edge', at ) ) ).toBeLessThan( 1 );
		}
		expect( await pageOverflow( page ) ).toBe( 0 );
		await context.close();
	} );
}

test( 'spec 149 FR-080, FR-081, FR-085: a client theme changes the gap, the part of the next slide and both widths', async ( {
	browser,
	baseURL,
} ) => {
	const { context, page } = await visit( browser, {
		url: made.sizes.link,
		child: CHILD,
		baseURL,
	} );

	// 1280px is a desktop in CoreX, and a tablet in this theme.
	expect( await sizeOf( page, 'fit-4' ) ).toMatchObject( {
		whole: 3,
		gap: 10,
	} );
	await page.setViewportSize( { width: 1310, height: 900 } );
	expect( ( await sizeOf( page, 'fit-4' ) ).whole ).toBe( 4 );
	// 750px is a phone in CoreX, and a tablet in this theme.
	await page.setViewportSize( { width: 750, height: 900 } );
	expect( ( await sizeOf( page, 'fit-4' ) ).whole ).toBe( 3 );
	await page.setViewportSize( PHONE );
	expect( await sizeOf( page, 'fit-4' ) ).toMatchObject( {
		whole: 1,
		part: 64,
		gap: 10,
	} );
	// One saved before reads none of them (FR-029).
	expect( ( await sizeOf( page, 'saved' ) ).gap ).toBe( 16 );
	await context.close();
} );

test( 'spec 149 FR-021: a carousel put in from the inserter fits the screen, and one saved before does not', async ( {
	browser,
} ) => {
	const { context, page } = await adminSession( browser );
	await page.goto( `/wp-admin/post.php?post=${ made.draft.id }&action=edit` );
	const fits = await page.evaluate( async () => {
		const { select } = window.wp.data;
		while ( ! select( 'core/block-editor' ).getBlocks().length ) {
			await new Promise( ( done ) => setTimeout( done, 100 ) );
		}
		const item = select( 'core/block-editor' )
			.getInserterItems()
			.find( ( { name } ) => name === 'corex/carousel' );

		return {
			inserted: item.initialAttributes?.fitScreen,
			saved: select( 'core/block-editor' ).getBlocks()[ 0 ].attributes
				.fitScreen,
		};
	} );

	expect( fits ).toEqual( { inserted: true, saved: false } );
	await context.close();
} );
