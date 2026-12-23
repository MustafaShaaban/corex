/**
 * Spec 149, slice 6 (User Story 5; FR-050 to FR-055 with FR-052a and FR-053a to FR-053c, FR-080 to FR-085; SC-003, SC-004; design 149-D3):
 * blocks that reveal, as a browser draws them.
 *
 * One published page holds the blocks of the design between tall spaces, in English and in Arabic; a second has the setting on a
 * first screen, "Also when the page opens" with it; a third has none; others have blocks in what cuts them off, the blocks of
 * words beside a picture, blocks in blocks, and that as the page opens; a draft is for the editor. A movement is one of the
 * browser's own animations, so a test reads where it is, and puts it where it wants, by its own clock. When the script
 * holds, moves and shows a block is `reveal.test.js`'s; what each block prints, `tests/Integration/Blocks/RevealTest.php`'s.
 *
 * The spec makes the pages and removes them. ENVIRONMENT-GATED: needs the site at COREX_BASE_URL.
 */
const { test, expect } = require( '@playwright/test' );

const { STORAGE_STATE } = require( './global-setup' );

const VISITOR = { cookies: [], origins: [] };
const DESKTOP = { width: 1280, height: 800 };
const PHONE = { width: 375, height: 812 };
/** 1280 by 1024 at 400%. */
const ZOOMED = { width: 320, height: 256 };
const CHILD = 'corex-e2e-reveal-child';

const HELD = { is: 'held', opacity: 0.9, translate: '0px 24px' };
const SHOWN = { is: 'shown', opacity: 1, translate: 'none' };

const block = ( name, attributes, inner ) => {
	const open = `<!-- wp:${ name } ${ JSON.stringify( attributes ) }`;

	return inner === undefined
		? `${ open } /-->`
		: `${ open } -->${ inner }<!-- /wp:${ name } -->`;
};
const paragraph = ( text ) => block( 'paragraph', {}, `<p>${ text }</p>` );
const group = ( className, corexReveal, inner ) =>
	block(
		'group',
		{ className, corexReveal },
		`<div class="wp-block-group ${ className }">${ inner }</div>`
	);
const space = ( height ) =>
	block(
		'spacer',
		{ height: `${ height }px` },
		`<div style="height:${ height }px" aria-hidden="true" class="wp-block-spacer"></div>`
	);
const SPACE = space( 1500 );
const RISE = { effect: 'rise' };
const WORDS = {
	en: 'A section of the page, with its words.',
	ar: 'قسم من الصفحة، بكلماته.',
};

const contentOf = ( language ) => {
	const words = paragraph( WORDS[ language ] );

	return [
		group( 'rv149-first', RISE, words ),
		SPACE,
		group( 'rv149-rise', RISE, words ),
		group( 'rv149-fade', { effect: 'fade' }, words ),
		group( 'rv149-link', RISE, paragraph( '<a href="/">Link</a>' ) ),
		SPACE,
		// The second draws nothing: a call to action needs a title.
		group(
			'rv149-turns',
			{ effect: 'rise', inner: true },
			words + block( 'corex/cta', {} ) + words.repeat( 7 )
		),
		SPACE,
		group(
			'rv149-outer',
			RISE,
			words + group( 'rv149-inner', RISE, words )
		),
		SPACE,
		// Three phone windows tall.
		group( 'rv149-tall', RISE, words + space( 2436 ) + words ),
		SPACE,
		block(
			'corex/accordion',
			{},
			block(
				'corex/accordion-item',
				{ question: 'An answer' },
				group( 'rv149-answer', RISE, words )
			)
		),
		block(
			'corex/tabs',
			{},
			block( 'corex/tab', { label: 'One', fragment: 'rv-one' }, words ) +
				block(
					'corex/tab',
					{ label: 'Two', fragment: 'rv-two' },
					group( 'rv149-panel', RISE, words )
				)
		),
		block(
			'corex/modal',
			{ triggerLabel: 'Open', className: 'rv149-modal' },
			group( 'rv149-closed', RISE, words )
		),
		block(
			'corex/carousel',
			{ perView: 1 },
			block(
				'corex/slide',
				{},
				group( 'rv149-closed', { effect: 'rise', inner: true }, words )
			)
		),
		SPACE,
		group( 'rv149-last', RISE, words ),
	].join( '' );
};

const cover = ( corexReveal ) =>
	block(
		'cover',
		{
			customOverlayColor: '#14151a',
			isUserOverlayColor: true,
			className: 'rv149-cover',
			corexReveal,
		},
		`<div class="wp-block-cover rv149-cover"><span aria-hidden="true" class="wp-block-cover__background has-background-dim-100 has-background-dim" style="background-color:#14151a"></span><div class="wp-block-cover__inner-container">${ paragraph(
			WORDS.en
		) }</div></div>`
	);
/** @param {boolean} isOn Whether each block has the setting. */
const openingOf = ( isOn ) => {
	const setting = isOn ? { effect: 'rise', open: true } : undefined;

	return [
		group(
			'rv149-open',
			setting,
			block(
				'heading',
				{ level: 1 },
				`<h1 class="wp-block-heading">${ WORDS.en }</h1>`
			)
		),
		group(
			'rv149-open-turns',
			isOn ? { ...setting, inner: true } : undefined,
			paragraph( 'One' ) + paragraph( 'Two' ) + paragraph( 'Three' )
		),
		cover( setting ),
		SPACE,
		group( 'rv149-below', setting, paragraph( WORDS.en ) ),
		SPACE,
	].join( '' );
};

// Each short block is the last in what is around it.
const cutsOf = () =>
	[
		SPACE,
		group(
			'rv149-hidden',
			undefined,
			space( 200 ) + group( 'rv149-in-hidden', RISE, paragraph( 'A' ) )
		),
		SPACE,
		group(
			'rv149-closing',
			undefined,
			space( 200 ) + group( 'rv149-in-closing', RISE, paragraph( 'A' ) )
		),
		SPACE,
		block(
			'cover',
			{ customOverlayColor: '#14151a', isUserOverlayColor: true },
			`<div class="wp-block-cover"><span aria-hidden="true" class="wp-block-cover__background has-background-dim-100 has-background-dim" style="background-color:#14151a"></span><div class="wp-block-cover__inner-container">${
				paragraph( WORDS.en ) +
				group( 'rv149-in-cover', RISE, paragraph( 'A' ) )
			}</div></div>`
		),
		SPACE,
		group(
			'rv149-scroller',
			undefined,
			space( 600 ) + group( 'rv149-in-scroller', RISE, paragraph( 'A' ) )
		),
		SPACE,
		group(
			'rv149-skipped',
			undefined,
			space( 200 ) + group( 'rv149-in-skipped', RISE, paragraph( 'A' ) )
		),
		SPACE,
		group(
			'rv149-row',
			undefined,
			[ 1, 2, 3, 4 ]
				.map( () => group( 'rv149-in-row', RISE, paragraph( 'A' ) ) )
				.join( '' )
		),
		SPACE,
	].join( '' );
const CUTS_CSS = `.rv149-hidden, .rv149-closing { overflow: hidden; }
	.rv149-closing { padding-block-end: 60px; }
	.rv149-scroller { overflow-y: auto; block-size: 200px; }
	.wp-block-cover { min-block-size: 0 !important; }
	[data-corex-reveal] { block-size: 20px; margin: 0 !important; }
	[data-corex-reveal] p { margin: 0; line-height: 20px; }
	.rv149-skipped { content-visibility: auto; }
	.rv149-row { display: flex; overflow-x: auto; }
	.rv149-row > * { flex: none; inline-size: 500px; block-size: 600px !important; }`;

