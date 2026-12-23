/**
 * Spec 149, slice 5 (User Story 4; FR-040 to FR-046 with FR-041a, FR-080 to FR-085; SC-003; design 149-D3): figures that count up,
 * as a browser draws them.
 *
 * One published page holds the figures of the design between two tall spaces, in Latin and in Arabic digits, values that
 * do not count, a value with a link in it, a site's own markup, and values of every alignment; another holds them where they are not seen at first:
 * a tab, an answer, a dialog and a slide. A third has a figure with the setting off, a fourth figures that count as the page
 * opens too, a fifth figures drawn by a gradient, each with a twin that has none, and a draft is for the editor. Time
 * stands still until a test moves it, but for the layout shift, which is read as the page runs. Which values count, and
 * what each shows on the way, is `count-up-number.test.js`'s; what the script does when, `count-up.test.js`'s.
 *
 * The spec makes the pages and removes them. ENVIRONMENT-GATED: needs the site at COREX_BASE_URL.
 */
const { test, expect } = require( '@playwright/test' );

const { STORAGE_STATE } = require( './global-setup' );
const { showDarkVariation } = require( './theme-colours' );

const VISITOR = { cookies: [], origins: [] };
const DESKTOP = { width: 1280, height: 800 };
const PHONE = { width: 375, height: 812 };
const CHILD = 'corex-e2e-count-up-child';

/** Design 149-D3: the time of a count. */
const DURATION = 1200;

const block = ( name, attributes, inner ) => {
	const open = `<!-- wp:${ name } ${ JSON.stringify( attributes ) }`;

	return inner === undefined
		? `${ open } /-->`
		: `${ open } -->${ inner }<!-- /wp:${ name } -->`;
};
const stat = ( value, more = {} ) =>
	block( 'corex/stat', { value, label: 'Projects', countUp: true, ...more } );
const SPACE = block(
	'spacer',
	{ height: '2000px' },
	'<div style="height:2000px" aria-hidden="true" class="wp-block-spacer"></div>'
);
// Wide, so that each value has one line in the widest font a machine draws the theme's stack with: two lines do not count.
const columns = ( name, cells, more = {} ) =>
	block(
		'columns',
		{ align: 'wide', className: name, ...more },
		`<div class="wp-block-columns alignwide ${
			more.isStackedOnMobile === false ? 'is-not-stacked-on-mobile ' : ''
		}${ name }">${ cells
			.map( ( cell ) =>
				block(
					'column',
					{},
					`<div class="wp-block-column">${ cell }</div>`
				)
			)
			.join( '' ) }</div>`
	);

/** The figures of the band, half way through a straight count, and at the end. */
const BAND = {
	en: [ '120+', '1,300+', '99.9%', '50+' ],
	ar: [ '+١٢٠', '١٬٣٠٠', '٩٩٫٩٪', '٥٠+' ],
};
const FIRST = {
	en: [ '0+', '0+', '0.0%', '0' ],
	ar: [ '+٠', '٠', '٠٫٠٪', '٠' ],
};
const PLACED = {
	en: [ '50,000+', '<small>$</small> 2.5 <b>M</b>' ],
	ar: [ '٥٠٬٠٠٠+', '<small>~</small> ٢٫٥ <b>م</b>' ],
};
const ROUND = { en: '1,300+', ar: '٢٠٠٬٠٠٠+' };
// As the page holds them: the last figure's number is in an element of its own.
const markupOf = ( language ) =>
	BAND[ language ].map( ( value, at ) =>
		at === 3 ? `<strong>${ value.slice( 0, -1 ) }</strong>+` : value
	);

const figuresOf = ( language ) =>
	[
		SPACE,
		columns(
			'cu149-band',
			markupOf( language ).map( ( value ) => stat( value ) )
		),
		// A value that takes two lines, values that are no number, a link, and a site's own markup.
		block(
			'html',
			{},
			'<div class="cu149-hard" style="inline-size: 6em"><p style="font-size: 2rem"><span data-corex-count-up>1 300 000 000</span></p></div>'
		),
		stat( 'Over 120 projects', { className: 'cu149-hard' } ),
		stat( '24/7', { className: 'cu149-hard' } ),
		stat( '<a href="/work/">75+</a>', { className: 'cu149-link' } ),
		SPACE,
		// Each alignment, with an indent the number must not take, and spaces at the edges of its text.
		block(
			'html',
			{},
			`<div class="cu149-place">${ [ 'start', 'center', 'end' ]
				.flatMap( ( align ) =>
					PLACED[ language ].map(
						( value ) =>
							`<p style="font-size:2rem;text-align:${ align };text-indent:2em"><span data-corex-count-up>${ value }</span></p>`
					)
				)
				.join( '' ) }</div>`
		),
		// The theme's Arabic digits have many widths: on a phone the number passes its value, beside the page's edge.
		columns(
			'cu149-two',
			[ stat( ROUND[ language ] ), stat( ROUND[ language ] ) ],
			{
				isStackedOnMobile: false,
			}
		),
		SPACE,
		stat( '9', { className: 'cu149-last' } ),
	].join( '' );

const PLACES = [
	block(
		'corex/tabs',
		{},
		block( 'corex/tab', { label: 'One', fragment: 'one' }, stat( '1' ) ) +
			block(
				'corex/tab',
				{ label: 'Two', fragment: 'two' },
				stat( '120+' )
			)
	),
	block(
		'corex/accordion',
		{},
		block(
			'corex/accordion-item',
			{ question: 'An answer' },
			stat( '130+' )
		)
	),
	block( 'corex/modal', { triggerLabel: 'Open' }, stat( '140+' ) ),
	block(
		'corex/carousel',
		{ perView: 1 },
		block( 'corex/slide', {}, stat( '1' ) ) +
			block( 'corex/slide', {}, stat( '150+' ) )
	),
].join( '' );

