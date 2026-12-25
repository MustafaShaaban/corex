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
 * (`fixtures/themes/corex-e2e-carousel-child`). A second page is for where the current slide and the arrows stand, the
 * slide a carousel opens on, and its controls (FR-022 to FR-023a, FR-025). Boxes are measured, never text. The spec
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
const TEN = EIGHT + slidesOf( '9', '10' );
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

/** Carousels by where things stand in them, below a page's worth of room (spec 149 slice 3). */
const THREE = { perView: 3, ...FIT };
const band = ( name, inner ) =>
	block(
		'group',
		{ className: `is-style-corex-band-${ name }` },
		`<div class="wp-block-group is-style-corex-band-${ name }">${ inner }</div>`
	);
const PLACED = [
	sized( 'stops', THREE ),
	sized( 'loop', { ...THREE, loop: true }, slidesOf( '1', '2', '3', '4' ) ),
	sized( 'center', { ...THREE, slideAlign: 'center' } ),
	sized( 'sides', { ...THREE, arrowsAt: 'sides' } ),
	sized( 'over', { ...THREE, arrowsAt: 'sides' } ),
	sized( 'no-arrows', { ...THREE, arrows: false } ),
	sized( 'no-dots', { ...THREE, dots: false } ),
	sized( 'before', { perView: 3 } ),
	band( 'quiet', sized( 'on-quiet', THREE ) ),
	band( 'dark', sized( 'on-dark', THREE ) ),
	sized( 'open', { ...THREE, openingSlide: 3 } ),
	sized( 'open-center', {
		...THREE,
		openingSlide: 3,
		slideAlign: 'center',
	} ),
	sized( 'open-last', { ...THREE, openingSlide: 99 } ),
	sized( 'no-controls', { ...THREE, arrows: false, dots: false } ),
	sized( 'fade', { ...THREE, fade: 'both' }, slide( BUTTON ).repeat( 8 ) ),
	sized(
		'fade-over',
		{ ...THREE, arrowsAt: 'sides' },
		slide( BUTTON ).repeat( 8 )
	),
	sized( 'moving', { ...THREE, autoplay: true, seconds: 4 } ),
	sized( 'moving-sides', {
		...THREE,
		arrowsAt: 'sides',
		autoplay: true,
		seconds: 60,
	} ),
	sized( 'moving-before', { perView: 3, autoplay: true } ),
	sized(
		'open-fits',
		{ ...THREE, openingSlide: 3 },
		slidesOf( '1', '2', '3' )
	),
	// More dots than the row has stops, on a phone enough of them for a line of their own.
	sized(
		'moving-ten-six',
		{ perView: 6, perViewPhone: 6, ...FIT, autoplay: true, seconds: 60 },
		TEN
	),
	sized(
		'moving-ten',
		{ perView: 6, ...FIT, autoplay: true, seconds: 60 },
		TEN
	),
].join( '' );