const PICTURE = '/wp-includes/images/media/default.png';
const wordsOf = () => {
	const corexReveal = { effect: 'rise', open: true };
	const hero = {
		title: WORDS.en,
		image: { url: PICTURE, alt: '' },
		corexReveal,
	};

	return [
		block(
			'media-text',
			{ mediaType: 'image', corexReveal },
			`<div class="wp-block-media-text is-stacked-on-mobile"><figure class="wp-block-media-text__media"><img src="${ PICTURE }" alt=""/></figure><div class="wp-block-media-text__content">${ paragraph(
				WORDS.en
			) }</div></div>`
		),
		block( 'corex/hero', { ...hero, layout: 'centered' } ),
		block( 'corex/hero', { ...hero, layout: 'split' } ),
		cover( corexReveal ),
	].join( '' );
};

const CARD = paragraph( WORDS.en );
const levelsOf = () =>
	[
		SPACE,
		group(
			'rv149-one',
			RISE,
			CARD +
				group(
					'rv149-two',
					RISE,
					paragraph( '<a href="/">Link</a>' ) +
						group( 'rv149-three', RISE, CARD )
				)
		),
		SPACE,
		// Its card comes up long after its top.
		group(
			'rv149-section',
			RISE,
			CARD + SPACE + group( 'rv149-far', RISE, CARD )
		),
		SPACE,
		group(
			'rv149-cards',
			{ effect: 'rise', inner: true },
			group( 'rv149-card', undefined, CARD ).repeat( 6 )
		),
		SPACE,
		group(
			'rv149-line',
			{ effect: 'rise', inner: true },
			group( 'rv149-card', undefined, CARD ).repeat( 8 )
		),
		SPACE,
	].join( '' );
/** Cards of 320px, under each other on a phone and three in a row on a desk; and one row of eight. */
const LEVELS_CSS = `.rv149-card { block-size: 320px; margin: 0 !important; }
	@media (min-width: 800px) { .rv149-cards { display: grid; grid-template-columns: repeat(3, 1fr); } }
	.rv149-line { display: grid; grid-template-columns: repeat(8, 1fr); }`;

const nestedOf = () => {
	const setting = { effect: 'rise', open: true };

	return (
		group(
			'rv149-open-one',
			setting,
			CARD +
				group(
					'rv149-open-two',
					setting,
					CARD + group( 'rv149-open-three', setting, CARD )
				) +
				SPACE +
				group( 'rv149-open-far', setting, CARD )
		) + SPACE
	);
};

const made = {};

async function adminSession( browser ) {
	const context = await browser.newContext( { storageState: STORAGE_STATE } );
	const page = await context.newPage();
	await page.goto( '/wp-admin/' );
	const { nonce, root } = await page.evaluate( () => window.wpApiSettings );
	// WordPress's own address for a route: `/wp-json/` or, under plain permalinks, `?rest_route=`.
	const route = ( path, query = '' ) =>
		`${ root }${ path }${ query && ( root.includes( '?' ) ? '&' : '?' ) }${ query }`;

	return { context, page, headers: { 'X-WP-Nonce': nonce }, route };
}

test.beforeAll( async ( { browser } ) => {
	test.setTimeout( 180_000 );
	const { context, page, headers, route } = await adminSession( browser );
	const create = async ( title, status, content ) =>
		(
			await page.request.post( route( 'wp/v2/pages' ), {
				headers,
				data: { title, status, content },
			} )
		).json();
	made.en = await create( 'rv149', 'publish', contentOf( 'en' ) );
	made.ar = await create( 'rv149-ar', 'publish', contentOf( 'ar' ) );
	made.open = await create( 'rv149-open', 'publish', openingOf( true ) );
	made.off = await create( 'rv149-off', 'publish', openingOf( false ) );
	made.cuts = await create( 'rv149-cuts', 'publish', cutsOf() );
	made.words = await create( 'rv149-words', 'publish', wordsOf() );
	made.levels = await create( 'rv149-levels', 'publish', levelsOf() );
	made.nested = await create( 'rv149-nested', 'publish', nestedOf() );
	made.draft = await create(
		'rv149 editor',
		'draft',
		contentOf( 'en' ) + openingOf( true )
	);
	await context.close();
} );

test.afterAll( async ( { browser } ) => {
	test.setTimeout( 180_000 );
	const { context, page, headers, route } = await adminSession( browser );
	for ( const { id } of Object.values( made ) ) {
		await page.request.delete(
			route( `wp/v2/pages/${ id }`, 'force=true' ),
			{ headers }
		);
	}
	await context.close();
} );

/**
 * A visitor's page.
 *
 * @param {import('@playwright/test').Browser} browser           The browser.
 * @param {Object}                             options
 * @param {string}                             options.url       The page.
 * @param {string}                             [options.cookies] The site, when a cookie below is set.
 * @param {boolean}                            [options.arabic]  Whether the request is in Arabic.
 * @param {string}                             [options.child]   A child of the CoreX theme to draw the page under.
 * @param {string}                             [options.css]     What a client's sheet adds.
 * @param {Object}                             [options.more]    What else the browser is told.
 * @param {(page: Object) => void}             [prepare]         Sets the page up before it is opened.
 * @return {Promise<{context: import('@playwright/test').BrowserContext, page: import('@playwright/test').Page}>} The page, loaded.
 */
async function visit(
	browser,
	{ url, cookies, arabic, child, css, more },
	prepare
) {
	const context = await browser.newContext( {
		storageState: VISITOR,
		viewport: DESKTOP,
		reducedMotion: 'no-preference',
		...more,
	} );
	const set = [
		arabic && { name: 'corex_e2e_locale', value: 'ar', url: cookies },
		child && { name: 'corex_e2e_child', value: child, url: cookies },
	].filter( Boolean );
	if ( set.length ) {
		await context.addCookies( set );
	}
	const page = await context.newPage();
	if ( css ) {
		// In the page's head from the start: added later, it would set off the transitions it names.
		await page.route( url, async ( route ) => {
			const response = await route.fetch();
			const html = await response.text();
			await route.fulfill( {
				response,
				body: html.replace(
					'</head>',
					() => `<style>${ css }</style></head>`
				),
			} );
		} );
	}
	await prepare?.( page );
	await page.goto( url );

	return { context, page };
}

/**
 * Where each element is: held before its movement, moving, or shown in its place; and how it is drawn.
 *
 * @param {import('@playwright/test').Page} page     The page.
 * @param {string}                          selector The elements.
 */
const states = ( page, selector ) =>
	page.locator( selector ).evaluateAll( ( all ) =>
		all.map( ( one ) => {
			const movement = one
				.getAnimations()
				.find(
					( animation ) =>
						! ( animation instanceof window.CSSTransition ) &&
						! ( animation instanceof window.CSSAnimation )
				);
			const { opacity, translate } = window.getComputedStyle( one );
			let is = 'shown';
			if ( movement ) {
				is = movement.playState === 'paused' ? 'held' : 'moving';
			}

			return {
				is,
				opacity: Math.round( opacity * 1000 ) / 1000,
				translate,
			};
		} )
	);

/**
 * How long each element that moves waits, in milliseconds; null for one that does not move.
 *
 * @param {import('@playwright/test').Page} page     The page.
 * @param {string}                          selector The elements.
 */
const delaysOf = ( page, selector ) =>
	page.locator( selector ).evaluateAll( ( all ) =>
		all.map( ( one ) => {
			const [ movement ] = one.getAnimations();

			return movement?.playState === 'running'
				? Math.round( movement.effect.getTiming().delay )
				: null;
		} )
	);

/**
 * How words are drawn, with all that is around them: their strength, and how far down they are.
 *
 * @param {import('@playwright/test').Page} page     The page.
 * @param {string}                          selector What holds the words.
 */