// On screen as the page opens: a figure that counts there, one whose value takes two lines in any font, and one with a word
// the script does not know. Below the window, one that has an address.
const OPENING = [
	stat( '1,300+', { countUpAlways: true, className: 'cu149-open' } ),
	block(
		'html',
		{},
		'<div class="cu149-still"><div style="inline-size:6em"><p style="font-size:2rem"><span data-corex-count-up="always">1 300 000 000</span></p></div><p><span data-corex-count-up="sometimes">75+</span></p></div>'
	),
	SPACE,
	block(
		'html',
		{},
		'<p id="cu149-there" class="cu149-there" style="font-size:2rem"><span data-corex-count-up="always">250+</span></p>'
	),
	SPACE,
].join( '' );

/** Where a site puts the class that draws a value by a gradient, in a figure's markup. */
const DRAWN = {
	'on the element with the attribute': ( name ) =>
		`<span data-corex-count-up class="${ name }">1,300+</span>`,
	'inside it': ( name ) =>
		`<span data-corex-count-up><b class="${ name }">1,300+</b></span>`,
	'around it': ( name ) =>
		`<strong class="${ name }"><span data-corex-count-up>1,300+</span></strong>`,
	'with a sign and a unit of their own': ( name ) =>
		`<span data-corex-count-up class="${ name }"><small>$</small>2.5<b>M</b></span>`,
	'with an !important of the theme’s': ( name ) =>
		`<span data-corex-count-up class="${ name } ${ name }-loud">1,300+</span>`,
	'over a background and a border that stay': ( name ) =>
		`<span data-corex-count-up class="${ name } ${ name }-box">1,300+</span>`,
};
/** What each shows at zero. */
const DRAWN_FIRST = [ '0+', '0+', '0+', '0.0', '0+', '0+' ];
const rowOf = ( name, markup ) =>
	`<div class="cu149-row ${ name }">${ markup }</div>`;
// The theme moves every change slowly, and nothing of that may be seen.
const GRADIENT = [
	SPACE,
	block(
		'html',
		{},
		`<style>
			.cu149-row { block-size: 80px; font-size: 48px; line-height: 80px; white-space: nowrap; color: rgb(0, 90, 60); }
			.cu149-row, .cu149-row * { transition: all 2s; }
			.cu149-drawn {
				background-image: linear-gradient(90deg, rgb(255, 0, 0), rgb(0, 0, 255));
				-webkit-background-clip: text;
				background-clip: text;
				-webkit-text-fill-color: transparent;
			}
			.cu149-row .cu149-drawn-loud {
				background-image: linear-gradient(90deg, rgb(255, 0, 0), rgb(0, 0, 255)) !important;
				-webkit-text-fill-color: transparent !important;
			}
			.cu149-drawn-box, .cu149-none-box { border: 2px solid rgb(90, 0, 60); }
			.cu149-none-box { background-image: linear-gradient(rgb(255, 230, 150), rgb(255, 230, 150)); }
			.cu149-drawn-box {
				background-image: linear-gradient(90deg, rgb(255, 0, 0), rgb(0, 0, 255)), linear-gradient(rgb(255, 230, 150), rgb(255, 230, 150));
				-webkit-background-clip: text, border-box;
				background-clip: text, border-box;
			}
		</style>${ Object.values( DRAWN )
			.map(
				( markup ) =>
					rowOf( 'cu149-with', markup( 'cu149-drawn' ) ) +
					rowOf( 'cu149-twin', markup( 'cu149-none' ) )
			)
			.join( '' ) }`
	),
	// The gradient draws a sentence, which would lose it with the figure.
	block(
		'html',
		{},
		rowOf(
			'cu149-sentence',
			'<span class="cu149-drawn"><span data-corex-count-up>120+</span> projects</span>'
		)
	),
	SPACE,
	// Digits of many widths, in the theme's face: a running number is wider than a value of ones.
	block(
		'html',
		{},
		`<div class="cu149-own">${ [ 'start', 'center', 'end' ]
			.map( ( align ) =>
				rowOf(
					'',
					`<p style="margin:0;text-align:${ align }"><span data-corex-count-up>11,111+</span></p>`
				)
			)
			.join( '' ) }</div>`
	),
	SPACE,
	// WordPress loads the script for a block that counts, and the figures above are a site's own markup.
	stat( '9' ),
	SPACE,
].join( '' );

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
	made.en = await create( 'cu149', 'publish', figuresOf( 'en' ) );
	made.ar = await create( 'cu149-ar', 'publish', figuresOf( 'ar' ) );
	made.places = await create( 'cu149-places', 'publish', PLACES );
	made.first = await create(
		'cu149-first',
		'publish',
		stat( '120+' ) + SPACE
	);
	made.off = await create(
		'cu149-off',
		'publish',
		SPACE + stat( '120+', { countUp: undefined } ) + SPACE
	);
	made.open = await create( 'cu149-open', 'publish', OPENING );
	made.gradient = await create( 'cu149-gradient', 'publish', GRADIENT );
	made.draft = await create(
		'cu149 editor',
		'draft',
		stat( '120+', { countUp: undefined } )
	);
	await context.close();
} );