const made = {
	sizes: null,
	placed: null,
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
	made.placed = await create( 'cx149-carousel-placed', 'publish', PLACED );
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
 * @param {boolean}                            [options.touch]    Whether the screen is touched, with no pointer.
 * @param {string}                             [options.motion]   What the visitor asked of motion.
 * @return {Promise<{context: import('@playwright/test').BrowserContext, page: import('@playwright/test').Page}>} The page, loaded.
 */
async function visit(
	browser,
	{
		url,
		scripts = true,
		arabic = false,
		viewport = DESKTOP,
		baseURL,
		child,
		touch = false,
		motion = 'no-preference',
	}
) {
	const context = await browser.newContext( {
		storageState: VISITOR,
		javaScriptEnabled: scripts,
		viewport,
		reducedMotion: motion,
		...( touch ? { hasTouch: true, isMobile: true } : {} ),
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
 * @return {Object} Its viewport, slides, arrows, dots and Pause button.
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
		pause: controls.locator( '.corex-carousel__pause' ),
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

const placed = ( page, name ) => page.locator( `.cx149-${ name }` );

/**
 * Where a carousel's current slide and its arrows stand, measured from its boxes.
 *
 * @param {import('@playwright/test').Locator} carousel The carousel's root.
 * @return {Promise<Object>} The index of the current slide, how far its start and its middle are from the row's, the
 *         distance of each arrow from the row's edge beside it (below nothing outside the row), and whether each arrow is
 *         what a pointer finds at its middle.
 */
function placeOf( carousel ) {
	return carousel.evaluate( ( root ) => {
		const row = root.querySelector( '.corex-carousel__viewport' );
		const outer = row.getBoundingClientRect();
		const style = window.getComputedStyle( row );
		// Less the room it keeps at its ends for a focus ring.
		const frame = {
			left: outer.left + parseFloat( style.paddingLeft ),
			right: outer.right - parseFloat( style.paddingRight ),
		};
		const isRtl = style.direction === 'rtl';
		const slides = Array.from( row.firstElementChild.children );
		const current = slides.findIndex( ( one ) =>
			one.classList.contains( 'is-current' )
		);
		const box = slides[ current ].getBoundingClientRect();
		const arrows = Array.from(
			root.querySelectorAll( '.corex-carousel__arrow' )
		);

		return {
			current,
			// `+ 0`: a zero, never minus zero.
			start:
				Math.round(
					isRtl ? frame.right - box.right : box.left - frame.left
				) + 0,
			middle:
				Math.round(
					( box.left + box.right - frame.left - frame.right ) / 2
				) + 0,
			insets: arrows
				.map( ( arrow ) => arrow.getBoundingClientRect() )
				.map( ( arrow, index ) =>
					Math.round(
						( index === 0 ) === isRtl
							? frame.right - arrow.right
							: arrow.left - frame.left
					)
				),
			onTop: arrows.map( ( arrow ) => {
				const at = arrow.getBoundingClientRect();
				const found = arrow.ownerDocument.elementFromPoint(
					( at.left + at.right ) / 2,
					( at.top + at.bottom ) / 2
				);

				return arrow.contains( found );
			} ),
		};
	} );
}

for ( const arabic of [ false, true ] ) {
	const language = arabic ? 'right to left' : 'left to right';

	test( `spec 149 FR-023, FR-025: a dot for each place the row can stop, and an arrow at an end that says so, ${ language }`, async ( {
		browser,
		baseURL,
	} ) => {
		const { context, page } = await visit( browser, {
			url: made.placed.link,
			arabic,
			baseURL,
		} );
		const stops = placed( page, 'stops' );
		const { slides, prev, next, dots } = partsOf( stops );
		await stops.scrollIntoViewIfNeeded();
		await expect( dots.locator( 'visible=true' ) ).toHaveCount( 6 );
		await expect( prev ).toHaveAttribute( 'aria-disabled', 'true' );

		// By the keyboard, so the arrow has the focus in every browser.
		await next.focus();
		for ( let at = 1; at <= 5; at++ ) {
			await page.keyboard.press( 'Enter' );
			await expect
				.poll( () => inView( stops ) )
				.toEqual( [ at, at + 1, at + 2 ] );
			expect( await currentDots( dots ) ).toEqual( [ at ] );
		}
		await expect( next ).toHaveAttribute( 'aria-disabled', 'true' );
		await expect( next ).toBeFocused();
		await expect( next ).not.toHaveAttribute( 'disabled' );
		await expect( slides.nth( 5 ) ).toHaveAttribute(
			'aria-current',
			'true'
		);
		await expect( slides.nth( 6 ) ).toHaveClass( /is-in-view/ );
		await expect( slides.nth( 4 ) ).not.toHaveClass( /is-in-view/ );
		await dots.nth( 0 ).click();
		await expect.poll( () => inView( stops ) ).toEqual( [ 0, 1, 2 ] );

		// With Loop on they go round.
		const loop = placed( page, 'loop' );
		await partsOf( loop ).prev.click();
		await expect.poll( () => inView( loop ) ).toEqual( [ 1, 2, 3 ] );
		await partsOf( loop ).next.click();
		await expect.poll( () => inView( loop ) ).toEqual( [ 0, 1, 2 ] );
		await context.close();
	} );

	test( `spec 149 FR-022b: in the middle, the first and the last slide stand there too, ${ language }`, async ( {
		browser,
		baseURL,
	} ) => {
		const { context, page } = await visit( browser, {
			url: made.placed.link,
			arabic,
			baseURL,
		} );
		const center = placed( page, 'center' );
		const { dots } = partsOf( center );
		await expect( dots.locator( 'visible=true' ) ).toHaveCount( 8 );

		for ( const viewport of [ DESKTOP, PHONE ] ) {
			await page.setViewportSize( viewport );
			for ( const at of [ 0, 7, 3 ] ) {
				await dots.nth( at ).click();
				await expect
					.poll( async () => {
						const { current, middle } = await placeOf( center );

						return [ current, Math.abs( middle ) <= 1 ];
					} )
					.toEqual( [ at, true ] );
			}
			expect( await pageOverflow( page ) ).toBe( 0 );
		}
		await context.close();
	} );

	test( `spec 149 FR-022a: the page opens with the row on its slide, and does not scroll itself, ${ language }`, async ( {
		browser,
		baseURL,
	} ) => {
		const { context, page } = await visit( browser, {
			url: made.placed.link,
			arabic,
			baseURL,
		} );
		await expect
			.poll( () => placeOf( placed( page, 'open' ) ) )
			.toMatchObject( { current: 2, start: 0 } );
		await expect
			.poll( () => placeOf( placed( page, 'open-center' ) ) )
			.toMatchObject( { current: 2, middle: 0 } );
		// Past the last slide it is the last, at the end of the row.
		await expect
			.poll( () => inView( placed( page, 'open-last' ) ) )
			.toEqual( [ 5, 6, 7 ] );
		expect( ( await placeOf( placed( page, 'open-last' ) ) ).current ).toBe(
			7
		);
		expect(
			await currentDots( partsOf( placed( page, 'open' ) ).dots )
		).toEqual( [ 2 ] );
		expect( await page.evaluate( () => window.scrollY ) ).toBe( 0 );
		await context.close();
	} );

	// The browser itself placed it 3px past the start, in some loads and only in Arabic.
	test( `spec 149 FR-022a: on a narrow screen the opening slide stands at the start in every load, ${ language }`, async ( {
		browser,
		baseURL,
	} ) => {
		for ( const width of [ 390, 768, 390, 768 ] ) {
			const { context, page } = await visit( browser, {
				url: made.placed.link,
				viewport: { width, height: 900 },
				arabic,
				baseURL,
			} );
			await settled( page );
			expect(
				await placeOf( placed( page, 'open' ) ),
				`at ${ width }px`
			).toMatchObject( { current: 2, start: 0 } );
			await context.close();
		}
	} );

	for ( const width of [ 1280, 768, 375, 320 ] ) {
		test( `spec 149 FR-023a: the arrows at the sides stand as far from their edges, over the slides too, at ${ width }px ${ language }`, async ( {
			browser,
			baseURL,
		} ) => {
			const { context, page } = await visit( browser, {
				url: made.placed.link,
				viewport: { width, height: 900 },
				arabic,
				baseURL,
			} );
			// As a client theme's own style does: minus the arrow, and 16px more.
			await page.addStyleTag( {
				content:
					'.cx149-over { --corex-carousel-arrow-inset: -60px } .cx149-over .corex-carousel__slide > * { position: relative; z-index: 9 }',
			} );
			for ( const [ name, inset ] of [
				[ 'sides', -60 ],
				[ 'over', 16 ],
			] ) {
				await placed( page, name ).scrollIntoViewIfNeeded();
				expect(
					await placeOf( placed( page, name ) ),
					name
				).toMatchObject( {
					insets: [ inset, inset ],
					onTop: [ true, true ],
				} );
			}
			expect( await pageOverflow( page ) ).toBe( 0 );
			await context.close();
		} );
	}
}

test( 'spec 149 FR-023, FR-029: arrows and dots are shown or not, and each is big enough to press', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, { url: made.placed.link } );

	await expect( partsOf( placed( page, 'no-arrows' ) ).next ).toHaveCount(
		0
	);
	await expect(
		partsOf( placed( page, 'no-arrows' ) ).dots.first()
	).toBeVisible();
	await expect( partsOf( placed( page, 'no-dots' ) ).dots ).toHaveCount( 0 );
	await expect( partsOf( placed( page, 'no-dots' ) ).next ).toBeVisible();
	for ( const name of [ 'stops', 'before' ] ) {
		const { next, dots } = partsOf( placed( page, name ) );
		const arrow = await next.boundingBox();
		const dot = await dots.first().boundingBox();
		const beside = await dots.nth( 1 ).boundingBox();
		expect( Math.min( arrow.width, arrow.height ) ).toBeGreaterThanOrEqual(
			44
		);
		expect( Math.min( dot.width, dot.height ) ).toBeGreaterThanOrEqual(
			24
		);
		expect( beside.x ).toBeGreaterThanOrEqual( dot.x + dot.width - 0.1 );
	}
	await context.close();
} );

test( 'spec 149 FR-023, FR-029: a touch screen has the dots and no arrows, and one saved before keeps its arrows', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, {
		url: made.placed.link,
		viewport: PHONE,
		touch: true,
	} );

	for ( const name of [ 'stops', 'sides' ] ) {
		const { next, dots } = partsOf( placed( page, name ) );
		await expect( next ).toBeHidden();
		await expect( dots.first() ).toBeVisible();
	}
	await expect( partsOf( placed( page, 'before' ) ).next ).toBeVisible();
	await context.close();
} );

test( 'spec 149 FR-027, FR-029: with scripts off no carousel shows a control', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, {
		url: made.placed.link,
		scripts: false,
	} );
	const controls = page.locator( '.corex-carousel__controls' );

	expect( await controls.count() ).toBeGreaterThan( 5 );
	await expect( controls.locator( 'visible=true' ) ).toHaveCount( 0 );
	await expect(
		page.locator( '.corex-carousel__arrow >> visible=true' )
	).toHaveCount( 0 );
	await context.close();
} );