const drawn = ( page, selector ) =>
	page.locator( selector ).evaluate( ( one ) => {
		let strength = 1;
		let down = 0;
		for ( let at = one; at; at = at.parentElement ) {
			const { opacity, translate } = window.getComputedStyle( at );
			strength *= opacity;
			down += Number.parseFloat( translate.split( ' ' )[ 1 ] ) || 0;
		}

		return { strength: Math.round( strength * 1000 ) / 1000, down };
	} );

/**
 * Puts an element's top this share of the window's height above the window's foot.
 *
 * @param {import('@playwright/test').Page} page     The page.
 * @param {string}                          selector The element.
 * @param {number}                          share    The share.
 */
const bringUp = ( page, selector, share ) =>
	page
		.locator( selector )
		.first()
		.evaluate( ( one, up ) => {
			const { top } = one.getBoundingClientRect();
			const { translate } = window.getComputedStyle( one );
			const down = Number.parseFloat( translate.split( ' ' )[ 1 ] ) || 0;
			window.scrollBy( {
				top: top - down - window.innerHeight * ( 1 - up ),
				behavior: 'instant',
			} );
		}, share );

const ALL_BLOCKS = '[data-corex-reveal], [data-corex-reveal-turn]';

/**
 * How much the page can be scrolled, each way.
 *
 * @param {import('@playwright/test').Page} page The page.
 */
const extent = ( page ) =>
	page.evaluate( () => {
		const { scrollHeight, scrollWidth, clientWidth } =
			document.documentElement;

		return { tall: scrollHeight, sideways: scrollWidth - clientWidth };
	} );

const withoutScript = ( page ) =>
	page.route( /\/build\/reveal\.js/, ( route ) => route.abort() );

for ( const viewport of [ DESKTOP, PHONE ] ) {
	for ( const language of [ 'en', 'ar' ] ) {
		test( `US5 criteria 1 and 2, FR-052, FR-053: a block ahead is held 24px low at 90%, moves once to its place, and one in view stands still, at ${ viewport.width }px, ${ language }`, async ( {
			browser,
			baseURL,
		} ) => {
			const { context, page } = await visit( browser, {
				url: made[ language ].link,
				cookies: baseURL,
				arabic: language === 'ar',
				css: '[data-corex-reveal] { --corex-reveal-duration: 4s; }',
				more: { viewport },
			} );
			await expect
				.poll( () => states( page, '.rv149-rise, .rv149-fade' ) )
				.toEqual( [ HELD, { ...HELD, translate: 'none' } ] );
			expect( await states( page, '.rv149-first' ) ).toEqual( [ SHOWN ] );

			// Its top is in the window, but not by 15% of it, nor 15% of the block.
			await bringUp( page, '.rv149-tall', 0.05 );
			await page.waitForTimeout( 250 );
			expect( ( await states( page, '.rv149-tall' ) )[ 0 ] ).toEqual(
				HELD
			);
			await bringUp( page, '.rv149-tall', 0.25 );
			await expect
				.poll(
					async () => ( await states( page, '.rv149-tall' ) )[ 0 ].is
				)
				.toBe( 'moving' );

			await page.locator( '.rv149-tall' ).evaluate( ( one ) => {
				one.getAnimations()[ 0 ].currentTime = 3990;
			} );
			await expect
				.poll( () => states( page, '.rv149-tall' ) )
				.toEqual( [ SHOWN ] );
			// Once: not again on the way back.
			await page.evaluate( () => window.scrollTo( 0, 0 ) );
			await bringUp( page, '.rv149-tall', 0.25 );
			await page.waitForTimeout( 250 );
			expect( await states( page, '.rv149-tall' ) ).toEqual( [ SHOWN ] );
			await context.close();
		} );
	}

	test( `US5 criterion 4: inner blocks come 80ms apart, one that draws nothing takes no turn, and from the sixth on they start together, at ${ viewport.width }px`, async ( {
		browser,
	} ) => {
		const { context, page } = await visit( browser, {
			url: made.en.link,
			// Long enough to be read while they move.
			css: '[data-corex-reveal] { --corex-reveal-duration: 2s; }',
			more: { viewport },
		} );
		const inner = '.rv149-turns > [data-corex-reveal-turn]';
		await expect
			.poll( () => states( page, inner ) )
			.toEqual( Array( 8 ).fill( HELD ) );
		expect( await states( page, '.rv149-turns' ) ).toEqual( [ SHOWN ] );
		// All at once, so they come up together.
		await bringUp( page, '.rv149-turns', 1 );
		await expect
			.poll( () => delaysOf( page, inner ) )
			.toEqual( [ 0, 80, 160, 240, 320, 400, 400, 400 ] );
		await expect
			.poll( () => states( page, inner ), { timeout: 10_000 } )
			.toEqual( Array( 8 ).fill( SHOWN ) );
		await context.close();
	} );

	test( `SC-003, FR-055: with every block held the page is as tall and as wide as without, and nothing shifts, at ${ viewport.width }px`, async ( {
		browser,
	} ) => {
		// The last block is the last thing on the page, with nothing under it for it to go down over.
		const css =
			'footer { display: none !important; } main, main *, .wp-site-blocks { margin-block-end: 0 !important; padding-block-end: 0 !important; }';
		const options = { url: made.en.link, css, more: { viewport } };
		const still = await visit( browser, options, withoutScript );
		await still.page.evaluate( () => document.fonts.ready );
		const printed = await extent( still.page );
		await still.context.close();

		const { context, page } = await visit( browser, options, ( opened ) =>
			opened.addInitScript( () => {
				window.shifts = [];
				new window.PerformanceObserver( ( list ) =>
					window.shifts.push( ...list.getEntries() )
				).observe( { type: 'layout-shift', buffered: true } );
			} )
		);
		await page.evaluate( () => document.fonts.ready );
		await expect
			.poll( async () => ( await states( page, '.rv149-last' ) )[ 0 ].is )
			.toBe( 'held' );
		expect(
			await page
				.locator( '.rv149-last' )
				.evaluate(
					( one ) =>
						document.documentElement.scrollHeight -
						window.scrollY -
						one.getBoundingClientRect().bottom
				),
			'the last block has less room under it than the 24px of a rise'
		).toBeLessThan( 24 );
		expect( await extent( page ) ).toEqual( printed );
		expect( printed.sideways ).toBe( 0 );

		// What the page did as it opened is not the movement's.
		await page.evaluate( () => window.shifts.splice( 0 ) );
		await scrollToEnd( page );
		await expect.poll( () => notShown( page ) ).toEqual( [] );
		expect( await extent( page ) ).toEqual( printed );
		expect(
			await page.evaluate( () =>
				window.shifts.map( ( { value } ) => value )
			)
		).toEqual( [] );
		await context.close();
	} );
}

/**
 * Scrolls a page to its end, a part of the window at a time, as a hand does.
 *
 * @param {import('@playwright/test').Page} page The page.
 */
async function scrollToEnd( page ) {
	await page.evaluate( async () => {
		const { documentElement } = document;
		while (
			window.scrollY + window.innerHeight <
			documentElement.scrollHeight - 1
		) {
			window.scrollBy( {
				top: window.innerHeight / 3,
				behavior: 'instant',
			} );
			await new Promise( ( resolve ) =>
				window.requestAnimationFrame( () =>
					window.requestAnimationFrame( resolve )
				)
			);
		}
	} );
}

/**
 * Scrolls down as a person who reads does: 240px a second, whatever the machine draws.
 *
 * @param {import('@playwright/test').Page} page     The page.
 * @param {number}                          distance How far, in pixels.
 */