test.afterAll( async ( { browser } ) => {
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
 * A visitor's page, whose time stands still until the test moves it.
 *
 * @param {import('@playwright/test').Browser} browser            The browser.
 * @param {Object}                             options
 * @param {string}                             options.url        The page.
 * @param {string}                             [options.cookies]  The site, when a cookie below is set.
 * @param {boolean}                            [options.arabic]   Whether the request is in Arabic.
 * @param {string}                             [options.child]    A child of the CoreX theme to draw the page under.
 * @param {boolean}                            [options.isMoving] Whether time runs by itself.
 * @param {Object}                             [options.more]     What else the browser is told.
 * @param {(page: Object) => void}             [prepare]          Sets the page up before it is opened.
 * @return {Promise<{context: import('@playwright/test').BrowserContext, page: import('@playwright/test').Page}>} The page, loaded.
 */
async function visit(
	browser,
	{ url, cookies, arabic, child, isMoving, more },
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
	if ( ! isMoving ) {
		await page.clock.install( { time: 0 } );
		await page.clock.pauseAt( 1000 );
	}
	await prepare?.( page );
	await page.goto( url );

	return { context, page };
}

/**
 * What a person sees of each figure: the running number, or `null` where the value itself is shown.
 *
 * @param {import('@playwright/test').Locator} figures Elements that hold a value.
 */
const running = ( figures ) =>
	figures.evaluateAll( ( all ) =>
		all.map(
			( one ) =>
				one.querySelector( '[aria-hidden="true"]' )?.shadowRoot
					.textContent ?? null
		)
	);

const valuesOf = ( page, scope ) =>
	page.locator( `${ scope } [data-corex-count-up]` );

/**
 * Scrolls figures to the middle of the window and draws their first frame.
 *
 * @param {import('@playwright/test').Page}    page    The page, its time standing still.
 * @param {import('@playwright/test').Locator} figures Elements that hold a value.
 * @param {Array<?string>}                     first   What each shows at zero.
 */
async function bringIntoView( page, figures, first ) {
	await expect.poll( () => running( figures ) ).toEqual( first );
	await figures
		.first()
		.evaluate( ( one ) =>
			one.scrollIntoView( { block: 'center', behavior: 'instant' } )
		);
	// The browser tells the script what is in view between two frames of its own.
	await page.waitForTimeout( 250 );
	await page.clock.runFor( 20 );
}

/**
 * The place and the size of everything on the page but the covers of the running numbers.
 *
 * @param {import('@playwright/test').Page} page The page.
 */
const places = ( page ) =>
	page.evaluate( () =>
		[ ...document.querySelectorAll( 'main *' ) ]
			.filter(
				( one ) =>
					! one.closest( 'style, script' ) &&
					! ( one.getAttribute( 'style' ) ?? '' ).includes( 'unset' )
			)
			.map( ( one ) => {
				const { x, y, width, height } = one.getBoundingClientRect();

				return [ one.tagName, x, y + window.scrollY, width, height ]
					.map( ( part ) =>
						typeof part === 'number'
							? Math.round( part * 10 )
							: part
					)
					.join( ' ' );
			} )
	);

/**
 * Where each running number stands against its value, by the text's own alignment, and how far it is out of the page.
 *
 * @param {import('@playwright/test').Locator} figures Elements that hold a value.
 */
const standing = ( figures ) =>
	figures.evaluateAll( ( all ) =>
		all
			.map( ( one ) => one.querySelector( '[aria-hidden="true"]' ) )
			.filter( Boolean )
			.map( ( layer ) => {
				const value =
					layer.previousElementSibling.getBoundingClientRect();
				const number =
					layer.shadowRoot.firstElementChild.getBoundingClientRect();
				const { textAlign, direction } =
					window.getComputedStyle( layer );
				const isLeft =
					( textAlign === 'end' ) === ( direction === 'rtl' );
				const atLeft = number.left - value.left;
				const atRight = number.right - value.right;
				const side = isLeft ? atLeft : atRight;

				return {
					words: `${ layer.shadowRoot.textContent } (${ textAlign })`,
					apart:
						textAlign === 'center'
							? ( atLeft + atRight ) / 2
							: side,
					outside: Math.max(
						-number.left,
						number.right - document.documentElement.clientWidth
					),
					wider: number.width - value.width,
				};
			} )
	);

/**
 * How far the page scrolls sideways.
 *
 * @param {import('@playwright/test').Page} page The page.
 */
const sideways = ( page ) =>
	page.evaluate(
		() =>
			document.documentElement.scrollWidth -
			document.documentElement.clientWidth
	);

for ( const viewport of [ DESKTOP, PHONE ] ) {
	for ( const language of [ 'en', 'ar' ] ) {
		const where = `at ${ viewport.width }px, ${ language }`;

		test( `US4 criteria 1 and 4, FR-041, FR-042, FR-044: the first figures count to their values, and nothing around them moves, ${ where }`, async ( {
			browser,
			baseURL,
		} ) => {
			const { context, page } = await visit( browser, {
				url: made[ language ].link,
				cookies: baseURL,
				arabic: language === 'ar',
				more: { viewport },
			} );
			const figures = valuesOf( page, '.cu149-band' );
			await page.evaluate( () => document.fonts.ready );
			const printed = await figures.evaluateAll( ( all ) =>
				all.map( ( one ) => one.textContent )
			);
			expect( printed ).toEqual( BAND[ language ] );
			await expect
				.poll( () => running( figures ) )
				.toEqual( FIRST[ language ] );
			const before = await places( page );

			await bringIntoView( page, figures, FIRST[ language ] );
			const half = await ( async () => {
				await page.clock.runFor( DURATION / 4 );

				return running( figures );
			} )();
			// On a phone the figures stand one under another, and only those in view count.
			expect( half[ 0 ] ).not.toBe( FIRST[ language ][ 0 ] );
			expect( half[ 0 ] ).not.toBe( printed[ 0 ] );
			expect( half[ 0 ] ).toMatch(
				language === 'ar' ? /^\+[٠-٩]+$/ : /^\d+\+$/
			);
			expect( await places( page ) ).toEqual( before );
			expect(
				await page.evaluate(
					() =>
						document.documentElement.scrollWidth <=
						window.innerWidth
				)
			).toBe( true );

			await page.clock.runFor( DURATION );
			expect( ( await running( figures ) )[ 0 ] ).toBeNull();
			for ( let index = 1; index < BAND[ language ].length; index++ ) {
				await figures.nth( index ).scrollIntoViewIfNeeded();
				await page.waitForTimeout( 250 );
				await page.clock.runFor( DURATION + 50 );
			}
			expect( await running( figures ) ).toEqual( [
				null,
				null,
				null,
				null,
			] );
			expect(
				await figures.evaluateAll( ( all ) =>
					all.map( ( one ) => one.innerHTML )
				)
			).toEqual( markupOf( language ) );
			expect( await places( page ) ).toEqual( before );
			await context.close();
		} );
	}

	test( `SC-003: the layout shift of a page whose figures count is 0, at ${ viewport.width }px`, async ( {
		browser,
	} ) => {
		const { context, page } = await visit(
			browser,
			{ url: made.en.link, isMoving: true, more: { viewport } },
			( opened ) =>
				opened.addInitScript( () => {
					window.shifts = [];
					new window.PerformanceObserver( ( list ) =>
						window.shifts.push(
							...list.getEntries().map( ( { value } ) => value )
						)
					).observe( { type: 'layout-shift', buffered: true } );
				} )
		);
		const figures = valuesOf( page, '.cu149-band' );
		await page.evaluate( () => document.fonts.ready );
		await expect.poll( () => running( figures ) ).toEqual( FIRST.en );
		// What the page did as it opened is not the count's.
		await page.evaluate( () => window.shifts.splice( 0 ) );
		await figures.first().scrollIntoViewIfNeeded();
		await expect
			.poll( async () => ( await running( figures ) )[ 0 ] )
			.toBeNull();

		expect( await page.evaluate( () => window.shifts ) ).toEqual( [] );
		await context.close();
	} );

	for ( const language of [ 'en', 'ar' ] ) {
		test( `FR-044: the running number stands where its text would by itself, inside the page, at ${ viewport.width }px, ${ language }`, async ( {
			browser,
			baseURL,
		} ) => {
			const { context, page } = await visit(
				browser,
				{
					url: made[ language ].link,
					cookies: baseURL,
					arabic: language === 'ar',
					more: { viewport },
				},
				// The script reads the lines as it starts, when a machine's own wide font can still stand in for the
				// theme's: there the two columns' value takes two lines, and rightly does not count.
				( opened ) =>
					opened.addInitScript( () =>
						document.addEventListener( 'readystatechange', () => {
							const sheet = document.createElement( 'style' );
							sheet.textContent =
								'.cu149-two .corex-stat__value { white-space: nowrap; }';
							document.head.append( sheet );
						} )
					)
			);
			await page.evaluate( () => document.fonts.ready );
			let isWider = false;
			for ( const [ scope, count ] of [
				[ '.cu149-place', 6 ],
				[ '.cu149-two', 2 ],
			] ) {
				const figures = valuesOf( page, scope );
				await expect
					.poll(
						async () =>
							( await running( figures ) ).filter( Boolean )
								.length
					)
					.toBe( count );
				await figures
					.first()
					.evaluate( ( one ) =>
						one.scrollIntoView( { block: 'center' } )
					);
				await page.waitForTimeout( 250 );
				await page.clock.runFor( 20 );
				for ( let step = 0; step < 8; step++ ) {
					const drawn = await standing( figures );
					expect( drawn.length ).toBeGreaterThan( 0 );
					for ( const { words, apart, outside, wider } of drawn ) {
						expect( Math.abs( apart ), words ).toBeLessThan( 0.5 );
						expect( outside, words ).toBeLessThan( 0.5 );
						isWider ||= wider > 5;
					}
					expect( await sideways( page ) ).toBe( 0 );
					await page.clock.runFor( DURATION / 8 - 5 );
				}
			}
			// What the test is about: Arabic digits do pass the value.
			expect( isWider ).toBe( language === 'ar' );
			await context.close();
		} );
	}

	test( `FR-044: with text at 200% a figure counts in its place, and a value on two lines is never covered, at ${ viewport.width }px`, async ( {
		browser,
	} ) => {
		const { context, page } = await visit( browser, {
			url: made.en.link,
			more: { viewport },
		} );
		await page.addStyleTag( { content: 'html { font-size: 200%; }' } );
		// Whether a figure of the band has one line or two at this size is the font's to say, so it is not asked. This
		// one has the width of the page.
		const figure = valuesOf( page, '.cu149-link' );
		await expect.poll( () => running( figure ) ).toEqual( [ '0+' ] );
		// This one has two lines in any font, and no zero waits on it, out of view as it is.
		const onTwoLines = valuesOf( page, '.cu149-hard' ).first();
		expect( await running( onTwoLines ) ).toEqual( [ null ] );
		await bringIntoView( page, figure, [ '0+' ] );
		await page.clock.runFor( DURATION / 4 );
		const { value, number } = await figure.evaluate( ( one ) => {
			const layer = one.querySelector( '[aria-hidden="true"]' );
			const rect = ( element ) => {
				const { top, bottom, left, right } =
					element.getBoundingClientRect();

				return { top, bottom, left, right };
			};

			return {
				value: rect( layer.previousElementSibling ),
				number: rect( layer.shadowRoot.firstElementChild ),
			};
		} );
		expect( Math.abs( number.top - value.top ) ).toBeLessThan( 0.5 );
		expect( Math.abs( number.bottom - value.bottom ) ).toBeLessThan( 0.5 );
		expect( number.left ).toBeGreaterThanOrEqual( value.left - 1 );
		expect( number.right ).toBeLessThanOrEqual( value.right + 1 );

		await onTwoLines.scrollIntoViewIfNeeded();
		await page.waitForTimeout( 250 );
		await page.clock.runFor( 100 );
		expect( await running( onTwoLines ) ).toEqual( [ null ] );
		await context.close();
	} );
}

for ( const isDark of [ false, true ] ) {
	test( `the running number has the look of the value, ${
		isDark ? 'in the dark theme' : 'in the light theme'
	}`, async ( { browser } ) => {
		const { context, page } = await visit( browser, { url: made.en.link } );
		if ( isDark ) {
			// It waits for the page's transitions, on a frame that the test draws.
			const drawn = showDarkVariation( page );
			await page.waitForTimeout( 100 );
			await page.clock.runFor( 50 );
			await drawn;
		}
		const figures = valuesOf( page, '.cu149-band' );
		await bringIntoView( page, figures, FIRST.en );
		await page.clock.runFor( DURATION / 4 );

		for ( const scope of [ '.cu149-band', '.cu149-link' ] ) {
			const looks = await valuesOf( page, scope )
				.first()
				.evaluate( ( one ) => {
					const layer = one.querySelector( '[aria-hidden="true"]' );

					return [
						layer.shadowRoot.firstElementChild,
						layer.parentElement.parentElement,
					].map( ( element ) => {
						const style = window.getComputedStyle( element );

						return [
							style.color,
							style.fontSize,
							style.fontWeight,
							style.fontFamily,
							style.letterSpacing,
						].join( ' ' );
					} );
				} );
			expect( looks[ 0 ] ).toBe( looks[ 1 ] );
		}
		await context.close();
	} );
}

test( 'FR-042a: a value drawn by a gradient counts as one with none, and is then drawn as with no script', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, {
		url: made.gradient.link,
	} );
	const still = await visit( browser, {
		url: made.gradient.link,
		isMoving: true,
		more: { javaScriptEnabled: false },
	} );
	const figures = valuesOf( page, '.cu149-with' );
	const sentence = valuesOf( page, '.cu149-sentence' );
	// Whether two rows are the same picture, to the pixel.
	const isSame = async ( one, other ) =>
		( await one.screenshot() ).equals( await other.screenshot() );
	const areAsTheirTwins = async () => {
		for ( const [ index, where ] of Object.keys( DRAWN ).entries() ) {
			const [ row, twin ] = [ '.cu149-with', '.cu149-twin' ].map(
				( name ) => page.locator( name ).nth( index )
			);
			expect( await isSame( row, twin ), where ).toBe( true );
		}
	};
	await page.evaluate( () => document.fonts.ready );
	await bringIntoView( page, figures, DRAWN_FIRST );
	await areAsTheirTwins();
	await page.clock.runFor( DURATION / 4 );
	for ( const number of await running( figures ) ) {
		expect( number ).toMatch( /^[\d,.]*[1-9][\d,.]*\+?$/ );
	}
	await areAsTheirTwins();
	expect( await running( sentence ) ).toEqual( [ null ] );

	await page.clock.runFor( DURATION );
	expect( await running( figures ) ).toEqual( DRAWN_FIRST.map( () => null ) );
	await still.page.evaluate( () => document.fonts.ready );
	for ( const name of [ '.cu149-with', '.cu149-sentence' ] ) {
		for ( const [ index, row ] of (
			await page.locator( name ).all()
		).entries() ) {
			const printed = still.page.locator( name ).nth( index );
			expect( await isSame( row, printed ), `${ name } ${ index }` ).toBe(
				true
			);
			expect( await row.innerHTML() ).toBe( await printed.innerHTML() );
		}
	}
	await still.context.close();
	await context.close();
} );