/**
 * What each token of the controls draws, measured on a carousel with its arrows under the row and one with them at the
 * sides.
 *
 * @param {import('@playwright/test').Page} page The page.
 * @return {Promise<Object>} A value by the token's name.
 */
async function drawnTokens( page ) {
	const root = placed( page, 'stops' );
	const { prev, next, dots, viewport: row } = partsOf( root );
	const controls = root.locator( ':scope > .corex-carousel__controls' );
	const css = ( locator, property, pseudo ) =>
		locator.evaluate(
			( one, [ name, part ] ) =>
				window.getComputedStyle( one, part ).getPropertyValue( name ),
			[ property, pseudo ]
		);
	const [ arrow, current, usual, later, line ] = await Promise.all( [
		next.boundingBox(),
		dots.nth( 0 ).boundingBox(),
		dots.nth( 1 ).boundingBox(),
		dots.nth( 2 ).boundingBox(),
		row.boundingBox(),
	] );
	const moving = partsOf( placed( page, 'moving' ) );
	const pause = await moving.pause.boundingBox();
	const after = await moving.prev.boundingBox();
	const fade = partsOf( placed( page, 'fade' ) ).viewport;
	const property = ( name ) =>
		root.evaluate(
			( one, asked ) =>
				window.getComputedStyle( one ).getPropertyValue( asked ).trim(),
			`--corex-carousel-${ name }`
		);
	await next.hover();
	const hover = await css( next, 'background-color' );
	await page.mouse.down();
	const active = await css( next, 'background-color' );
	await page.mouse.move( 0, 0 );
	await page.mouse.up();
	// Its colours take the theme's time to change.
	const changed = () =>
		moving.pause.evaluate( ( button ) =>
			Promise.allSettled(
				button.getAnimations().map( ( { finished } ) => finished )
			)
		);
	await moving.pause.hover();
	await page.mouse.down();
	await changed();
	const pressed = {
		pauseBackgroundActive: await css( moving.pause, 'background-color' ),
		pauseBorderColorActive: await css( moving.pause, 'border-top-color' ),
	};
	await page.mouse.move( 0, 0 );
	await page.mouse.up();
	await changed();
	const gapOf = async ( one, other ) => {
		const [ first, second ] = [
			await one.boundingBox(),
			await other.boundingBox(),
		];

		return Math.round( second.x - first.x - first.width );
	};
	const arrowGap = await gapOf( prev, next );

	return {
		arrowSize: arrow.width,
		arrowIconSize: ( await next.locator( 'svg' ).boundingBox() ).width,
		arrowColor: await css( next, 'color' ),
		arrowBackground: await css( next, 'background-color' ),
		arrowBackgroundHover: hover,
		arrowBackgroundActive: active,
		arrowBorder: await css( next, 'border-top-style' ),
		arrowRadius: await css( next, 'border-top-left-radius' ),
		arrowInset: ( await placeOf( placed( page, 'sides' ) ) ).insets[ 0 ],
		arrowGap,
		// The first slide is the current one, so there is none before it.
		arrowColorDisabled: await css( prev, 'color' ),
		arrowBackgroundDisabled: await css( prev, 'background-color' ),
		arrowBorderColorDisabled: await css( prev, 'border-top-color' ),
		dotSize: await css( dots.nth( 1 ), 'width', '::before' ),
		dotSizeCurrent: await css( dots.nth( 0 ), 'width', '::before' ),
		dotTarget: usual.width,
		dotGap: Math.round( later.x - usual.x - usual.width ),
		dotColor: await css( dots.nth( 1 ), 'background-color', '::before' ),
		dotColorCurrent: await css(
			dots.nth( 0 ),
			'background-color',
			'::before'
		),
		dotRadius: await css(
			dots.nth( 1 ),
			'border-top-left-radius',
			'::before'
		),
		controlsGap: await css( controls, 'column-gap' ),
		// The row keeps 4px of room for a focus ring in its own box, which takes none of the page's.
		controlsOffset: Math.round(
			Math.min( arrow.y, current.y ) - line.y - line.height + 4
		),
		pauseSize: pause.height,
		pauseColor: await css( moving.pause, 'color' ),
		pauseBackground: await css( moving.pause, 'background-color' ),
		...pressed,
		pauseRadius: await css( moving.pause, 'border-top-left-radius' ),
		pauseInsetBlock: await css( moving.pause, 'margin-top' ),
		// Over the space between two arrows; a touch screen has none.
		pauseInsetInline:
			Math.round( after.x - pause.x - pause.width ) - arrowGap,
		fadeSize: parseFloat( await css( fade, 'scroll-padding-bottom' ) ),
		// What the script moves by; how it reads them is `view.test.js`'s.
		slideDuration: await property( 'slide-duration' ),
		slideEasing: await property( 'slide-easing' ),
	};
}

for ( const viewport of [ DESKTOP, PHONE ] ) {
	test( `spec 149 FR-080, FR-081, FR-085: a client theme changes every value of the controls, at ${ viewport.width }px`, async ( {
		browser,
		baseURL,
	} ) => {
		const drawn = [];
		for ( const child of [ undefined, CHILD ] ) {
			const { context, page } = await visit( browser, {
				url: made.placed.link,
				viewport,
				child,
				baseURL,
			} );
			drawn.push( await drawnTokens( page ) );
			await context.close();
		}

		expect( drawn[ 0 ] ).toMatchObject( {
			arrowSize: 44,
			arrowIconSize: 20,
			arrowBorder: 'solid',
			arrowInset: -60,
			arrowGap: 8,
			arrowBackgroundDisabled: 'rgba(0, 0, 0, 0)',
			dotSize: '8px',
			dotSizeCurrent: '20px',
			dotTarget: 24,
			dotGap: 0,
			controlsGap: '16px',
			controlsOffset: 24,
			pauseSize: 48,
			pauseRadius: '10px',
			pauseInsetBlock: '0px',
			pauseInsetInline: 8,
			// min(6rem, 10vw)
			fadeSize: viewport === PHONE ? 37.5 : 96,
			slideDuration: '320ms',
		} );
		expect( drawn[ 1 ] ).toEqual( {
			arrowSize: 56,
			arrowIconSize: 32,
			arrowColor: 'rgb(1, 2, 3)',
			arrowBackground: 'rgb(210, 220, 230)',
			arrowBackgroundHover: 'rgb(211, 221, 231)',
			arrowBackgroundActive: 'rgb(212, 222, 232)',
			arrowBorder: 'dashed',
			arrowRadius: '5px',
			// 72px over the slides, less its own 56.
			arrowInset: 16,
			arrowGap: 13,
			arrowColorDisabled: 'rgb(16, 17, 18)',
			arrowBackgroundDisabled: 'rgb(214, 224, 234)',
			arrowBorderColorDisabled: 'rgb(19, 20, 21)',
			dotSize: '14px',
			dotSizeCurrent: '34px',
			dotTarget: 40,
			dotGap: 7,
			dotColor: 'rgb(7, 8, 9)',
			dotColorCurrent: 'rgb(10, 11, 12)',
			dotRadius: '2px',
			controlsGap: '21px',
			controlsOffset: 33,
			pauseSize: 64,
			pauseColor: 'rgb(13, 14, 15)',
			pauseBackground: 'rgb(213, 223, 233)',
			pauseBackgroundActive: 'rgb(215, 225, 235)',
			pauseBorderColorActive: 'rgb(22, 23, 24)',
			pauseRadius: '3px',
			pauseInsetBlock: '9px',
			pauseInsetInline: 19,
			fadeSize: 60,
			slideDuration: '900ms',
			slideEasing: 'linear',
		} );
		Object.keys( drawn[ 1 ] ).forEach( ( name ) => {
			expect( drawn[ 0 ][ name ], name ).not.toBe( drawn[ 1 ][ name ] );
		} );
	} );
}