const scrollSlowly = ( page, distance ) =>
	page.evaluate( async ( pixels ) => {
		const from = window.scrollY;
		const began = window.performance.now();
		for ( let gone = 0; gone < pixels; ) {
			await new Promise( ( resolve ) =>
				window.requestAnimationFrame( resolve )
			);
			gone = ( window.performance.now() - began ) * 0.24;
			window.scrollTo( { top: from + gone, behavior: 'instant' } );
		}
	}, distance );

/**
 * The blocks drawn on the page that are not at full strength in their place. What a closed answer holds is not drawn, though
 * Chromium gives it a box: a visitor sees it when it is opened, which has its own test below.
 *
 * @param {import('@playwright/test').Page} page The page.
 */
const notShown = ( page ) =>
	page.locator( ALL_BLOCKS ).evaluateAll( ( all ) =>
		all
			.filter( ( one ) => one.checkVisibility() )
			.filter( ( one ) => {
				const { opacity, translate } = window.getComputedStyle( one );

				return opacity !== '1' || translate !== 'none';
			} )
			.map( ( one ) => one.className )
	);

for ( const [ name, viewport ] of [
	[ '1280px', DESKTOP ],
	[ '375px', PHONE ],
	[ '320 by 256, 400% zoom', ZOOMED ],
] ) {
	const options = ( baseURL, more = {} ) => ( {
		url: made.en.link,
		cookies: baseURL,
		child: CHILD,
		more: { viewport, ...more },
	} );

	test( `US5 criterion 5, FR-053a: a theme that starts at nothing has every block shown at the end of a scroll, at ${ name }`, async ( {
		browser,
		baseURL,
	} ) => {
		const { context, page } = await visit( browser, options( baseURL ) );
		await expect
			.poll( async () => ( await states( page, '.rv149-last' ) )[ 0 ] )
			.toMatchObject( { is: 'held', opacity: 0 } );
		await scrollToEnd( page );
		await expect
			.poll( () => notShown( page ), { timeout: 10_000 } )
			.toEqual( [] );
		await context.close();
	} );

	test( `FR-053a: the End key shows the last block, and what was jumped over is there on the way back, at ${ name }`, async ( {
		browser,
		baseURL,
	} ) => {
		const { context, page } = await visit( browser, options( baseURL ) );
		await expect
			.poll( async () => ( await states( page, '.rv149-last' ) )[ 0 ].is )
			.toBe( 'held' );
		await page.keyboard.press( 'End' );
		await expect
			.poll( () => notShown( page ), { timeout: 10_000 } )
			.toEqual( [] );
		await context.close();
	} );

	test( `US5 criterion 3, FR-052, SC-004: every block is shown with scripts off, under reduced motion, in print, and where the script never comes, at ${ name }`, async ( {
		browser,
		baseURL,
	} ) => {
		for ( const [ more, prepare ] of [
			[ { javaScriptEnabled: false } ],
			[ { reducedMotion: 'reduce' } ],
			[ {}, withoutScript ],
			[ {}, ( page ) => page.emulateMedia( { media: 'print' } ) ],
		] ) {
			for ( const url of [ made.en.link, made.open.link ] ) {
				const { context, page } = await visit(
					browser,
					{ ...options( baseURL, more ), url },
					prepare
				);
				// Only the first screen of the second page moves with no script, and by itself.
				await expect
					.poll( () => notShown( page ), { timeout: 10_000 } )
					.toEqual( [] );
				await context.close();
			}
		}
	} );
}

for ( const [ name, viewport ] of [
	[ '1280px', DESKTOP ],
	[ '375px', PHONE ],
] ) {
	test( `FR-053a: a short block at the end of what cuts it off is shown too: in a box, in a Cover, and in a box that closed in since, at ${ name }`, async ( {
		browser,
		baseURL,
	} ) => {
		// 60px down, from nothing: three times as far as each block is tall.
		const { context, page } = await visit( browser, {
			url: made.cuts.link,
			cookies: baseURL,
			child: CHILD,
			css: CUTS_CSS,
			more: { viewport },
		} );
		const inside = '.rv149-in-hidden, .rv149-in-closing, .rv149-in-cover';
		await expect
			.poll( async () =>
				( await states( page, inside ) ).map( ( { is } ) => is )
			)
			.toEqual( [ 'held', 'held', 'held' ] );
		expect( ( await states( page, '.rv149-in-closing' ) )[ 0 ] ).toEqual( {
			is: 'held',
			opacity: 0,
			translate: '0px 60px',
		} );
		await page.addStyleTag( {
			content: '.rv149-closing { padding-block-end: 0 !important; }',
		} );
		await scrollToEnd( page );
		await expect
			.poll( () => states( page, inside ), { timeout: 10_000 } )
			.toEqual( [ SHOWN, SHOWN, SHOWN ] );
		await context.close();
	} );
}

test( 'FR-053a: a block in a box that scrolls is held till that box is scrolled to it', async ( {
	browser,
	baseURL,
} ) => {
	const { context, page } = await visit( browser, {
		url: made.cuts.link,
		cookies: baseURL,
		child: CHILD,
		css: CUTS_CSS,
	} );
	const is = async () =>
		( await states( page, '.rv149-in-scroller' ) )[ 0 ].is;
	await expect.poll( is ).toBe( 'held' );
	await scrollToEnd( page );
	await bringUp( page, '.rv149-scroller', 0.9 );
	await page.waitForTimeout( 250 );
	expect( await is() ).toBe( 'held' );
	await page.locator( '.rv149-scroller' ).evaluate( ( box ) => {
		box.scrollTop = box.scrollHeight;
	} );
	await expect.poll( is ).toBe( 'moving' );
	await expect.poll( is, { timeout: 10_000 } ).toBe( 'shown' );
	await context.close();
} );

test( 'FR-053a: a short block at the end of a part the browser draws only near the window is shown as it is reached', async ( {
	browser,
	baseURL,
} ) => {
	const { context, page } = await visit( browser, {
		url: made.cuts.link,
		cookies: baseURL,
		child: CHILD,
		css: CUTS_CSS,
	} );
	const isShown = () => states( page, '.rv149-in-skipped' );
	await expect.poll( async () => ( await isShown() )[ 0 ].is ).toBe( 'held' );
	await bringUp( page, '.rv149-in-skipped', 0.5 );
	await expect.poll( isShown, { timeout: 10_000 } ).toEqual( [ SHOWN ] );
	await context.close();
} );

test( 'FR-053: a row scrolled sideways moves no card that has not come up', async ( {
	browser,
	baseURL,
} ) => {
	const { context, page } = await visit( browser, {
		url: made.cuts.link,
		cookies: baseURL,
		child: CHILD,
		css: CUTS_CSS,
	} );
	const are = async () =>
		( await states( page, '.rv149-in-row' ) ).map( ( { is } ) => is );
	const held = [ 'held', 'held', 'held', 'held' ];
	await expect.poll( are ).toEqual( held );
	// 5% of the window, where 15% is asked for.
	await bringUp( page, '.rv149-row', 0.05 );
	await page.locator( '.rv149-row' ).evaluate(
		( row ) =>
			new Promise( ( resolve ) => {
				row.addEventListener(
					'scroll',
					() => setTimeout( resolve, 250 ),
					{
						once: true,
					}
				);
				row.scrollLeft = 5;
			} )
	);
	expect( await are() ).toEqual( held );

	// Nor at the end of the page, where a card with its top in view moves: only those not out of sight at the side.
	await page.locator( '.rv149-row' ).evaluate( ( row ) => {
		for ( let at = row; at !== document.body; at = at.parentElement ) {
			while ( at.nextElementSibling ) {
				at.nextElementSibling.remove();
			}
		}
		window.scrollTo( {
			top: document.documentElement.scrollHeight,
			behavior: 'instant',
		} );
	} );
	const inSight = await page.locator( '.rv149-row' ).evaluate( ( row ) => {
		const { right } = row.getBoundingClientRect();

		return [ ...row.children ].map( ( card ) =>
			card.getBoundingClientRect().left < right ? 'shown' : 'held'
		);
	} );
	expect( new Set( inSight ) ).toEqual( new Set( [ 'shown', 'held' ] ) );
	await expect.poll( are, { timeout: 10_000 } ).toEqual( inSight );
	await context.close();
} );