test( 'FR-042b: a number counts in the digits of its value, and never moves or scrolls the page as its width changes', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, {
		url: made.gradient.link,
		more: { viewport: PHONE },
	} );
	await page.evaluate( () => document.fonts.ready );
	const figures = valuesOf( page, '.cu149-own' );
	const before = await places( page );
	await bringIntoView( page, figures, [ '0+', '0+', '0+' ] );
	for ( let step = 0; step < 8; step++ ) {
		const drawn = await standing( figures );
		expect( drawn ).toHaveLength( 3 );
		for ( const { words, apart, outside } of drawn ) {
			expect( Math.abs( apart ), words ).toBeLessThan( 0.5 );
			expect( outside, words ).toBeLessThan( 0.5 );
		}
		expect(
			await figures.evaluateAll( ( all ) =>
				all.map( ( one ) => {
					const [ value, number ] = [
						one,
						one.querySelector( '[aria-hidden="true"]' ).shadowRoot
							.firstElementChild,
					].map(
						( element ) =>
							window.getComputedStyle( element )
								.fontVariantNumeric
					);

					return value === number;
				} )
			)
		).toEqual( [ true, true, true ] );
		expect( await sideways( page ) ).toBe( 0 );
		expect( await places( page ) ).toEqual( before );
		await page.clock.runFor( DURATION / 8 - 5 );
	}
	await context.close();
} );