test( 'spec 149, 149-D1: on the quiet band a dot is ink-soft, and on the dark band the arrows take its colours', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, { url: made.placed.link } );
	const colours = ( name ) =>
		placed( page, name ).evaluate( ( root ) => {
			const probe = root.ownerDocument.createElement( 'i' );
			root.append( probe );
			const palette = ( slug ) => {
				probe.style.color = `var(--wp--preset--color--${ slug })`;

				return window.getComputedStyle( probe ).color;
			};
			const arrow = window.getComputedStyle(
				root.querySelector( '.corex-carousel__arrow--next' )
			);
			const dot = window.getComputedStyle(
				root.querySelectorAll( '.corex-carousel__dot' )[ 1 ],
				'::before'
			);
			const read = {
				icon: [ arrow.color, palette( 'ink' ) ],
				ground: [ arrow.backgroundColor, palette( 'surface-raised' ) ],
				dot: dot.backgroundColor,
				soft: palette( 'ink-soft' ),
				border: palette( 'border' ),
			};
			probe.remove();

			return read;
		} );

	const quiet = await colours( 'on-quiet' );
	expect( quiet.dot ).toBe( quiet.soft );
	const dark = await colours( 'on-dark' );
	expect( dark.dot ).toBe( dark.border );
	expect( dark.icon[ 0 ] ).toBe( dark.icon[ 1 ] );
	expect( dark.ground[ 0 ] ).toBe( dark.ground[ 1 ] );
	expect( dark.icon[ 0 ] ).not.toBe( quiet.icon[ 0 ] );
	await context.close();
} );

/**
 * What an element computes to, and the palette it stands in.
 *
 * @param {import('@playwright/test').Locator} element The element.
 * @param {string}                             [part]  A pseudo-element of it.
 * @return {Promise<Object>} Its colours, each in the browser's words, and what `border`, `surface-strong` and `ink` are there.
 */
const coloursOf = ( element, part ) =>
	element.evaluate( ( one, pseudo ) => {
		const probe = one.ownerDocument.createElement( 'i' );
		one.parentElement.append( probe );
		const palette = ( slug ) => {
			probe.style.color = `var(--wp--preset--color--${ slug })`;

			return window.getComputedStyle( probe ).color;
		};
		const style = window.getComputedStyle( one, pseudo );
		const read = {
			color: style.color,
			ground: style.backgroundColor,
			edge: style.borderTopColor,
			opacity: style.opacity,
			cursor: style.cursor,
			border: palette( 'border' ),
			strong: palette( 'surface-strong' ),
			ink: palette( 'ink' ),
		};
		probe.remove();

		return read;
	}, part );

test( 'spec 149 FR-025, 149-D1: an arrow at an end dims its icon and its edge on any ground, and its ring is whole', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, { url: made.placed.link } );

	for ( const name of [ 'stops', 'on-dark' ] ) {
		const { prev } = partsOf( placed( page, name ) );
		await prev.focus();
		await prev.hover();
		const { color, ground, edge, opacity, cursor, border, strong } =
			await coloursOf( prev );
		expect( { color, ground, edge, opacity, cursor }, name ).toEqual( {
			color: border,
			ground: 'rgba(0, 0, 0, 0)',
			edge: strong,
			opacity: '1',
			cursor: 'not-allowed',
		} );
	}
	await context.close();
} );

test( 'spec 149 FR-023, 149-D1: under the pointer an arrow has an ink edge and a dot an ink mark, and one saved before stays as it was', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, { url: made.placed.link } );
	const { prev, next, dots } = partsOf( placed( page, 'stops' ) );

	await next.hover();
	const arrow = await coloursOf( next );
	expect( arrow.edge ).toBe( arrow.ink );
	await dots.nth( 2 ).hover();
	const dot = await coloursOf( dots.nth( 2 ), '::before' );
	expect( dot.ground ).toBe( dot.ink );
	// The two arrows are a pair, and each dot's ring stays in its own place.
	const [ first, second ] = [
		await prev.boundingBox(),
		await next.boundingBox(),
	];
	expect( Math.round( second.x - first.x - first.width ) ).toBe( 8 );
	await dots.nth( 1 ).focus();
	await page.keyboard.press( 'Tab' );
	expect(
		await dots.nth( 2 ).evaluate( ( one ) => {
			const { outlineOffset, outlineStyle, borderTopLeftRadius } =
				window.getComputedStyle( one );

			return [ outlineOffset, outlineStyle, borderTopLeftRadius ];
		} )
	).toEqual( [ '0px', 'solid', '6px' ] );

	const before = partsOf( placed( page, 'before' ) );
	await before.next.hover();
	const old = await coloursOf( before.next );
	expect( old.edge ).toBe( old.border );
	await context.close();
} );

test( 'spec 149 149-D1: a scrollbar shows only where nothing else says there is more, and scripts change no height', async ( {
	browser,
} ) => {
	const heights = [];
	for ( const scripts of [ true, false ] ) {
		const { context, page } = await visit( browser, {
			url: made.placed.link,
			scripts,
		} );
		const barOf = ( name ) =>
			partsOf( placed( page, name ) ).viewport.evaluate(
				( row ) => window.getComputedStyle( row ).scrollbarWidth
			);
		expect( await barOf( 'stops' ) ).toBe( scripts ? 'none' : 'thin' );
		expect( await barOf( 'fade' ) ).toBe( scripts ? 'none' : 'thin' );
		expect( await barOf( 'no-controls' ) ).toBe( 'thin' );
		expect( await barOf( 'before' ) ).toBe( 'thin' );
		heights.push(
			(
				await partsOf( placed( page, 'stops' ) )
					.slides.first()
					.boundingBox()
			).height
		);
		await context.close();
	}
	expect( heights[ 0 ] ).toBe( heights[ 1 ] );
} );