for ( const [ name, change ] of [
	[ 'the page printed', ( page ) => page.pdf() ],
	[
		'reduced motion turned on',
		( page ) => page.emulateMedia( { reducedMotion: 'reduce' } ),
	],
] ) {
	test( `FR-053a: with ${ name } every block is shown at once, and stays`, async ( {
		browser,
		baseURL,
	} ) => {
		const { context, page } = await visit( browser, {
			url: made.en.link,
			cookies: baseURL,
			child: CHILD,
		} );
		await expect
			.poll( async () => ( await notShown( page ) ).length )
			.toBeGreaterThan( 5 );
		await change( page );
		await expect.poll( () => notShown( page ) ).toEqual( [] );
		await context.close();
	} );
}

test( 'FR-053a: the focus and the address show a block at once, and only those around it', async ( {
	browser,
	baseURL,
} ) => {
	const { context, page } = await visit( browser, {
		url: made.en.link,
		cookies: baseURL,
		child: CHILD,
	} );
	await expect
		.poll( async () => ( await states( page, '.rv149-link' ) )[ 0 ].is )
		.toBe( 'held' );
	await page
		.locator( '.rv149-link a' )
		.evaluate( ( link ) => link.focus( { preventScroll: true } ) );
	// In the same step: no frame is drawn before it.
	expect( await states( page, '.rv149-link' ) ).toEqual( [ SHOWN ] );
	expect( ( await states( page, '.rv149-outer' ) )[ 0 ].is ).toBe( 'held' );

	await page.locator( '.rv149-inner p' ).evaluate( ( one ) => {
		one.id = 'rv149-there';
		window.location.hash = '#rv149-there';
	} );
	await expect
		.poll( () => states( page, '.rv149-outer, .rv149-inner' ) )
		.toEqual( [ SHOWN, SHOWN ] );
	// The page stands where the browser would have gone with no reveal.
	const [ stood, wouldStand ] = await page.evaluate( () => {
		const { scrollY } = window;
		document
			.getElementById( 'rv149-there' )
			.scrollIntoView( { behavior: 'instant' } );

		return [ scrollY, window.scrollY ];
	} );
	expect( Math.abs( stood - wouldStand ) ).toBeLessThan( 1 );
	await context.close();
} );

test( 'FR-053a: back to a page left half way finds what is in view shown', async ( {
	browser,
	baseURL,
} ) => {
	const { context, page } = await visit( browser, {
		url: made.en.link,
		cookies: baseURL,
		child: CHILD,
	} );
	await bringUp( page, '.rv149-turns', 0.9 );
	await page.goto( made.off.link );
	await page.goBack();
	const inView = () =>
		page.locator( ALL_BLOCKS ).evaluateAll( ( all ) =>
			all
				.filter( ( one ) => {
					const { top, bottom } = one.getBoundingClientRect();

					return bottom > 0 && top < window.innerHeight / 2;
				} )
				.map( ( one ) => window.getComputedStyle( one ).opacity )
		);
	await expect
		.poll( () => page.evaluate( () => window.scrollY ) )
		.toBeGreaterThan( 1000 );
	// The block that holds them, and two of its inner blocks at the least.
	expect( ( await inView() ).length ).toBeGreaterThan( 2 );
	// The movement of this theme takes 2 seconds: all of them are at its end.
	await expect
		.poll( async () => new Set( await inView() ), { timeout: 10_000 } )
		.toEqual( new Set( [ '1' ] ) );
	await context.close();
} );

test( 'a block in a closed answer or tab is shown when it is opened', async ( {
	browser,
	baseURL,
} ) => {
	const { context, page } = await visit( browser, {
		url: made.en.link,
		cookies: baseURL,
		child: CHILD,
	} );
	// The titles of tabs, as a phone has them, have the class of a question too.
	for ( const [ closed, inside ] of [
		[
			page.locator( 'details .corex-accordion__summary' ),
			'.rv149-answer',
		],
		[ page.getByRole( 'tab', { name: 'Two' } ), '.rv149-panel' ],
	] ) {
		await closed.scrollIntoViewIfNeeded();
		// Held while nobody can see it, whatever is scrolled to.
		await expect( page.locator( inside ) ).toBeHidden();
		expect( await states( page, inside ) ).toEqual( [
			{ ...HELD, opacity: 0, translate: 'none' },
		] );
		await closed.click();
		await page.locator( inside ).scrollIntoViewIfNeeded();
		await expect
			.poll( async () => ( await states( page, inside ) )[ 0 ].is )
			.toBe( 'moving' );
		await expect
			.poll( () => states( page, inside ), { timeout: 10_000 } )
			.toEqual( [ SHOWN ] );
	}
	await context.close();
} );

test( 'FR-054: in a modal and on a slide the setting is not on the page, and what is there is shown', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, { url: made.en.link } );
	const inside = page.locator( '.rv149-closed' );
	await expect( inside ).toHaveCount( 2 );
	await expect(
		page.locator(
			'dialog [data-corex-reveal], .corex-carousel [data-corex-reveal], .corex-carousel [data-corex-reveal-turn]'
		)
	).toHaveCount( 0 );
	await page.getByRole( 'button', { name: 'Open' } ).click();
	await expect( page.locator( 'dialog .rv149-closed' ) ).toBeVisible();
	expect( await states( page, '.rv149-closed' ) ).toEqual( [ SHOWN, SHOWN ] );
	await context.close();
} );

test( 'a block’s own transform, strength and transitions work after its movement, and nothing of it is left', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, {
		url: made.en.link,
		css: `.rv149-rise { opacity: 0.5; transform: scale(0.9); transition: all 50ms; }
			.rv149-rise:hover { opacity: 0.8; transform: none; }`,
	} );
	const card = page.locator( '.rv149-rise' );
	const own = () =>
		card.evaluate( ( one ) => {
			const { opacity, transform } = window.getComputedStyle( one );

			return { opacity, transform };
		} );
	await expect
		.poll( () => states( page, '.rv149-rise' ) )
		.toEqual( [ { ...HELD, opacity: 0.45 } ] );
	await bringUp( page, '.rv149-rise', 0.5 );
	await expect
		.poll( () => states( page, '.rv149-rise' ) )
		.toEqual( [ { ...SHOWN, opacity: 0.5 } ] );
	expect( await own() ).toEqual( {
		opacity: '0.5',
		transform: 'matrix(0.9, 0, 0, 0.9, 0, 0)',
	} );
	expect(
		await card.evaluate( ( one ) => one.getAttribute( 'style' ) )
	).toBeNull();

	await card.hover();
	await expect.poll( own ).toEqual( { opacity: '0.8', transform: 'none' } );
	await context.close();
} );

test( 'what is fixed in a block stands by the window again once the block is in its place', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, {
		url: made.en.link,
		css: `.rv149-link { min-block-size: 50px; }
			.rv149-link p { position: fixed; inset-block-start: 10px; margin: 0 !important; }`,
	} );
	const top = () =>
		page
			.locator( '.rv149-link p' )
			.evaluate( ( one ) => one.getBoundingClientRect().top );
	await expect
		.poll( async () => ( await states( page, '.rv149-link' ) )[ 0 ].is )
		.toBe( 'held' );
	expect( await top() ).toBeGreaterThan( DESKTOP.height );
	await bringUp( page, '.rv149-link', 0.5 );
	await expect
		.poll( () => states( page, '.rv149-link' ) )
		.toEqual( [ SHOWN ] );
	expect( await top() ).toBe( 10 );
	await context.close();
} );