test( 'US4 criterion 3, FR-043: during the count a screen reader has each value once, whole, and no number in between', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, { url: made.en.link } );
	const figures = valuesOf( page, '.cu149-band' );
	await bringIntoView( page, figures, FIRST.en );
	await page.clock.runFor( DURATION / 4 );
	const [ number ] = await running( figures );
	expect( number ).toMatch( /^\d+\+$/ );

	const cdp = await context.newCDPSession( page );
	const { nodes } = await cdp.send( 'Accessibility.getFullAXTree' );
	const said = nodes
		.filter(
			( { ignored, role } ) => ! ignored && role?.value === 'StaticText'
		)
		.map( ( { name } ) => name.value );
	expect( said.filter( ( words ) => words === '120+' ) ).toHaveLength( 1 );
	expect( said ).not.toContain( number );
	// The link in a value is still a link, with its whole name.
	await expect(
		page.getByRole( 'link', { name: '75+', exact: true } )
	).toHaveCount( 1 );
	await context.close();
} );

test( 'a copy made during the count holds the values', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, { url: made.en.link } );
	const figures = valuesOf( page, '.cu149-band' );
	await bringIntoView( page, figures, FIRST.en );
	await page.clock.runFor( DURATION / 4 );
	const copied = await figures.first().evaluate( ( one ) => {
		const selection = one.ownerDocument.defaultView.getSelection();
		selection.selectAllChildren( one.closest( '.corex-stat' ) );

		return selection.toString().trim().split( /\s+/ );
	} );

	expect( copied ).toEqual( [ '120+', 'Projects' ] );
	await context.close();
} );

test( 'US4 criterion 2, FR-042: a value that is no number with a prefix and a suffix is shown as written', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, { url: made.en.link } );
	await expect
		.poll( () => running( valuesOf( page, '.cu149-band' ) ) )
		.toEqual( FIRST.en );
	const written = page.locator(
		'.cu149-hard.corex-stat [data-corex-count-up]'
	);

	expect( await running( written ) ).toEqual( [ null, null ] );
	await expect( written ).toHaveText( [ 'Over 120 projects', '24/7' ] );
	await context.close();
} );

test( 'FR-041: a figure in view as the page opens shows its value and does not count', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, { url: made.first.link } );
	const figure = page.locator( '[data-corex-count-up]' );
	for ( let step = 0; step < 4; step++ ) {
		expect( await running( figure ) ).toEqual( [ null ] );
		await page.waitForTimeout( 100 );
		await page.clock.runFor( 100 );
	}
	await context.close();
} );