for ( const arabic of [ false, true ] ) {
	const language = arabic ? 'right to left' : 'left to right';
	const start = arabic ? 'right' : 'left';
	const end = arabic ? 'left' : 'right';

	test( `spec 149 149-D1: with the arrows at the sides the dots are in the middle and Pause at the end of their line, ${ language }`, async ( {
		browser,
		baseURL,
	} ) => {
		const { context, page } = await visit( browser, {
			url: made.placed.link,
			arabic,
			baseURL,
		} );
		const { viewport, dots, pause } = partsOf(
			placed( page, 'moving-sides' )
		);
		const row = await viewport.boundingBox();
		const line = await dots.first().locator( '..' ).boundingBox();
		const button = await pause.boundingBox();
		const shown = dots.locator( 'visible=true' );
		const boxes = [
			await shown.first().boundingBox(),
			await shown.last().boundingBox(),
		].sort( ( one, other ) => one.x - other.x );

		expect(
			Math.abs(
				( boxes[ 0 ].x + boxes[ 1 ].x + boxes[ 1 ].width ) / 2 -
					( row.x + row.width / 2 )
			)
		).toBeLessThanOrEqual( 1 );
		expect(
			Math.abs( button.y + button.height / 2 - line.y - line.height / 2 )
		).toBeLessThanOrEqual( 1 );
		// Less the 4px the row keeps for a focus ring.
		expect(
			Math.abs(
				arabic
					? button.x - row.x - 4
					: row.x + row.width - 4 - button.x - button.width
			)
		).toBeLessThanOrEqual( 1 );
		await context.close();
	} );

	test( `spec 149 FR-024, FR-028: it advances, held by the pointer on its slides, and Pause stops it until Play, ${ language }`, async ( {
		browser,
		baseURL,
	} ) => {
		const { context, page } = await visit( browser, {
			url: made.placed.link,
			arabic,
			baseURL,
		} );
		const moving = placed( page, 'moving' );
		const { slides, pause, prev, dots } = partsOf( moving );
		const names = arabic
			? { pause: 'إيقاف الشرائح مؤقتًا', play: 'تشغيل الشرائح' }
			: { pause: 'Pause the slides', play: 'Play the slides' };
		const at = async () => ( await currentDots( dots ) )[ 0 ];
		await pause.scrollIntoViewIfNeeded();
		await expect( pause ).toHaveAccessibleName( names.pause );
		await expect.poll( at, { timeout: 6000 } ).toBe( 1 );
		await expect.poll( () => inView( moving ) ).toEqual( [ 1, 2, 3 ] );

		await slides.nth( 2 ).hover();
		await page.waitForTimeout( 5000 );
		expect( await at() ).toBe( 1 );

		// What the eye meets, the keyboard meets: slides, dots, Pause, previous, next.
		await dots.locator( 'visible=true' ).last().focus();
		await page.keyboard.press( 'Tab' );
		await expect( pause ).toBeFocused();
		await page.keyboard.press( 'Enter' );
		await expect( pause ).toBeFocused();
		await expect( pause ).toHaveAccessibleName( names.play );
		await page.mouse.move( 0, 0 );
		await page.waitForTimeout( 5000 );
		expect( await at() ).toBe( 1 );

		await page.keyboard.press( 'Enter' );
		await expect.poll( at, { timeout: 6000 } ).toBe( 2 );
		await page.keyboard.press( 'Tab' );
		await expect( prev ).toBeFocused();
		await page.keyboard.press( 'Enter' );
		await expect( pause ).toHaveAccessibleName( names.play );
		expect( await at() ).toBe( 1 );
		await context.close();
	} );

	test( `spec 149 FR-026: a fade only on a side where slides are hidden, by the page's direction, ${ language }`, async ( {
		browser,
		baseURL,
	} ) => {
		const { context, page } = await visit( browser, {
			url: made.placed.link,
			arabic,
			baseURL,
		} );
		const fade = placed( page, 'fade' );
		const { viewport, slides, dots, next } = partsOf( fade );
		/** The two lengths the mask fades over, from the left. */
		const mask = () =>
			viewport.evaluate( ( row ) => {
				const drawn = window.getComputedStyle( row ).maskImage;

				return {
					way: /to (left|right)|^linear-gradient\(rgb/
						.exec( drawn )
						?.at( 1 ),
					// Its end is written as `calc(100% - 96px)`, and as `100%` with no fade there.
					stops: [
						...drawn.matchAll(
							/([\d.]+)px(?=[,)])|(?<=\) )100%(?=,)/g
						),
					].map( ( [ , px = '0' ] ) => parseFloat( px ) ),
				};
			} );
		await expect.poll( mask ).toEqual( { way: end, stops: [ 0, 96 ] } );

		await next.click();
		await expect.poll( mask ).toEqual( { way: end, stops: [ 96, 96 ] } );
		// The current slide stands clear of the fade.
		await expect
			.poll( async () => ( await placeOf( fade ) ).start )
			.toBe( 96 );
		await dots.locator( 'visible=true' ).last().click();
		await expect.poll( mask ).toEqual( { way: end, stops: [ 96, 0 ] } );

		// What takes the focus comes out from under one.
		await dots.first().click();
		await expect.poll( mask ).toEqual( { way: end, stops: [ 0, 96 ] } );
		for ( let index = 1; index < 8; index++ ) {
			const link = slides.nth( index ).getByRole( 'link' );
			await link.focus();
			await expect
				.poll(
					async () => {
						const row = await viewport.boundingBox();
						const box = await link.boundingBox();
						const [ before, after ] = ( await mask() ).stops;
						const [ left, right ] =
							start === 'left'
								? [ before, after ]
								: [ after, before ];

						return (
							box.x >= row.x + left - 1 &&
							box.x + box.width <= row.x + row.width - right + 1
						);
					},
					`the link of slide ${ index + 1 }`
				)
				.toBe( true );
		}

		// A click on what a fade covers does not miss it.
		await dots.first().click();
		await expect.poll( mask ).toEqual( { way: end, stops: [ 0, 96 ] } );
		await fade.evaluate( ( root ) =>
			root.addEventListener( 'click', ( event ) => {
				event.preventDefault();
				root.dataset.clicked = event.target.closest( 'a' )
					? 'link'
					: 'nothing';
			} )
		);
		const covered = await slides.nth( 2 ).getByRole( 'link' ).boundingBox();
		await page.mouse.move(
			covered.x + ( arabic ? 8 : covered.width - 8 ),
			covered.y + covered.height / 2
		);
		await page.mouse.down();
		await page.waitForTimeout( 200 );
		await page.mouse.up();
		await expect( fade ).toHaveAttribute( 'data-clicked', 'link' );

		// A phone fades at the end only.
		await page.setViewportSize( PHONE );
		await dots.nth( 2 ).click();
		await expect.poll( mask ).toEqual( { way: end, stops: [ 0, 37.5 ] } );
		await expect
			.poll( async () => ( await placeOf( fade ) ).start )
			.toBe( 0 );
		await context.close();
	} );
}