for ( const viewport of [ DESKTOP, PHONE ] ) {
	test( `FR-053b: words in one, two and three blocks that wait are held at one strength and one distance, and each block moves in turn, at ${ viewport.width }px`, async ( {
		browser,
	} ) => {
		const { context, page } = await visit( browser, {
			url: made.levels.link,
			css: LEVELS_CSS,
			more: { viewport },
		} );
		const levels = [ '.rv149-one', '.rv149-two', '.rv149-three' ];
		await expect
			.poll( async () => ( await states( page, levels[ 0 ] ) )[ 0 ].is )
			.toBe( 'held' );
		for ( const level of levels ) {
			expect( await drawn( page, level ) ).toEqual( {
				strength: 0.9,
				down: 24,
			} );
		}

		// The least it is drawn at, and the most it is low, at any time of a slow scroll.
		await page.evaluate( ( name ) => {
			window.least = { strength: 1, down: 0 };
			const look = () => {
				let strength = 1;
				let down = 0;
				for (
					let at = document.querySelector( name );
					at;
					at = at.parentElement
				) {
					const { opacity, translate } =
						window.getComputedStyle( at );
					strength *= opacity;
					down +=
						Number.parseFloat( translate.split( ' ' )[ 1 ] ) || 0;
				}
				window.least.strength = Math.min(
					window.least.strength,
					strength
				);
				window.least.down = Math.max( window.least.down, down );
				window.requestAnimationFrame( look );
			};
			look();
		}, levels[ 2 ] );
		await bringUp( page, levels[ 0 ], 0 );
		await scrollSlowly( page, viewport.height );
		await expect
			.poll( () => states( page, levels.join() ) )
			.toEqual( [ SHOWN, SHOWN, SHOWN ] );
		const least = await page.evaluate( () => window.least );
		expect( least.strength ).toBeCloseTo( 0.9, 5 );
		expect( least.down ).toBeCloseTo( 24, 5 );
		await context.close();
	} );

	test( `FR-053b: a card far down a tall section that reveals has a movement of its own, once the section's is over, at ${ viewport.width }px`, async ( {
		browser,
	} ) => {
		const { context, page } = await visit( browser, {
			url: made.levels.link,
			css: LEVELS_CSS,
			more: { viewport },
		} );
		const far = async () => ( await states( page, '.rv149-far' ) )[ 0 ];
		await expect
			.poll( async () => ( await states( page, '.rv149-section' ) )[ 0 ] )
			.toEqual( HELD );
		expect( await far() ).toEqual( SHOWN );
		await bringUp( page, '.rv149-section', 0.5 );
		await expect.poll( far ).toEqual( HELD );
		expect( ( await states( page, '.rv149-section' ) )[ 0 ] ).toEqual(
			SHOWN
		);
		await bringUp( page, '.rv149-far', 0.5 );
		await expect.poll( far ).toEqual( SHOWN );
		await context.close();
	} );

	test( `FR-053c: a visitor who scrolls down sees each of six cards move, at ${ viewport.width }px`, async ( {
		browser,
	} ) => {
		const { context, page } = await visit( browser, {
			url: made.levels.link,
			css: LEVELS_CSS,
			more: { viewport },
		} );
		const cards = '.rv149-cards > .rv149-card';
		await expect
			.poll( () => states( page, cards ) )
			.toEqual( Array( 6 ).fill( HELD ) );
		await page.locator( cards ).evaluateAll( ( all ) => {
			window.seen = new Set();
			const look = () => {
				all.forEach( ( one, index ) => {
					const { top, bottom } = one.getBoundingClientRect();
					const { progress } =
						one.getAnimations()[ 0 ]?.effect.getComputedTiming() ??
						{};
					// On its way, with 40px of it in the window.
					if (
						progress > 0 &&
						progress < 1 &&
						top < window.innerHeight - 40 &&
						bottom > 40
					) {
						window.seen.add( index );
					}
				} );
				window.requestAnimationFrame( look );
			};
			look();
		} );
		await bringUp( page, cards, 0 );
		// The last of them is then well up: two rows, or six cards under each other.
		await scrollSlowly( page, viewport === PHONE ? 6 * 320 : 800 );
		expect(
			await page.evaluate( () => [ ...window.seen ].sort() )
		).toEqual( [ 0, 1, 2, 3, 4, 5 ] );
		await expect
			.poll( () => states( page, cards ) )
			.toEqual( Array( 6 ).fill( SHOWN ) );
		await context.close();
	} );

	test( `FR-053b, FR-052a: as the page opens only the outer of blocks in blocks moves, and one further down reveals on scroll, at ${ viewport.width }px`, async ( {
		browser,
	} ) => {
		const levels = [
			'.rv149-open-one',
			'.rv149-open-two',
			'.rv149-open-three',
		];
		const options = { url: made.nested.link, more: { viewport } };
		const alone = await visit( browser, options, withoutScript );
		await alone.page.evaluate( () =>
			document.getAnimations().forEach( ( movement ) => {
				movement.pause();
				movement.currentTime = 0;
			} )
		);
		for ( const level of levels ) {
			expect( await drawn( alone.page, level ) ).toEqual( {
				strength: 0.9,
				down: 24,
			} );
		}
		await alone.context.close();

		const { context, page } = await visit( browser, options, ( opened ) =>
			opened.addInitScript( () => {
				window.began = [];
				document.addEventListener( 'animationstart', ( { target } ) =>
					window.began.push( target.className.split( ' ' )[ 1 ] )
				);
			} )
		);
		await expect
			.poll( () => states( page, '.rv149-open-far' ) )
			.toEqual( [ HELD ] );
		await expect(
			page.locator( '[data-corex-reveal~="open"]' )
		).toHaveCount( 0 );
		expect( await states( page, levels.join() ) ).toEqual( [
			SHOWN,
			SHOWN,
			SHOWN,
		] );
		await page.waitForTimeout( 250 );
		expect( await page.evaluate( () => window.began ) ).toEqual( [
			'rv149-open-one',
		] );
		await bringUp( page, '.rv149-open-far', 0.5 );
		await expect
			.poll( () => states( page, '.rv149-open-far' ) )
			.toEqual( [ SHOWN ] );
		await context.close();
	} );
}

test( 'FR-053c: one row of cards moves as it did: 80ms apart, from the sixth on together', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, {
		url: made.levels.link,
		css: `${ LEVELS_CSS } [data-corex-reveal] { --corex-reveal-duration: 2s; }`,
	} );
	const row = '.rv149-line > .rv149-card';
	await expect
		.poll( () => states( page, row ) )
		.toEqual( Array( 8 ).fill( HELD ) );
	await bringUp( page, row, 0.3 );
	await expect
		.poll( () => delaysOf( page, row ) )
		.toEqual( [ 0, 80, 160, 240, 320, 400, 400, 400 ] );
	await context.close();
} );

test( 'FR-053a, FR-053b: the focus in an inner block shows it and what it is in, for good', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, {
		url: made.levels.link,
		css: LEVELS_CSS,
	} );
	await expect
		.poll( async () => ( await states( page, '.rv149-one' ) )[ 0 ].is )
		.toBe( 'held' );
	await page
		.locator( '.rv149-two > p a' )
		.evaluate( ( link ) => link.focus( { preventScroll: true } ) );
	// The innermost is not around it, and is still ahead.
	const are = [ SHOWN, SHOWN, HELD ];
	const levels = '.rv149-one, .rv149-two, .rv149-three';
	expect( await states( page, levels ) ).toEqual( are );
	await page.waitForTimeout( 250 );
	expect( await states( page, levels ) ).toEqual( are );
	await context.close();
} );