for ( const viewport of [ DESKTOP, PHONE ] ) {
	test( `FR-041a: with "Also when the page opens" a figure on screen counts once, in its place, and its value stays in the page, at ${ viewport.width }px`, async ( {
		browser,
	} ) => {
		const { context, page } = await visit( browser, {
			url: made.open.link,
			more: { viewport },
		} );
		const figure = valuesOf( page, '.cu149-open.corex-stat' );
		const others = valuesOf( page, '.cu149-still' );
		const below = valuesOf( page, '.cu149-there' );
		await expect.poll( () => running( figure ) ).toEqual( [ '0+' ] );
		await page.evaluate( () => document.fonts.ready );
		const before = await places( page );
		await page.clock.runFor( 20 );
		await page.clock.runFor( DURATION / 4 );
		const [ number ] = await running( figure );
		expect( number ).toMatch( /^[\d,]+\+$/ );
		expect( [ '0+', '1,300+' ] ).not.toContain( number );
		expect( await places( page ) ).toEqual( before );
		// A value on two lines, and a word the script does not know, stand still meanwhile.
		await expect( others.last() ).toBeInViewport();
		expect( await running( others ) ).toEqual( [ null, null ] );

		const cdp = await context.newCDPSession( page );
		const { nodes } = await cdp.send( 'Accessibility.getFullAXTree' );
		const said = nodes
			.filter(
				( { ignored, role } ) =>
					! ignored && role?.value === 'StaticText'
			)
			.map( ( { name } ) => name.value );
		expect( said.filter( ( words ) => words === '1,300+' ) ).toHaveLength(
			1
		);
		expect( said ).not.toContain( number );

		await page.clock.runFor( DURATION );
		expect( await running( figure ) ).toEqual( [ null ] );
		await expect( figure ).toHaveText( '1,300+' );
		expect( await places( page ) ).toEqual( before );
		// One below the window waits for its turn.
		await bringIntoView( page, below, [ '0+' ] );
		await page.clock.runFor( DURATION / 4 );
		expect( ( await running( below ) )[ 0 ] ).toMatch( /^[1-9]\d*\+$/ );
		await page.clock.runFor( DURATION );
		await figure.scrollIntoViewIfNeeded();
		await page.waitForTimeout( 250 );
		await page.clock.runFor( 100 );
		expect( await running( figure ) ).toEqual( [ null ] );
		await context.close();
	} );

	for ( const isSlow of [ false, true ] ) {
		test( `FR-041a, SC-003: the value is drawn before the count, and nothing moves as it starts, at ${
			viewport.width
		}px${ isSlow ? ', on a slow network' : '' }`, async ( {
			browser,
		}, testInfo ) => {
			const { context, page } = await visit(
				browser,
				{ url: 'about:blank', isMoving: true, more: { viewport } },
				async ( opened ) => {
					// A font that comes during the count moves the page by itself.
					await opened.route( /\.woff2?(\?|$)/, ( route ) =>
						route.abort()
					);
					await opened.addInitScript( () => {
						window.seen = { shifts: [] };
						new window.PerformanceObserver( ( list ) => {
							window.seen.value ??=
								list.getEntries()[ 0 ].renderTime;
						} ).observe( { type: 'element', buffered: true } );
						new window.PerformanceObserver( ( list ) =>
							window.seen.shifts.push( ...list.getEntries() )
						).observe( { type: 'layout-shift', buffered: true } );
						new window.MutationObserver( () => {
							const figure = document.querySelector(
								'.cu149-open [data-corex-count-up]'
							);
							figure?.setAttribute( 'elementtiming', 'value' );
							if (
								window.seen.zero === undefined &&
								figure?.querySelector( '[aria-hidden]' )
							) {
								window.seen.zero = null;
								window.requestAnimationFrame( ( now ) => {
									window.seen.zero = now;
								} );
							}
						} ).observe( document, {
							childList: true,
							subtree: true,
						} );
					} );
				}
			);
			if ( isSlow ) {
				// Chrome's own "Slow 4G".
				const cdp = await context.newCDPSession( page );
				await cdp.send( 'Network.enable' );
				await cdp.send( 'Network.emulateNetworkConditions', {
					offline: false,
					latency: 562.5,
					downloadThroughput: 180_000,
					uploadThroughput: 84_375,
				} );
			}
			await page.goto( made.open.link );
			const figure = valuesOf( page, '.cu149-open.corex-stat' );
			await expect
				.poll( () => page.evaluate( () => window.seen.zero ?? null ) )
				.not.toBeNull();
			await expect.poll( () => running( figure ) ).toEqual( [ null ] );
			const { value, zero, shift } = await page.evaluate( () => ( {
				...window.seen,
				shift: window.seen.shifts
					.filter(
						( { startTime } ) => startTime >= window.seen.zero - 50
					)
					.reduce( ( sum, entry ) => sum + entry.value, 0 ),
			} ) );

			// How long it is seen is the machine's and the network's to say, so it is written down and not asserted. It is
			// from the time the value is on the screen to the start of the count's first frame, so it is a frame short.
			testInfo.annotations.push( {
				type: 'the value seen before the count',
				description: `${ Math.max( Math.round( zero - value ), 0 ) }ms and a frame`,
			} );
			// A value covered before it is drawn is first drawn as the count ends, and so is the page's largest paint.
			expect( value - zero ).toBeLessThan( DURATION / 2 );
			expect( shift ).toBe( 0 );
			await context.close();
		} );
	}

	test( `FR-041a: a figure with less than half of it on screen as the page opens counts at once, and no zero waits, at ${ viewport.width }px`, async ( {
		browser,
	} ) => {
		// The window is cut where the figure stood on the first visit, so a late font must not move it on the second.
		const withoutFonts = ( opened ) =>
			opened.route( /\.woff2?(\?|$)/, ( route ) => route.abort() );
		const first = await visit(
			browser,
			{ url: made.open.link, more: { viewport } },
			withoutFonts
		);
		const { top, height } = await valuesOf(
			first.page,
			'.cu149-open.corex-stat'
		).evaluate( ( one ) => one.getBoundingClientRect().toJSON() );
		await first.context.close();

		const { context, page } = await visit(
			browser,
			{
				url: made.open.link,
				more: {
					viewport: {
						...viewport,
						height: Math.round( top + height * 0.3 ),
					},
				},
			},
			withoutFonts
		);
		const figure = valuesOf( page, '.cu149-open.corex-stat' );
		await expect.poll( () => running( figure ) ).toEqual( [ '0+' ] );
		await page.clock.runFor( 20 );
		await page.clock.runFor( DURATION / 4 );
		expect( ( await running( figure ) )[ 0 ] ).toMatch( /^[1-9][\d,]*\+$/ );
		await page.clock.runFor( DURATION );
		expect( await running( figure ) ).toEqual( [ null ] );
		await context.close();
	} );
}