test( 'spec 149 FR-023a: what takes the focus comes out from under an arrow laid over the slides', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, { url: made.placed.link } );
	await page.addStyleTag( {
		content: '.cx149-fade-over { --corex-carousel-arrow-inset: -60px }',
	} );
	const { slides, prev, next } = partsOf( placed( page, 'fade-over' ) );
	for ( let index = 1; index < 7; index++ ) {
		const link = slides.nth( index ).getByRole( 'link' );
		await link.focus();
		await expect
			.poll(
				async () => {
					const box = await link.boundingBox();
					const [ first, last ] = [
						await prev.boundingBox(),
						await next.boundingBox(),
					];

					return (
						box.x >= first.x + first.width - 1 &&
						box.x + box.width <= last.x + 1
					);
				},
				`the link of slide ${ index + 1 }`
			)
			.toBe( true );
	}
	await context.close();
} );

test( 'spec 149 FR-024: under reduced motion nothing advances, there is no Pause, and an arrow jumps', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, {
		url: made.placed.link,
		motion: 'reduce',
	} );
	const moving = placed( page, 'moving' );
	const { pause, next, viewport } = partsOf( moving );
	await expect( pause ).toBeHidden();
	await expect(
		partsOf( placed( page, 'moving-before' ) ).pause
	).toBeHidden();
	await page.waitForTimeout( 5000 );
	expect( await inView( moving ) ).toEqual( [ 0, 1, 2 ] );
	const [ before, after ] = await next.evaluate(
		( arrow, row ) => {
			const from = row.scrollLeft;
			arrow.click();

			return [ from, row.scrollLeft ];
		},
		await viewport.elementHandle()
	);
	expect( after ).toBeGreaterThan( before + 100 );
	await context.close();
} );

test( 'spec 149 FR-029: one saved before that advances has a Pause button under its other controls, and Pause stays until Play', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, { url: made.placed.link } );
	const before = placed( page, 'moving-before' );
	const { pause, prev, next, viewport, dots } = partsOf( before );
	await pause.scrollIntoViewIfNeeded();
	const [ button, first, last, row ] = [
		await pause.boundingBox(),
		await prev.boundingBox(),
		await next.boundingBox(),
		await viewport.boundingBox(),
	];
	expect( button.height ).toBe( 48 );
	expect( button.y ).toBeGreaterThanOrEqual( last.y + last.height );
	// The others stand in the middle as they did, and it under them.
	for ( const middle of [
		( first.x + last.x + last.width ) / 2,
		button.x + button.width / 2,
	] ) {
		expect(
			Math.abs( middle - row.x - row.width / 2 )
		).toBeLessThanOrEqual( 1 );
	}
	await pause.click();
	await page.mouse.move( 0, 0 );
	await page.waitForTimeout( 6000 );
	expect( await currentDots( dots ) ).toEqual( [ 0 ] );
	await context.close();
} );

/**
 * Waits until the page has its fonts and is drawn with them.
 *
 * @param {import('@playwright/test').Page} page The page.
 * @return {Promise<void>} Resolved two frames later.
 */
const settled = ( page ) =>
	page.evaluate( async () => {
		document.body.getBoundingClientRect();
		// Each by itself: for WebKit the fonts are not ready while a script is still to come.
		await Promise.allSettled(
			Array.from( document.fonts )
				.filter( ( { status } ) => status === 'loading' )
				.map( ( { loaded } ) => loaded )
		);
		await new Promise( window.requestAnimationFrame );
		await new Promise( window.requestAnimationFrame );
	} );

/**
 * An element's box in whole pixels.
 *
 * @param {import('@playwright/test').Locator} element What is measured.
 * @return {Promise<Array<number>>} Its left and top, its width and height.
 */
const boxOf = async ( element ) => {
	const { x, y, width, height } = await element.boundingBox();

	return [ x, y, width, height ].map( Math.round );
};

/**
 * As a person who asked for larger text has it.
 *
 * @param {import('@playwright/test').Page} page The page.
 * @param {string}                          size The text's size, of its own.
 * @return {Promise<Object>} Resolved once it is so.
 */
const enlargeText = ( page, size ) =>
	page.addStyleTag( { content: `html { font-size: ${ size } !important }` } );

test( 'spec 149 FR-022a: a carousel that stood still opens on its slide once there is something to move', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, { url: made.placed.link } );
	const root = placed( page, 'open-fits' );
	expect( await inView( root ) ).toEqual( [ 0, 1, 2 ] );
	await page.setViewportSize( PHONE );
	await expect.poll( () => inView( root ) ).toEqual( [ 2 ] );
	await expect
		.poll( () => currentDots( partsOf( root ).dots ) )
		.toEqual( [ 2 ] );
	await context.close();
} );

for ( const arabic of [ false, true ] ) {
	const language = arabic ? 'right to left' : 'left to right';

	for ( const viewport of [ DESKTOP, PHONE ] ) {
		test( `spec 149, edge case: a carousel in a column at the window's edge does not scroll the page, at ${ viewport.width }px ${ language }`, async ( {
			browser,
			baseURL,
		} ) => {
			const { context, page } = await visit( browser, {
				url: made.placed.link,
				viewport,
				arabic,
				baseURL,
			} );
			for ( const name of [ 'stops', 'fade', 'moving', 'sides' ] ) {
				const left = await placed( page, name ).evaluate( ( root ) => {
					const { documentElement } = root.ownerDocument;
					const isRtl =
						window.getComputedStyle( root ).direction === 'rtl';
					root.style.position = 'relative';
					root.style.inlineSize = '50%';
					root.style.boxSizing = 'border-box';
					const beside = () => {
						const box = root.getBoundingClientRect();

						return isRtl
							? box.left
							: documentElement.clientWidth - box.right;
					};
					root.style.insetInlineStart = `${ beside() }px`;

					return beside();
				} );
				expect( Math.abs( left ), name ).toBeLessThan( 1 );
				expect( await pageOverflow( page ), name ).toBe( 0 );
			}
			await context.close();
		} );
	}

	for ( const name of [ 'moving', 'moving-sides' ] ) {
		test( `spec 149 FR-024: Pause keeps its place and its size as it becomes Play, ${ name } on a phone, ${ language }`, async ( {
			browser,
			baseURL,
		} ) => {
			const { context, page } = await visit( browser, {
				url: made.placed.link,
				viewport: { width: 360, height: 800 },
				arabic,
				touch: true,
				baseURL,
			} );
			const root = placed( page, name );
			const { pause, dots } = partsOf( root );
			for ( const size of [ '100%', '200%' ] ) {
				await enlargeText( page, size );
				await settled( page );
				const boxes = async () => [
					await boxOf( pause ),
					await boxOf( dots.first() ),
					( await boxOf( root ) )[ 3 ],
				];
				const label = await pause.getAttribute( 'aria-label' );
				await pause.scrollIntoViewIfNeeded();
				/** From the mark to the word, 8px at the usual size. */
				const gap = () =>
					pause.evaluate( ( button ) => {
						const mark = button
							.querySelector( 'svg' )
							.getBoundingClientRect();
						const word = document.createRange();
						word.selectNodeContents( button.lastChild );
						const { left, right } = word.getBoundingClientRect();

						return Math.max( left - mark.right, mark.left - right );
					} );
				const gapBefore = await gap();
				const before = await boxes();
				await pause.tap();
				await expect( pause ).not.toHaveAttribute(
					'aria-label',
					label
				);
				expect( await boxes(), size ).toEqual( before );
				expect( await gap(), size ).toBeCloseTo( gapBefore, 0 );
				await pause.tap();
				await expect( pause ).toHaveAttribute( 'aria-label', label );
				expect( await boxes(), size ).toEqual( before );
			}
			await context.close();
		} );
	}
}