for ( const viewport of [ DESKTOP, PHONE ] ) {
	test( `FR-085: a client theme's tokens are the ones a movement uses, at ${ viewport.width }px`, async ( {
		browser,
		baseURL,
	} ) => {
		const { context, page } = await visit( browser, {
			url: made.en.link,
			cookies: baseURL,
			child: CHILD,
			more: { viewport },
		} );
		const inner = '.rv149-turns > [data-corex-reveal-turn]';
		await expect
			.poll( async () => ( await states( page, inner ) )[ 0 ] )
			.toEqual( { is: 'held', opacity: 0, translate: '0px 60px' } );
		// All at once, so they come up together.
		await bringUp( page, '.rv149-turns', 1 );
		await expect
			.poll( async () => ( await delaysOf( page, inner ) ).slice( 0, 4 ) )
			.toEqual( [ 0, 300, 500, 500 ] );
		expect(
			await page
				.locator( inner )
				.first()
				.evaluate( ( one ) => {
					const { duration, easing } = one
						.getAnimations()[ 0 ]
						.effect.getTiming();

					return { duration, easing };
				} )
		).toEqual( { duration: 2000, easing: 'linear' } );

		// Half of the window, and not 15% of it.
		await bringUp( page, '.rv149-tall', 0.4 );
		await page.waitForTimeout( 250 );
		expect( ( await states( page, '.rv149-tall' ) )[ 0 ].is ).toBe(
			'held'
		);
		await bringUp( page, '.rv149-tall', 0.6 );
		await expect
			.poll( async () => ( await states( page, '.rv149-tall' ) )[ 0 ].is )
			.toBe( 'moving' );
		await context.close();
	} );

	test( `US5 criterion 6, FR-052a, FR-055: a first screen moves once as the page opens, from 30% at least, and the largest paint is the same and does not wait, at ${ viewport.width }px`, async ( {
		browser,
		baseURL,
	} ) => {
		const paintOf = async ( url ) => {
			const { context, page } = await visit(
				browser,
				// This theme starts at 0, and takes 2 seconds.
				{ url, cookies: baseURL, child: CHILD, more: { viewport } },
				async ( opened ) => {
					await opened.route( /\.woff2?(\?|$)/, ( route ) =>
						route.abort()
					);
					await opened.addInitScript( () => {
						window.seen = { shifts: 0, began: [] };
						const watch = ( type, note ) =>
							new window.PerformanceObserver( ( list ) =>
								list.getEntries().forEach( note )
							).observe( { type, buffered: true } );
						watch( 'largest-contentful-paint', ( entry ) => {
							window.seen.largest = `${
								entry.element?.tagName
							} ${ entry.element?.textContent.trim() }`;
							window.seen.at = entry.startTime;
						} );
						watch( 'layout-shift', ( { value } ) => {
							window.seen.shifts += value;
						} );
						document.addEventListener(
							'animationstart',
							( { target, animationName } ) => {
								if ( animationName === 'corex-reveal' ) {
									window.seen.began.push( [
										target.className,
										target.textContent.trim(),
									] );
								}
							}
						);
					} );
				}
			);
			// All of them stand in the first screen, whatever the site puts over them.
			const places = page.locator(
				'.rv149-open, .rv149-open-turns, .rv149-cover'
			);
			await expect( places ).toHaveCount( 3 );
			for ( const place of await places.all() ) {
				expect( ( await place.boundingBox() ).y ).toBeLessThan(
					viewport.height - 60
				);
			}
			// The setting is over when the movement is.
			await expect(
				page.locator( '[data-corex-reveal~="open"]' )
			).toHaveCount( 0, { timeout: 10_000 } );
			const seen = await page.evaluate( () => ( {
				...window.seen,
				first: performance.getEntriesByName(
					'first-contentful-paint'
				)[ 0 ].startTime,
			} ) );
			await context.close();

			return seen;
		};
		const still = await paintOf( made.off.link );
		const moved = await paintOf( made.open.link );

		expect( still.began ).toEqual( [] );
		expect( still.largest ).toBe( `H1 ${ WORDS.en }` );
		expect( moved.largest ).toBe( still.largest );
		// Half of the movement: one that starts at nothing is painted at its end.
		expect( moved.at - moved.first ).toBeLessThan( 1000 );
		expect( moved.shifts ).toBe( 0 );
		// Each once; and the words of the Cover, not what is behind them.
		expect( moved.began.map( ( [ , words ] ) => words ).sort() ).toEqual(
			[ WORDS.en, WORDS.en, 'One', 'Two', 'Three' ].sort()
		);
		const names = moved.began.map( ( [ name ] ) => name ).join();
		expect( names ).toContain( 'wp-block-cover__inner-container' );
		expect( names ).not.toContain( 'rv149-cover' );
	} );
}

test( 'FR-052a: of a Media and Text, a Cover and a hero in both its layouts the words move, and the picture does not', async ( {
	browser,
	baseURL,
} ) => {
	const { context, page } = await visit(
		browser,
		{ url: made.words.link, cookies: baseURL, child: CHILD },
		withoutScript
	);
	// By its own clock, at the start.
	const moved = await page.evaluate( () =>
		document
			.getAnimations()
			.filter( ( { animationName } ) => animationName === 'corex-reveal' )
			.map( ( movement ) => {
				movement.pause();
				movement.currentTime = 0;
				const { target } = movement.effect;
				const { opacity, translate } =
					window.getComputedStyle( target );

				return {
					words: target.classList[ 0 ],
					pictures: target.querySelectorAll( 'img' ).length,
					opacity,
					translate,
				};
			} )
	);
	const start = { pictures: 0, opacity: '0.3', translate: '0px 60px' };
	expect( moved ).toEqual( [
		{ words: 'wp-block-media-text__content', ...start },
		{ words: 'corex-hero__inner', ...start },
		{ words: 'corex-hero__inner', ...start },
		{ words: 'wp-block-cover__inner-container', ...start },
	] );
	await expect( page.locator( '.corex-hero--split' ) ).toHaveCount( 1 );
	const pictures = page.locator(
		'.wp-block-media-text__media img, .corex-hero__bg, .corex-hero__image'
	);
	await expect( pictures ).toHaveCount( 3 );
	expect(
		await pictures.evaluateAll( ( all ) =>
			all.map( ( one ) => {
				let strength = 1;
				for ( let at = one; at; at = at.parentElement ) {
					const { opacity, translate } =
						window.getComputedStyle( at );
					strength *= translate === 'none' ? opacity : 0;
				}

				return strength;
			} )
		)
	).toEqual( [ 1, 1, 1 ] );
	await context.close();
} );

test( 'as the page opens no movement is over 4.5 seconds with its wait, whatever a theme sets', async ( {
	browser,
} ) => {
	const { context, page } = await visit(
		browser,
		{
			url: made.open.link,
			css: `.rv149-open { --corex-reveal-duration: 8s; }
				.rv149-open-turns { --corex-reveal-duration: 4s; --corex-reveal-stagger: 3s; --corex-reveal-stagger-max: 9s; }`,
		},
		withoutScript
	);
	const ends = await page.evaluate( () =>
		[ '.rv149-open', '.rv149-open-turns > :last-child' ].map( ( name ) => {
			const [ movement ] = document.querySelector( name ).getAnimations();

			return movement.effect.getComputedTiming().endTime;
		} )
	);
	expect( ends ).toEqual( [ 4500, 4500 ] );
	await context.close();
} );