test( 'FR-041a: on a page opened at a figure’s address that figure counts, and no zero is left on the one above it', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, {
		url: `${ made.open.link }#cu149-there`,
	} );
	const there = valuesOf( page, '.cu149-there' );
	const above = valuesOf( page, '.cu149-open.corex-stat' );
	await expect( there ).toBeInViewport();
	await expect.poll( () => running( there ) ).toEqual( [ '0+' ] );
	await page.clock.runFor( 20 );
	await page.clock.runFor( DURATION + 50 );
	expect( await running( there ) ).toEqual( [ null ] );

	// The browser can draw the top of the page before it goes to the address, and then the figure there has counted.
	await above.scrollIntoViewIfNeeded();
	await page.waitForTimeout( 250 );
	await page.clock.runFor( 20 );
	await page.clock.runFor( DURATION + 50 );
	expect( await running( above ) ).toEqual( [ null ] );
	await context.close();
} );

test( 'FR-041a, FR-046: a figure on screen as the page opens stands at its value under reduced motion, with scripts off, and where the script never comes', async ( {
	browser,
} ) => {
	for ( const [ more, prepare ] of [
		[ { reducedMotion: 'reduce' } ],
		[ { javaScriptEnabled: false } ],
		[
			{},
			( opened ) =>
				opened.route( '**/build/count-up.js*', ( route ) =>
					route.abort()
				),
		],
	] ) {
		const { context, page } = await visit(
			browser,
			{ url: made.open.link, isMoving: true, more },
			prepare
		);
		await expect(
			page.locator( '.cu149-open .corex-stat__value' )
		).toHaveText( '1,300+' );
		await page.waitForTimeout( 250 );
		await expect(
			page.locator( '[data-corex-count-up] [aria-hidden]' )
		).toHaveCount( 0 );
		await context.close();
	}
} );

test( 'a figure that a scroll leaves with less than half in view has its value after the time of one count', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, { url: made.en.link } );
	const figure = valuesOf( page, '.cu149-link' );
	await expect.poll( () => running( figure ) ).toEqual( [ '0+' ] );
	await figure.evaluate( ( one ) => {
		const { top, height } = one.getBoundingClientRect();
		window.scrollBy( {
			top: top + height * 0.3 - window.innerHeight,
			behavior: 'instant',
		} );
	} );
	await page.waitForTimeout( 250 );
	await page.clock.runFor( DURATION - 100 );
	expect( await running( figure ) ).toEqual( [ '0+' ] );
	await page.clock.runFor( 100 );
	expect( await running( figure ) ).toEqual( [ null ] );
	await context.close();
} );

test( 'a figure passed on the way to the end of the page is never left at zero', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, {
		url: made.en.link,
		isMoving: true,
	} );
	const band = valuesOf( page, '.cu149-band' );
	await expect.poll( () => running( band ) ).toEqual( FIRST.en );
	await page.keyboard.press( 'End' );
	const last = valuesOf( page, '.cu149-last' );
	await expect( last ).toBeInViewport();
	await expect.poll( () => running( last ) ).toEqual( [ null ] );

	await band.first().scrollIntoViewIfNeeded();
	await expect
		.poll( () => running( band ) )
		.toEqual( [ null, null, null, null ] );
	await context.close();
} );

test( 'a figure in a tab, an answer, a dialog or a slide counts when it is really seen', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, { url: made.places.link } );
	const inTab = page.locator( '#two [data-corex-count-up]' );
	const inAnswer = page.locator( '.corex-accordion [data-corex-count-up]' );
	const inDialog = page.locator( 'dialog [data-corex-count-up]' );
	const inSlide = page.locator(
		'.corex-carousel [data-corex-count-up] >> nth=1'
	);
	const all = [ inTab, inAnswer, inDialog, inSlide ];
	const wait = async () => {
		await page.waitForTimeout( 250 );
		await page.clock.runFor( 2 * DURATION );
	};
	for ( const figure of all ) {
		await expect.poll( () => running( figure ) ).toEqual( [ '0+' ] );
	}
	await inSlide.evaluate( ( one ) =>
		one
			.closest( '.corex-carousel' )
			.scrollIntoView( { block: 'center', behavior: 'instant' } )
	);
	await wait();
	expect( await running( inSlide ) ).toEqual( [ '0+' ] );

	const isCounting = async ( figure ) => {
		await page.waitForTimeout( 250 );
		await page.clock.runFor( 20 );
		await page.clock.runFor( DURATION / 4 );
		const [ number ] = await running( figure );
		await wait();

		return (
			Number.parseInt( number, 10 ) > 0 &&
			( await running( figure ) )[ 0 ] === null
		);
	};
	await inSlide.evaluate( ( one ) => {
		const row = one.closest( '.corex-carousel__viewport' );
		row.scrollTo( { left: row.scrollWidth, behavior: 'instant' } );
	} );
	expect( await isCounting( inSlide ) ).toBe( true );
	await page.getByRole( 'tab', { name: 'Two' } ).click();
	expect( await isCounting( inTab ) ).toBe( true );
	await page.locator( '.corex-accordion summary' ).click();
	expect( await isCounting( inAnswer ) ).toBe( true );
	await page.getByRole( 'button', { name: 'Open' } ).click();
	expect( await isCounting( inDialog ) ).toBe( true );
	await context.close();
} );

test( 'US4 criterion 2, FR-046: under reduced motion, and with scripts off, the values are shown at once', async ( {
	browser,
} ) => {
	for ( const more of [
		{ reducedMotion: 'reduce' },
		{ javaScriptEnabled: false },
	] ) {
		const { context, page } = await visit( browser, {
			url: made.en.link,
			isMoving: true,
			more,
		} );
		const figures = page.locator( '.cu149-band .corex-stat__value' );
		await expect( figures ).toHaveText( BAND.en );
		await expect(
			page.locator( '[data-corex-count-up] [aria-hidden]' )
		).toHaveCount( 0 );
		await context.close();
	}
} );