for ( const [ size, arabic ] of [
	[ '150%', false ],
	[ '200%', false ],
	[ '200%', true ],
] ) {
	test( `spec 149 FR-023, FR-024: every control stays in the window at 320px with text at ${ size }, ${
		arabic ? 'in Arabic' : 'in English'
	}`, async ( { browser, baseURL } ) => {
		const { context, page } = await visit( browser, {
			url: made.placed.link,
			viewport: { width: 320, height: 800 },
			arabic,
			baseURL,
		} );
		await enlargeText( page, size );
		for ( const name of [ 'moving', 'moving-sides' ] ) {
			const { pause, prev, next } = partsOf( placed( page, name ) );
			for ( const control of [ pause, prev, next ] ) {
				const [ left, , width ] = await boxOf( control );
				expect( left, name ).toBeGreaterThanOrEqual( 0 );
				expect( left + width, name ).toBeLessThanOrEqual( 320 );
			}
		}
		await context.close();
	} );
}

for ( const width of [ 375, 320 ] ) {
	test( `spec 149 FR-023a: with large text the arrows at the sides go under the row, which keeps its width, at ${ width }px`, async ( {
		browser,
	} ) => {
		const { context, page } = await visit( browser, {
			url: made.placed.link,
			viewport: { width, height: 800 },
		} );
		const shownAt = async ( name ) => {
			const { viewport, prev, next } = partsOf( placed( page, name ) );
			const [ row, ...arrows ] = [
				await viewport.boundingBox(),
				await prev.boundingBox(),
				await next.boundingBox(),
			];

			return {
				row: row.width,
				isUnder: arrows.map( ( { y } ) => y >= row.y + row.height - 4 ),
			};
		};
		for ( const name of [ 'sides', 'moving-sides' ] ) {
			expect( ( await shownAt( name ) ).isUnder, name ).toEqual( [
				false,
				false,
			] );
		}
		await enlargeText( page, '200%' );
		const usual = ( await shownAt( 'stops' ) ).row;
		for ( const name of [ 'sides', 'moving-sides' ] ) {
			const { row, isUnder } = await shownAt( name );
			expect( isUnder, name ).toEqual( [ true, true ] );
			expect( Math.abs( row - usual ), name ).toBeLessThanOrEqual( 1 );
		}
		await context.close();
	} );
}

/**
 * What a carousel can stand in that takes its width from what it holds, from the outside in, as WordPress and a site's own
 * sheet style each.
 */
const ROW = 'display: flex; flex-wrap: wrap; align-items: center; gap: 1rem';
const STACK =
	'display: flex; flex-direction: column; align-items: flex-start; gap: 1rem';
const SHRINKING = {
	'a Row': [ ROW ],
	'a Row that does not wrap': [ `${ ROW }; flex-wrap: nowrap` ],
	'a Stack': [ STACK ],
	'a Group in a Row': [ ROW, '' ],
	'a Stack in a Row': [ ROW, STACK ],
	'a Group in a Stack': [ STACK, '' ],
	'a Cover with a place for its content': [
		'display: flex; align-items: center; padding: 1em; box-sizing: border-box',
		'inline-size: auto; margin: 0',
	],
	'a float': [ 'display: flow-root', 'float: inline-start' ],
	'an inline block': [ 'display: inline-block' ],
	"a grid's auto track": [
		'display: grid; grid-template-columns: auto; justify-content: start',
	],
	'a box that fits its content': [ 'inline-size: fit-content' ],
	'a table cell': [ 'display: table', 'display: table-cell' ],
};

for ( const [ width, size ] of [
	[ 1280, '100%' ],
	[ 320, '100%' ],
	[ 320, '200%' ],
] ) {
	test( `spec 149 FR-023a: with its arrows at the sides a carousel is as wide as with them under the row, in whatever fits its content, at ${ width }px with text at ${ size }`, async ( {
		browser,
	} ) => {
		const { context, page } = await visit( browser, {
			url: made.placed.link,
			viewport: { width, height: 900 },
		} );
		await enlargeText( page, size );
		// The carousel's width and its row's in such a parent, and how far the page then scrolls sideways.
		const drawnIn = async ( name, styles ) => {
			await placed( page, name ).evaluate( ( carousel, wrappers ) => {
				const outer = wrappers.reduceRight( ( inside, style ) => {
					const box = carousel.ownerDocument.createElement( 'div' );
					box.style.cssText = style;
					box.append( inside );

					return box;
				}, carousel.cloneNode( true ) );
				outer.dataset.shrinking = '';
				carousel.before( outer );
			}, styles );
			const outer = page.locator( '[data-shrinking]' );
			const inside = outer.locator( `.cx149-${ name }` );
			const drawn = {
				carousel: ( await boxOf( inside ) )[ 2 ],
				row: ( await boxOf( partsOf( inside ).viewport ) )[ 2 ],
				overflow: await pageOverflow( page ),
			};
			await outer.evaluate( ( box ) => box.remove() );

			return drawn;
		};
		const wrong = {};
		for ( const [ parent, styles ] of Object.entries( SHRINKING ) ) {
			const usual = await drawnIn( 'stops', styles );
			for ( const name of [ 'sides', 'moving-sides' ] ) {
				const drawn = await drawnIn( name, styles );
				// WebKit counts the row's ring room twice in a parent wider than
				// the window: 8px that nobody sees, so the window is the measure.
				if (
					drawn.carousel < Math.min( usual.carousel, width ) - 1 ||
					drawn.row < 128 ||
					drawn.overflow > usual.overflow
				) {
					wrong[ `${ name } in ${ parent }` ] = { drawn, usual };
				}
			}
		}
		expect( wrong ).toEqual( {} );
		await context.close();
	} );
}