test( 'a block with its top in the last 24px of the window moves as the page opens: it is read where it stands', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, {
		url: made.open.link,
		css: '.rv149-below { position: fixed; inset: 780px auto auto 0; margin: 0 !important; }',
	} );
	const below = page.locator( '.rv149-below' );
	await expect( below ).toHaveAttribute( 'data-corex-reveal', 'rise' );
	expect( await states( page, '.rv149-below' ) ).toEqual( [ SHOWN ] );
	expect( ( await below.boundingBox() ).y ).toBe( 780 );
	await context.close();
} );

test( 'FR-052a: the movement starts at 30% for a theme that sets 0, and one below the window reveals on scroll', async ( {
	browser,
	baseURL,
} ) => {
	const { context, page } = await visit( browser, {
		url: made.open.link,
		cookies: baseURL,
		child: CHILD,
	} );
	const start = await page.locator( '.rv149-open' ).evaluate( ( one ) => {
		const movement = one
			.getAnimations()
			.find( ( { animationName } ) => animationName === 'corex-reveal' );
		movement.pause();
		movement.currentTime = 0;
		const { opacity, translate } = window.getComputedStyle( one );
		movement.play();

		return { opacity, translate };
	} );
	expect( start ).toEqual( { opacity: '0.3', translate: '0px 60px' } );
	expect( ( await states( page, '.rv149-below' ) )[ 0 ] ).toMatchObject( {
		is: 'held',
		opacity: 0,
	} );
	await bringUp( page, '.rv149-below', 0.8 );
	await expect
		.poll( () => states( page, '.rv149-below' ), { timeout: 10_000 } )
		.toEqual( [ SHOWN ] );
	await context.close();
} );

test( 'FR-052a: a script that comes late leaves the first screen as it is', async ( {
	browser,
} ) => {
	let send;
	const late = new Promise( ( resolve ) => ( send = resolve ) );
	const { context, page } = await visit(
		browser,
		{ url: 'about:blank' },
		( opened ) =>
			opened.route( /\/build\/reveal\.js/, async ( route ) => {
				await late;
				await route.continue();
			} )
	);
	await page.goto( made.open.link, { waitUntil: 'commit' } );
	await expect( page.locator( '.rv149-open h1' ) ).toBeVisible();
	await page.waitForTimeout( 1000 );
	send();
	await expect( page.locator( '[data-corex-reveal~="open"]' ) ).toHaveCount(
		0
	);
	expect( await states( page, '.rv149-open' ) ).toEqual( [ SHOWN ] );
	await context.close();
} );

test( 'FR-051, FR-091: only a page with a block that reveals loads the sheet and the script, the sheet in its head', async ( {
	browser,
} ) => {
	for ( const [ entry, count ] of [
		[ made.off, 0 ],
		[ made.en, 1 ],
		[ made.open, 1 ],
	] ) {
		const { context, page } = await visit( browser, { url: entry.link } );
		await expect(
			page.locator( 'script[defer][src*="/build/reveal.js"]' )
		).toHaveCount( count );
		await expect(
			page.locator(
				'head :is(style[id^="corex-reveal"], link[href*="/build/reveal.css"])'
			)
		).toHaveCount( count );
		await context.close();
	}
} );

/**
 * Opens the draft in the editor.
 *
 * @param {import('@playwright/test').Page} page The page.
 */
async function openDraft( page ) {
	await page.setViewportSize( DESKTOP );
	await page.goto( `/wp-admin/post.php?post=${ made.draft.id }&action=edit` );
	const canvas = page.frameLocator( 'iframe[name="editor-canvas"]' );
	await expect( canvas.locator( '.rv149-first' ) ).toBeVisible( {
		timeout: 45_000,
	} );

	return canvas;
}

/**
 * The blocks in the canvas that are not as WordPress saves them.
 *
 * @param {import('@playwright/test').Page} page The page.
 */
const invalid = ( page ) =>
	page.evaluate( () => {
		const flat = ( blocks ) =>
			blocks.flatMap( ( one ) => [ one, ...flat( one.innerBlocks ) ] );

		return flat( window.wp.data.select( 'core/block-editor' ).getBlocks() )
			.filter( ( { isValid } ) => ! isValid )
			.map( ( { name } ) => name );
	} );

test( 'FR-050 to FR-052, FR-054, FR-092: the setting is one closed panel, kept in the comment only, and the canvas shows every block in its place', async ( {
	page,
} ) => {
	const canvas = await openDraft( page );
	expect( await invalid( page ) ).toEqual( [] );
	await page.evaluate( () => {
		const { dispatch } = window.wp.data;
		dispatch( 'core/preferences' ).set(
			'core/edit-post',
			'welcomeGuide',
			false
		);
		dispatch( 'core/edit-post' ).openGeneralSidebar( 'edit-post/block' );
	} );
	const choose = ( className ) =>
		page.evaluate( ( name ) => {
			const { select, dispatch } = window.wp.data;
			const editor = select( 'core/block-editor' );
			const id = editor
				.getClientIdsWithDescendants()
				.find( ( one ) =>
					editor
						.getBlockAttributes( one )
						.className?.split( ' ' )
						.includes( name )
				);
			dispatch( 'core/block-editor' ).selectBlock( id );
		}, className );
	const settings = page.getByRole( 'region', { name: 'Editor settings' } );
	const panel = settings.getByRole( 'button', {
		name: 'Reveal',
		exact: true,
	} );

	await choose( 'rv149-closed' );
	await expect(
		settings.getByRole( 'heading', { name: 'Group' } ).first()
	).toBeVisible();
	await expect( panel ).toHaveCount( 0 );

	await choose( 'rv149-rise' );
	await expect( panel ).toHaveAttribute( 'aria-expanded', 'false' );
	await panel.click();
	await expect( settings.getByLabel( 'Movement' ) ).toHaveValue( 'rise' );
	const inOrder = settings.getByLabel( 'Inner blocks one after another' );
	await expect( inOrder ).not.toBeChecked();
	await inOrder.click();
	const saved = await page.evaluate( () =>
		window.wp.data.select( 'core/editor' ).getEditedPostContent()
	);
	expect( saved ).toContain( '"corexReveal":{"effect":"rise","inner":true}' );
	expect( saved ).not.toContain( 'data-corex-reveal' );

	await settings.getByLabel( 'Movement' ).selectOption( '' );
	await expect( inOrder ).toHaveCount( 0 );
	await expect( canvas.locator( '[data-corex-reveal]' ) ).toHaveCount( 0 );
	for ( const shown of [ '.rv149-open', '.rv149-tall', '.rv149-last' ] ) {
		await expect( canvas.locator( shown ) ).toHaveCSS( 'opacity', '1' );
		await expect( canvas.locator( shown ) ).toHaveCSS(
			'translate',
			'none'
		);
	}
} );

test( 'FR-051: with corex-ui off no block turns invalid, and the page is as without the setting', async ( {
	page,
	context,
	baseURL,
	browser,
} ) => {
	const off = {
		name: 'corex_e2e_addon_off',
		value: 'corex-ui',
		url: baseURL,
	};
	await context.addCookies( [ off ] );
	await openDraft( page );
	expect(
		await page.evaluate(
			() => !! window.wp.blocks.getBlockType( 'corex/hero' )
		)
	).toBe( false );
	// A block of corex-ui itself is WordPress's "missing" block, which keeps its comment.
	expect( await invalid( page ) ).toEqual( [] );

	const visitor = await visit( browser, { url: 'about:blank' } );
	await visitor.context.addCookies( [ off ] );
	await visitor.page.goto( made.en.link );
	await expect( visitor.page.locator( '.rv149-rise' ) ).toBeAttached();
	expect( await visitor.page.content() ).not.toContain( 'data-corex-reveal' );
	await visitor.context.close();
} );