for ( const [ name, change ] of [
	[
		'reduced motion switched on',
		( page ) => page.emulateMedia( { reducedMotion: 'reduce' } ),
	],
	[ 'the page printed', ( page ) => page.pdf() ],
] ) {
	test( `FR-046: with ${ name } during the count every figure has its value`, async ( {
		browser,
	} ) => {
		const { context, page } = await visit( browser, { url: made.en.link } );
		const figures = valuesOf( page, '.cu149-band' );
		await bringIntoView( page, figures, FIRST.en );
		await page.clock.runFor( DURATION / 4 );
		expect( ( await running( figures ) )[ 0 ] ).toMatch( /^\d+\+$/ );
		await change( page );

		await expect(
			page.locator( '[data-corex-count-up] [aria-hidden]' )
		).toHaveCount( 0 );
		await context.close();
	} );
}

for ( const viewport of [ DESKTOP, PHONE ] ) {
	test( `FR-085: a client theme's duration, easing and threshold are the ones the count uses, at ${ viewport.width }px`, async ( {
		browser,
		baseURL,
	} ) => {
		const { context, page } = await visit( browser, {
			url: made.en.link,
			cookies: baseURL,
			child: CHILD,
			more: { viewport },
		} );
		const figure = valuesOf( page, '.cu149-band' ).first();
		await expect.poll( () => running( figure ) ).toEqual( [ '0+' ] );
		const show = async ( share ) => {
			await figure.evaluate( ( one, part ) => {
				const { top, height } = one.getBoundingClientRect();
				window.scrollBy( {
					top: top + height * part - window.innerHeight,
					behavior: 'instant',
				} );
			}, share );
			await page.waitForTimeout( 250 );
			await page.clock.runFor( 20 );
		};
		// Over half of it, which starts CoreX's own count, and not this theme's 0.9.
		await show( 0.7 );
		await page.clock.runFor( 200 );
		expect( await running( figure ) ).toEqual( [ '0+' ] );

		// A straight line of 2 seconds: half of the value at 1 second.
		await show( 1 );
		await page.clock.runFor( 1000 );
		const [ half ] = await running( figure );
		expect( Number.parseInt( half, 10 ) ).toBeGreaterThanOrEqual( 58 );
		expect( Number.parseInt( half, 10 ) ).toBeLessThanOrEqual( 64 );
		await page.clock.runFor( 900 );
		expect( await running( figure ) ).not.toEqual( [ null ] );
		await page.clock.runFor( 150 );
		expect( await running( figure ) ).toEqual( [ null ] );
		await context.close();
	} );
}

test( 'FR-081: a class on the block sets its own count, over the theme’s', async ( {
	browser,
} ) => {
	const { context, page } = await visit(
		browser,
		{ url: made.en.link },
		( opened ) =>
			opened.addInitScript( () =>
				document.addEventListener( 'readystatechange', () => {
					const sheet = document.createElement( 'style' );
					sheet.textContent =
						'.corex-stat { --corex-count-up-duration: 400ms; }';
					document.head.append( sheet );
				} )
			)
	);
	const figures = valuesOf( page, '.cu149-band' );
	await bringIntoView( page, figures, FIRST.en );
	await page.clock.runFor( 450 );
	expect( ( await running( figures ) )[ 0 ] ).toBeNull();
	await context.close();
} );

test( 'FR-040, FR-041a, FR-091: a page with no figure that counts loads no script for one, and only one with a figure that counts as it opens has it in the head', async ( {
	browser,
} ) => {
	for ( const [ entry, count, inHead ] of [
		[ made.off, 0, 0 ],
		[ made.en, 1, 0 ],
		[ made.open, 1, 1 ],
	] ) {
		const { context, page } = await visit( browser, { url: entry.link } );
		await expect(
			page.locator( 'script[defer][src*="/build/count-up.js"]' )
		).toHaveCount( count );
		await expect(
			page.locator( 'head script[src*="/build/count-up.js"]' )
		).toHaveCount( inHead );
		await context.close();
	}
} );

test( 'FR-040, FR-092: the setting is in the side panel, off, and the canvas shows the value and never counts', async ( {
	page,
} ) => {
	await page.setViewportSize( DESKTOP );
	await page.goto( `/wp-admin/post.php?post=${ made.draft.id }&action=edit` );
	const canvas = page.frameLocator( 'iframe[name="editor-canvas"]' );
	const value = canvas.locator( '.corex-stat__value' );
	await expect( value ).toBeVisible( { timeout: 45_000 } );
	await page.evaluate( () => {
		const { dispatch } = window.wp.data;
		dispatch( 'core/preferences' ).set(
			'core/edit-post',
			'welcomeGuide',
			false
		);
		dispatch( 'core/edit-post' ).openGeneralSidebar( 'edit-post/block' );
	} );
	await value.click();
	const settings = page.getByRole( 'region', { name: 'Editor settings' } );
	const toggle = settings.getByLabel( 'Count up' );
	const onOpening = settings.getByLabel( 'Also when the page opens' );

	await expect( toggle ).not.toBeChecked();
	await expect( onOpening ).toHaveCount( 0 );
	await toggle.click();
	await expect( toggle ).toBeChecked();
	await expect( value ).toHaveAttribute( 'data-corex-count-up', '' );
	await expect( value ).toHaveText( '120+' );
	await expect( value.locator( '[aria-hidden]' ) ).toHaveCount( 0 );
	expect(
		await page.evaluate( () =>
			window.wp.data.select( 'core/editor' ).getEditedPostContent()
		)
	).toContain( '"countUp":true' );

	await expect( onOpening ).not.toBeChecked();
	await onOpening.click();
	await expect( onOpening ).toBeChecked();
	await expect( value ).toHaveAttribute( 'data-corex-count-up', 'always' );
	await expect( value.locator( '[aria-hidden]' ) ).toHaveCount( 0 );
	expect(
		await page.evaluate( () =>
			window.wp.data.select( 'core/editor' ).getEditedPostContent()
		)
	).toContain( '"countUpAlways":true' );
} );