for ( const [ language, asked ] of [
	[ 'left to right', false ],
	[ 'right to left', true ],
] ) {
	test( `spec 149 FR-024: a row rests on its stop at every page gutter, so a tap finds it there, ${ language }`, async ( {
		browser,
		baseURL,
	} ) => {
		const { context, page } = await visit( browser, {
			url: made.placed.link,
			viewport: PHONE,
			arabic: asked,
			baseURL,
		} );
		const carousel = placed( page, 'stops' );
		const { next, prev } = partsOf( carousel );
		const rests = {};
		for ( const gutter of [ 16, 17, 18, 20, 22, 24, 28 ] ) {
			await carousel.evaluate( ( root, px ) => {
				root.style.inlineSize = `calc(100vw - ${ 2 * px }px)`;
				root.style.maxInlineSize = 'none';
				root.style.marginInline = `calc(50% - 50vw + ${ px }px)`;
			}, gutter );
			await next.click();
			await expect
				.poll( async () => ( await placeOf( carousel ) ).current )
				.toBe( 1 );
			// Longer than the row's movement, after which it snaps.
			await page.waitForTimeout( 500 );
			rests[ gutter ] = ( await placeOf( carousel ) ).start;
			await prev.click();
			await expect
				.poll( async () => ( await placeOf( carousel ) ).current )
				.toBe( 0 );
		}
		expect( Object.values( rests ), JSON.stringify( rests ) ).toEqual(
			Object.values( rests ).map( () => 0 )
		);
		await context.close();
	} );
}

test( 'spec 149 FR-022a: a link to a slide is kept when the row then grows, as a late picture makes it', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, {
		url: made.placed.link,
		viewport: PHONE,
	} );
	const carousel = placed( page, 'stops' );
	const { next } = partsOf( carousel );
	await next.click();
	await expect
		.poll( async () => ( await placeOf( carousel ) ).current )
		.toBe( 1 );
	await page.waitForTimeout( 500 );
	const at = () => placeOf( carousel ).then( ( { current } ) => current );
	await carousel.evaluate( ( root ) => {
		root.querySelectorAll( '.corex-carousel__slide' )[ 3 ].id = 'cx149-to';
		window.location.hash = '#cx149-to';
	} );
	await expect.poll( at ).toBe( 3 );
	await carousel.evaluate( ( root ) => {
		root.querySelector( '.corex-carousel__slide' ).style.blockSize =
			'20rem';
	} );
	await page.waitForTimeout( 300 );
	expect( await at() ).toBe( 3 );
	await context.close();
} );

test( 'spec 149 FR-024: a tap on a slide does not hold the movement', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, {
		url: made.placed.link,
		viewport: PHONE,
		touch: true,
	} );
	const { viewport, dots } = partsOf( placed( page, 'moving' ) );
	await viewport.tap();
	const [ first ] = await currentDots( dots );
	// It advances every 4 seconds.
	await expect
		.poll( async () => ( await currentDots( dots ) )[ 0 ], {
			timeout: 12000,
		} )
		.not.toBe( first );
	await context.close();
} );

test( 'spec 149 FR-024: a touch while the row moves by itself does not stop it, and a swipe does', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, {
		url: made.placed.link,
		viewport: PHONE,
		touch: true,
	} );
	const { viewport, dots, pause } = partsOf( placed( page, 'moving' ) );
	const label = await pause.getAttribute( 'aria-label' );
	await placed( page, 'moving' ).scrollIntoViewIfNeeded();
	// No test is quick enough for a movement of 320ms, so the page touches the row itself, at its first step.
	await viewport.evaluate( ( row ) =>
		row.addEventListener(
			'scroll',
			() => {
				[ 'touchstart', 'touchend' ].forEach( ( name ) =>
					row.dispatchEvent(
						new window.Event( name, { bubbles: true } )
					)
				);
				row.dataset.touched = 'true';
			},
			{ once: true }
		)
	);
	await expect( viewport ).toHaveAttribute( 'data-touched', 'true', {
		timeout: 12000,
	} );
	const [ touchedAt ] = await currentDots( dots );
	await expect
		.poll( async () => ( await currentDots( dots ) )[ 0 ], {
			timeout: 12000,
		} )
		.toBeGreaterThan( touchedAt );
	await expect( pause ).toHaveAttribute( 'aria-label', label );

	await page.waitForTimeout( 600 );
	await viewport.evaluate( ( row ) => {
		row.dispatchEvent( new window.Event( 'touchstart' ) );
		row.scrollBy( { left: -row.clientWidth, behavior: 'instant' } );
	} );
	await expect( pause ).not.toHaveAttribute( 'aria-label', label );
	await context.close();
} );

// What moves as the carousels' script runs: the page is drawn first, with its fonts, and only then does the script come. A
// font that arrives late moves the site's own words, which is none of the carousel's.
for ( const [ viewport, touch ] of [
	[ DESKTOP, false ],
	[ PHONE, false ],
	[ PHONE, true ],
] ) {
	test( `spec 149 SC-003: nothing moves as the script runs, at ${
		viewport.width
	}px${ touch ? ' on a touch screen' : '' }`, async ( { browser } ) => {
		const { context, page } = await visit( browser, {
			url: 'about:blank',
			viewport: { ...viewport, height: 8000 },
			touch,
		} );
		await page.addInitScript( () => {
			window.shifts = [];
			new window.PerformanceObserver( ( list ) =>
				window.shifts.push( ...list.getEntries() )
			).observe( { type: 'layout-shift', buffered: true } );
		} );
		let release;
		const held = new Promise( ( resolve ) => {
			release = resolve;
		} );
		await page.route( /\/carousel\/view\.js/, async ( route ) => {
			await held;
			await route.continue();
		} );
		await page.goto( made.placed.link, { waitUntil: 'commit' } );
		const last = placed( page, 'moving-ten' );
		await expect( last.locator( '.corex-carousel__pause' ) ).toBeVisible();
		// WebKit tells no layout shift, so the box of each carousel and each of its controls is measured too.
		const drawn = () =>
			page.locator( '[class*="cx149-"]' ).evaluateAll( ( roots ) =>
				roots.flatMap( ( root ) =>
					[ root, ...root.querySelectorAll( 'button' ) ]
						.filter( ( part ) => part.getClientRects().length )
						.map( ( part ) => {
							const { x, y, width, height } =
								part.getBoundingClientRect();

							return [
								root.className.match( /cx149-[\w-]+/ )[ 0 ],
								part.ariaLabel,
								...[ x, y, width, height ].map( Math.round ),
							].join( ' ' );
						} )
				)
			);
		await settled( page );
		const before = await drawn();
		await page.evaluate( () => {
			window.from = window.performance.now();
		} );
		release();
		await expect( last.locator( '.is-in-view' ).first() ).toBeVisible();
		await settled( page );
		// One saved before its options has its Pause from the script, in room kept for it.
		expect( await drawn() ).toEqual( expect.arrayContaining( before ) );
		// The mark in a dot is no node: a carousel that opens on a slide past its last stop marks another dot, whose button
		// keeps its place.
		expect(
			await page.evaluate( () =>
				window.shifts
					.filter( ( { startTime } ) => startTime > window.from )
					.flatMap( ( { sources } ) => sources )
					.filter( ( { node } ) => node )
					.map( ( { node } ) => node.className ?? node.data )
			)
		).toEqual( [] );
		await context.close();
	} );
}
