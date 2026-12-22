/**
 * Spec 136, slice 9a (User Story 7; FR-050 to FR-054 and FR-057; designs D-3 and D-3a): the hero's layouts, its
 * second action, its scrim, its picture and its slot, as a browser draws them.
 *
 * One published page holds a hero for each way to set it, over a picture that is all white, the hardest to read on;
 * another holds the same in Arabic; a third the hard cases, a group that chose colours and words that do not fit. A
 * draft holds an old hero and another new ones, for the editor. The spec makes them and removes them. That a hero
 * with no new setting is drawn as before is `HeroTest.php`'s. ENVIRONMENT-GATED: needs the site at COREX_BASE_URL.
 */
const { test, expect } = require( '@playwright/test' );

const { STORAGE_STATE } = require( './global-setup' );
const { MODES, settle, showDarkVariation } = require( './theme-colours' );

const VISITOR = { cookies: [], origins: [] };
const DESKTOP = { width: 1280, height: 800 };
const PHONE = { width: 375, height: 812 };

/** Design D-3, in pixels, at each width. */
const D3 = {
	1280: { above: 96, title: 64, lead: 22, frame: [ 576, 432 ] },
	375: { above: 64, title: 40, lead: 18, frame: [ 327, 245 ] },
};
const SCRIMS = { light: '0.75', medium: '0.82', strong: '0.9' };

const WORDS = {
	en: {
		eyebrow: 'Now open source',
		title: 'Build sites that last',
		subtitle: 'A framework for WordPress, edited where it stands.',
		ctaText: 'Start a project',
		secondText: 'See our work',
	},
	ar: {
		eyebrow: 'مفتوح المصدر الآن',
		title: 'ابنِ مواقع تدوم طويلًا',
		subtitle: 'إطار عمل لووردبريس تحرره في مكانه.',
		ctaText: 'ابدأ مشروعًا',
		secondText: 'شاهد أعمالنا',
	},
};
const LINKS = { ctaUrl: '/start/', secondUrl: '/work/' };
const LONG =
	'Donaudampfschifffahrtselektrizitaetenhauptbetriebswerkbauunterbeamten';

const comment = ( name, attributes ) =>
	`wp:${ name }${ attributes ? ` ${ JSON.stringify( attributes ) }` : '' }`;
const block = ( name, attributes, inner ) =>
	`<!-- ${ comment( name, attributes ) } -->${ inner }<!-- /wp:${ name } -->`;
const hero = ( attributes, inner = '' ) =>
	inner
		? block( 'corex/hero', attributes, inner )
		: `<!-- ${ comment( 'corex/hero', attributes ) } /-->`;
const SCENE =
	block( 'heading', null, '<h2 class="wp-block-heading">A scene</h2>' ) +
	block( 'paragraph', null, '<p><a href="/">A link</a></p>' );

// A dark group that chose white for its headings and its links.
const coloured = ( inner ) => {
	const color = { text: 'var:preset|color|white' };

	return block(
		'group',
		{
			backgroundColor: 'ink',
			style: { elements: { heading: { color }, link: { color } } },
		},
		`<div class="wp-block-group has-ink-background-color has-background has-link-color">${ inner }</div>`
	);
};

/**
 * A hero for each layout and scrim, by its class.
 *
 * @param {Object} words Its words.
 * @param {Object} image A picture of the library.
 * @return {string} The page's content.
 */
function layoutsOf( words, image ) {
	const set = ( className, more ) =>
		hero( {
			...words,
			...LINKS,
			className,
			align: 'full',
			secondStyle: 'link',
			image,
			...more,
		} );

	return [
		set( 'hx-plain', { image: {}, secondStyle: 'outline' } ),
		...Object.keys( SCRIMS ).map( ( scrim ) =>
			set( `hx-${ scrim }`, {
				scrim,
				textAlign: 'start',
				secondStyle: scrim === 'light' ? 'outline' : 'link',
			} )
		),
		set( 'hx-centred', { scrim: 'medium' } ),
		set( 'hx-split', { layout: 'split' } ),
	].join( '' );
}

/**
 * Words that do not fit, a group that chose colours, and blocks in the slot.
 *
 * @param {Object} image A picture of the library.
 * @return {string} The page's content.
 */
function hardOf( image ) {
	const long = {
		eyebrow: LONG,
		title: `${ LONG } and more`,
		subtitle: LONG,
		ctaText: `Start a project with the whole team ${ LONG }`,
		secondText: `See all of our work from the last year ${ LONG }`,
		...LINKS,
		image,
	};
	const words = { ...WORDS.en, ...LINKS, secondStyle: 'link' };

	return [
		hero( {
			...long,
			className: 'hx-long',
			secondStyle: 'outline',
			scrim: 'light',
		} ),
		hero( {
			...long,
			className: 'hx-long-split',
			secondStyle: 'link',
			layout: 'split',
		} ),
		coloured(
			hero( { ...words, className: 'hx-coloured' } ) +
				hero( { ...words, className: 'hx-coloured-slot' }, SCENE )
		),
		hero(
			{
				...words,
				className: 'hx-slot',
				scrim: 'light',
				image,
				align: 'wide',
			},
			SCENE
		),
		...[ undefined, 'wide' ].map( ( align ) =>
			hero( {
				...words,
				className: 'hx-words',
				secondStyle: 'outline',
				align,
			} )
		),
	].join( '' );
}

async function adminSession( browser ) {
	const context = await browser.newContext( { storageState: STORAGE_STATE } );
	const page = await context.newPage();
	await page.goto( '/wp-admin/' );
	const { nonce, root } = await page.evaluate( () => window.wpApiSettings );
	const headers = { 'X-WP-Nonce': nonce };
	// WordPress's own address for a route: `/wp-json/` or, under plain permalinks, `?rest_route=`.
	const route = ( path, query = '' ) =>
		`${ root }${ path }${ query && ( root.includes( '?' ) ? '&' : '?' ) }${ query }`;

	return { context, page, headers, route };
}

/**
 * A visitor's page.
 *
 * @param {import('@playwright/test').Browser} browser          The browser.
 * @param {Object}                             options
 * @param {string}                             options.url      The page.
 * @param {string|false}                       [options.arabic] The site, when the request is in Arabic.
 * @param {boolean}                            [options.isDark] Whether the theme is in its dark style.
 * @param {Object}                             [options.more]   What else the browser is told.
 * @return {Promise<{context: import('@playwright/test').BrowserContext, page: import('@playwright/test').Page}>} The page, loaded.
 */
async function visit( browser, { url, arabic, isDark, more } ) {
	const context = await browser.newContext( {
		storageState: VISITOR,
		viewport: DESKTOP,
		reducedMotion: 'reduce',
		...more,
	} );
	if ( arabic ) {
		await context.addCookies( [
			{ name: 'corex_e2e_locale', value: 'ar', url: arabic },
		] );
	}
	const page = await context.newPage();
	await page.goto( url );
	if ( isDark ) {
		await showDarkVariation( page );
	}
	await page.evaluate( () => document.fonts.ready );

	return { context, page };
}

/**
 * A hero and its parts.
 *
 * @param {import('@playwright/test').Page|import('@playwright/test').FrameLocator} page      The page, or the editor's canvas.
 * @param {string}                                                                  className A class of the hero's.
 * @return {Object<string, import('@playwright/test').Locator>} The hero as `root`, and each part by its name.
 */
function partsOf( page, className ) {
	const root = page.locator( `.corex-hero.${ className }` );
	const names =
		'inner eyebrow title subtitle slot actions cta second link media scrim';

	return {
		root,
		...Object.fromEntries(
			names
				.split( ' ' )
				.map( ( name ) => [
					name,
					root.locator( `.corex-hero__${ name }` ),
				] )
		),
	};
}

const css = ( locator, name, pseudo = null ) =>
	locator.evaluate(
		( element, [ property, part ] ) =>
			window
				.getComputedStyle( element, part )
				.getPropertyValue( property ),
		[ name, pseudo ]
	);

// `color-mix()` is read as `color(srgb …)`, whose channels go from 0 to 1.
const channels = ( colour ) =>
	colour
		.match( /[\d.]+/g )
		.slice( 0, 3 )
		.map( ( channel ) =>
			colour.startsWith( 'color(' ) ? channel * 255 : Number( channel )
		);

/**
 * How far two colours stand apart (WCAG 2.2, 1.4.3).
 *
 * @param {Array<number>} one   Its channels.
 * @param {Array<number>} other Its channels.
 * @return {number} The contrast ratio.
 */
function contrast( one, other ) {
	const [ darker, lighter ] = [ one, other ]
		.map( ( colour ) => {
			const [ red, green, blue ] = colour
				.map( ( channel ) => channel / 255 )
				.map( ( channel ) =>
					channel <= 0.04045
						? channel / 12.92
						: ( ( channel + 0.055 ) / 1.055 ) ** 2.4
				);

			return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
		} )
		.sort( ( a, b ) => a - b );

	return ( lighter + 0.05 ) / ( darker + 0.05 );
}

/**
 * How far an element's text stands from its own ground.
 *
 * @param {import('@playwright/test').Locator} locator The element.
 * @return {Promise<number>} The contrast ratio.
 */
const onItsGround = async ( locator ) =>
	contrast(
		channels( await css( locator, 'color' ) ),
		channels( await css( locator, 'background-color' ) )
	);

/**
 * The white picture as it shows through a hero's scrim.
 *
 * @param {import('@playwright/test').Locator} scrim The scrim.
 * @return {Promise<Array<number>>} Its channels.
 */
async function groundUnder( scrim ) {
	const strength = Number( await css( scrim, 'opacity' ) );

	return channels( await css( scrim, 'background-color' ) ).map(
		( channel ) => channel * strength + 255 * ( 1 - strength )
	);
}

/**
 * Puts the keyboard's focus on an action and reads its ring: 2px, 2px away.
 *
 * @param {import('@playwright/test').Page}    page   The page.
 * @param {import('@playwright/test').Locator} action A link.
 * @return {Promise<Array<number>>} The channels of its colour.
 */
async function ringOf( page, action ) {
	await page.keyboard.press( 'Tab' );
	await action.focus();
	await expect( action ).toHaveCSS( 'outline-style', 'solid' );
	await expect( action ).toHaveCSS( 'outline-width', '2px' );
	await expect( action ).toHaveCSS( 'outline-offset', '2px' );

	return channels( await css( action, 'outline-color' ) );
}

/**
 * Opens a page in the editor and waits for its first hero.
 *
 * @param {import('@playwright/test').Page} page The admin's page.
 * @param {number}                          id   The page's id.
 * @return {Promise<import('@playwright/test').FrameLocator>} The editor's canvas.
 */
async function openInEditor( page, id ) {
	await page.setViewportSize( DESKTOP );
	await page.goto( `/wp-admin/post.php?post=${ id }&action=edit` );
	const canvas = page.frameLocator( 'iframe[name="editor-canvas"]' );
	await expect( canvas.locator( '.corex-hero' ).first() ).toBeVisible( {
		timeout: 45_000,
	} );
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

const attributeOf = ( page, index, name ) =>
	page.evaluate(
		( [ at, key ] ) =>
			String(
				window.wp.data.select( 'core/block-editor' ).getBlocks()[ at ]
					.attributes[ key ] ?? ''
			).replace( /\u00a0|&nbsp;/g, ' ' ),
		[ index, name ]
	);

const made = {};
let picture;

test.beforeAll( async ( { browser } ) => {
	// A picture and five pages, on a site that may answer slowly.
	test.setTimeout( 180_000 );
	const { context, page, headers, route } = await adminSession( browser );
	const white = await context.newPage();
	await white.setViewportSize( { width: 1600, height: 900 } );
	await white.setContent( '<body style="background: white"></body>' );
	picture = await (
		await page.request.post( route( 'wp/v2/media' ), {
			headers: {
				...headers,
				'Content-Type': 'image/jpeg',
				'Content-Disposition': 'attachment; filename="hx136-white.jpg"',
			},
			data: await white.screenshot( { type: 'jpeg' } ),
		} )
	).json();
	const image = { id: picture.id, url: picture.source_url, alt: 'A wall' };
	const create = async ( title, status, content ) =>
		(
			await page.request.post( route( 'wp/v2/pages' ), {
				headers,
				data: { title, status, content },
			} )
		).json();
	made.en = await create( 'hx136', 'publish', layoutsOf( WORDS.en, image ) );
	made.ar = await create(
		'hx136-ar',
		'publish',
		layoutsOf( WORDS.ar, image )
	);
	made.hard = await create( 'hx136-hard', 'publish', hardOf( image ) );
	made.old = await create(
		'hx136 old',
		'draft',
		hero( {
			title: 'An old hero',
			ctaText: 'Go',
			ctaUrl: '/a/',
			image,
		} ) + hero( { title: 'Only a title' } )
	);
	made.scrim = await create(
		'hx136 scrim',
		'draft',
		hero( { title: 'T', scrim: 'light', image } )
	);
	made.fresh = await create(
		'hx136 new',
		'draft',
		hero( { title: 'T', secondStyle: 'outline' } ) +
			hero( {
				title: 'T',
				ctaText: 'اقرأ',
				secondText: 'اقرأ',
				secondStyle: 'link',
				layout: 'split',
			} )
	);
	await context.close();
} );

test.afterAll( async ( { browser } ) => {
	test.setTimeout( 180_000 );
	const { context, page, headers, route } = await adminSession( browser );
	const remove = ( path ) =>
		page.request.delete( route( path, 'force=true' ), { headers } );
	for ( const entry of Object.values( made ) ) {
		if ( entry?.id ) {
			await remove( `wp/v2/pages/${ entry.id }` );
		}
	}
	if ( picture?.id ) {
		await remove( `wp/v2/media/${ picture.id }` );
	}
	await context.close();
} );

for ( const viewport of [ DESKTOP, PHONE ] ) {
	const { width } = viewport;
	const d3 = D3[ width ];

	for ( const language of [ 'en', 'ar' ] ) {
		const isArabic = language === 'ar';

		test( `FR-050, FR-051, D-3: the sizes and gaps of each layout, at ${ width }px, ${ language }`, async ( {
			browser,
			baseURL,
		} ) => {
			const { context, page } = await visit( browser, {
				url: made[ language ].link,
				arabic: isArabic && baseURL,
				more: { viewport },
			} );
			// How far a box is from the start of the line.
			const fromStart = ( box ) =>
				isArabic ? width - box.x - box.width : box.x;

			for ( const name of [ 'hx-plain', 'hx-light', 'hx-split' ] ) {
				const parts = partsOf( page, name );
				const boxes = await Promise.all(
					[ 'eyebrow', 'title', 'subtitle', 'actions' ].map(
						( part ) => parts[ part ].boundingBox()
					)
				);
				boxes
					.slice( 1 )
					.forEach( ( box, index ) =>
						expect(
							box.y - boxes[ index ].y - boxes[ index ].height
						).toBeCloseTo( 24, 0 )
					);

				await expect( parts.eyebrow ).toHaveCSS(
					'font-size',
					isArabic ? '14px' : '12px'
				);
				await expect( parts.eyebrow ).toHaveCSS(
					'text-transform',
					isArabic ? 'none' : 'uppercase'
				);
				const [ size, line, spacing ] = (
					await Promise.all(
						[ 'font-size', 'line-height', 'letter-spacing' ].map(
							( property ) => css( parts.title, property )
						)
					)
				).map( ( length ) => parseFloat( length ) || 0 );
				expect( Math.round( size ) ).toBe( d3.title );
				expect(
					Math.round(
						parseFloat( await css( parts.subtitle, 'font-size' ) )
					)
				).toBe( d3.lead );
				expect( line / size ).toBeCloseTo( isArabic ? 1.3 : 1.2, 2 );
				expect( spacing / size ).toBeCloseTo( isArabic ? 0 : -0.03, 3 );

				const cta = await parts.cta.boundingBox();
				expect( cta.height ).toBe( 56 );
				// Text at the start stands where the page's wide width starts.
				if ( name !== 'hx-plain' ) {
					expect( fromStart( cta ) ).toBeCloseTo(
						Math.max( 24, ( width - 1200 ) / 2 ),
						0
					);
				}
				if ( name !== 'hx-split' ) {
					const root = await parts.root.boundingBox();
					expect( boxes[ 0 ].y - root.y ).toBeCloseTo( d3.above, 0 );
					expect( ( await parts.inner.boundingBox() ).width ).toBe(
						Math.min( 832, width - 48 )
					);
				}
			}

			const { link, media, inner } = partsOf( page, 'hx-split' );
			// The text link: 44px tall, its arrow the way the line runs.
			expect( ( await link.boundingBox() ).height ).toBe( 44 );
			expect( await css( link, 'transform', '::after' ) ).toBe(
				isArabic ? 'matrix(-1, 0, 0, 1, 0, 0)' : 'none'
			);

			// The frame: 48px beyond the text, or under it.
			const frame = await media.boundingBox();
			const text = await inner.boundingBox();
			expect( frame.width ).toBeCloseTo( d3.frame[ 0 ], 0 );
			expect( Math.round( frame.height ) ).toBe( d3.frame[ 1 ] );
			expect(
				width === PHONE.width
					? frame.y - text.y - text.height
					: fromStart( frame ) - fromStart( text ) - text.width
			).toBeCloseTo( 48, 0 );
			await context.close();
		} );
	}
}

test( 'D-3: Split stands side by side from 928px, and folds under it', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, { url: made.en.link } );
	const { media, inner } = partsOf( page, 'hx-split' );

	for ( const [ width, isBeside ] of [
		[ 927, false ],
		[ 928, true ],
	] ) {
		await page.setViewportSize( { width, height: 800 } );
		const frame = await media.boundingBox();
		const text = await inner.boundingBox();
		expect( frame.x >= text.x + text.width ).toBe( isBeside );
	}
	await context.close();
} );

for ( const isDark of [ false, true ] ) {
	test( `FR-054, US-BLK-06 criterion 4: over a white picture the words, the actions and the focus ring are read under every scrim, ${
		isDark ? 'dark' : 'light'
	}`, async ( { browser } ) => {
		const { context, page } = await visit( browser, {
			url: made.en.link,
			isDark,
		} );
		await settle( page );

		for ( const [ scrim, strength ] of Object.entries( SCRIMS ) ) {
			const parts = partsOf( page, `hx-${ scrim }` );
			const second = scrim === 'light' ? 'second' : 'link';
			await expect( parts.scrim ).toHaveCSS( 'opacity', strength );
			const ground = await groundUnder( parts.scrim );
			const against = async ( part, property ) =>
				contrast(
					channels( await css( parts[ part ], property ) ),
					ground
				);

			for ( const part of [ 'eyebrow', 'title', 'subtitle' ] ) {
				expect(
					await against( part, 'color' ),
					`${ part } under ${ scrim }`
				).toBeGreaterThanOrEqual( 4.5 );
			}
			expect(
				await against( 'cta', 'background-color' )
			).toBeGreaterThanOrEqual( 3 );
			// The outline button is read on a ground of its own.
			expect(
				second === 'link'
					? await against( 'link', 'color' )
					: await onItsGround( parts.second )
			).toBeGreaterThanOrEqual( 4.5 );
			for ( const part of [ 'cta', second ] ) {
				expect(
					contrast( await ringOf( page, parts[ part ] ), ground ),
					`the ring of ${ part } under ${ scrim }`
				).toBeGreaterThanOrEqual( 3 );
			}
		}
		await context.close();
	} );
}

test( 'FR-052, FR-053, US-BLK-14: one picture of a page has the priority and is loaded with it; the others are lazy', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, { url: made.en.link } );
	const read = await page
		.locator( '.corex-hero img' )
		.evaluateAll( ( images ) =>
			images.map( ( image ) => [
				image.getAttribute( 'fetchpriority' ),
				image.getAttribute( 'loading' ),
				image.getAttribute( 'sizes' ),
				image.getAttribute( 'width' ),
				/ 300w/.test( image.srcset ),
			] )
		);
	const behind = 'max(100vw, 134vh)';
	const beside = '(min-width: 928px) 768px, 134vw';

	expect( read ).toEqual( [
		[ 'high', null, behind, '1600', true ],
		...[ behind, behind, behind, beside ].map( ( sizes ) => [
			null,
			'lazy',
			sizes,
			'1600',
			true,
		] ),
	] );
	await expect( page.locator( 'img[fetchpriority="high"]' ) ).toHaveCount(
		1
	);
	await context.close();
} );

test( 'FR-053: each entry of a REST answer has a first picture', async ( {
	browser,
} ) => {
	const { context, page, headers, route } = await adminSession( browser );
	const entries = await (
		await page.request.get(
			route(
				'wp/v2/pages',
				`include=${ made.en.id },${ made.ar.id }&_fields=content`
			),
			{ headers }
		)
	).json();

	expect(
		entries.map(
			( { content } ) =>
				content.rendered.match( /fetchpriority="high"/g )?.length
		)
	).toEqual( [ 1, 1 ] );
	await context.close();
} );

test( 'D-3: the padding of a hero and of its actions is whole at 1280px, 375px and 320px, at any width of the hero', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, { url: made.hard.link } );

	for ( const width of [ 1280, 375, 320 ] ) {
		await page.setViewportSize( { width, height: 800 } );
		const read = await page
			.locator( '.hx-words' )
			.evaluateAll( ( heroes ) =>
				heroes.flatMap( ( element ) =>
					[
						element,
						element.querySelector( '.corex-hero__cta' ),
						element.querySelector( '.corex-hero__second' ),
					].map(
						( part ) =>
							window.getComputedStyle( part ).paddingInlineStart
					)
				)
			);
		expect( read, `${ width }px` ).toEqual( [
			'24px',
			'32px',
			'32px',
			'24px',
			'32px',
			'32px',
		] );
	}
	await context.close();
} );

test( 'with text at 200% at 375px no short word of a title or an action breaks, at any width of the hero', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, {
		url: made.hard.link,
		more: { viewport: PHONE },
	} );
	await page.addStyleTag( { content: 'html { font-size: 200%; }' } );

	const broken = await page
		.locator( '.hx-words' )
		.locator( '.corex-hero__title, .corex-hero__cta, .corex-hero__second' )
		.evaluateAll( ( elements ) =>
			elements.flatMap( ( element ) => {
				const text = element.firstChild;
				const range = document.createRange();

				return [ ...text.data.matchAll( /\S+/g ) ]
					.filter( ( { 0: word, index } ) => {
						range.setStart( text, index );
						range.setEnd( text, index + word.length );

						return range.getClientRects().length > 1;
					} )
					.map( ( [ word ] ) => word );
			} )
		);
	expect( broken ).toEqual( [] );
	await context.close();
} );

test( 'FR-050: in a hero read right to left the letters of the label and the title are not spaced, whatever the page’s language', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, { url: made.en.link } );
	const { root, eyebrow, title } = partsOf( page, 'hx-plain' );
	await root.evaluate( ( element ) => element.setAttribute( 'dir', 'rtl' ) );

	for ( const part of [ eyebrow, title ] ) {
		expect( parseFloat( await css( part, 'letter-spacing' ) ) || 0 ).toBe(
			0
		);
	}
	await context.close();
} );

for ( const name of [ 'hx-centred', 'hx-split' ] ) {
	test( `US7 criterion 7, SC-005: nothing moves when the picture of ${ name } arrives late`, async ( {
		browser,
	} ) => {
		const context = await browser.newContext( {
			storageState: VISITOR,
			viewport: DESKTOP,
		} );
		const page = await context.newPage();
		let release;
		const held = new Promise( ( resolve ) => {
			release = resolve;
		} );
		await page.route( /hx136-white/, async ( route ) => {
			await held;
			await route.continue();
		} );
		await page.goto( made.en.link, { waitUntil: 'domcontentloaded' } );
		await page.evaluate( () => document.fonts.ready );
		const { root } = partsOf( page, name );
		await root.scrollIntoViewIfNeeded();
		await root.evaluate( ( element ) => {
			window.moved = 0;
			new window.PerformanceObserver( ( list ) =>
				list.getEntries().forEach( ( { value } ) => {
					window.moved += value;
				} )
			).observe( { type: 'layout-shift' } );

			return element.offsetHeight;
		} );
		const moved = async () => {
			await page.waitForTimeout( 400 );

			return page.evaluate( () => window.moved );
		};
		const image = root.locator( 'img' );
		expect(
			await image.evaluate( ( { naturalWidth } ) => naturalWidth )
		).toBe( 0 );

		release();
		await expect
			.poll( () =>
				image.evaluate( ( { naturalWidth } ) => naturalWidth )
			)
			.toBeGreaterThan( 0 );
		expect( await moved() ).toBe( 0 );

		// What does move is seen.
		await root.evaluate( ( element ) => {
			element.style.marginBlockStart = '200px';
		} );
		expect( await moved() ).toBeGreaterThan( 0 );
		await context.close();
	} );
}

for ( const [ width, scale ] of [
	[ 1280, 100 ],
	[ 375, 200 ],
	[ 320, 200 ],
] ) {
	test( `a word and labels that do not fit break inside the hero and its actions, at ${ width }px with text at ${ scale }%`, async ( {
		browser,
	} ) => {
		const { context, page } = await visit( browser, {
			url: made.hard.link,
			more: { viewport: { width, height: 800 } },
		} );
		await page.addStyleTag( {
			content: `html { font-size: ${ scale }%; }`,
		} );

		for ( const name of [ 'hx-long', 'hx-long-split', 'hx-slot' ] ) {
			// Every line of text, inside the action or the hero that holds it.
			const outside = await partsOf( page, name ).root.evaluate(
				( root ) => {
					const found = [];
					const range = document.createRange();
					const texts = document.createTreeWalker(
						root,
						window.NodeFilter.SHOW_TEXT
					);
					while ( texts.nextNode() ) {
						const text = texts.currentNode;
						const holder = (
							text.parentElement.closest( 'a[class]' ) ?? root
						).getBoundingClientRect();
						range.selectNodeContents( text );
						for ( const line of range.getClientRects() ) {
							if (
								line.left < holder.left - 0.5 ||
								line.right > holder.right + 0.5 ||
								line.top < holder.top - 0.5 ||
								line.bottom > holder.bottom + 0.5
							) {
								found.push( text.textContent );
							}
						}
					}

					return found;
				}
			);
			expect( outside, name ).toEqual( [] );
		}
		await context.close();
	} );
}

test( 'in a group that chose colours for its headings and links, a hero and its slot keep their own', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, { url: made.hard.link } );
	const { root, title, link } = partsOf( page, 'hx-coloured' );
	const { slot } = partsOf( page, 'hx-coloured-slot' );
	const ground = channels( await css( root, 'background-color' ) );
	await link.hover();

	for ( const [ name, locator ] of Object.entries( {
		title,
		'the link under the pointer': link,
		'a heading in the slot': slot.locator( 'h2' ),
		'a link in the slot': slot.locator( 'a' ),
	} ) ) {
		expect(
			contrast( channels( await css( locator, 'color' ) ), ground ),
			name
		).toBeGreaterThanOrEqual( 4.5 );
	}
	await expect( link ).toHaveCSS( 'text-decoration-line', 'underline' );
	await context.close();
} );

test( 'FR-057, D-3a: the slot is the text column, 24px from what is above and below, and is read under the scrim', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, { url: made.hard.link } );
	const { slot, eyebrow, actions, inner, scrim, title } = partsOf(
		page,
		'hx-slot'
	);
	const boxes = await Promise.all(
		[ eyebrow, slot.locator( 'h2' ), slot.locator( 'p' ), actions ].map(
			( locator ) => locator.boundingBox()
		)
	);

	await expect( title ).toHaveCount( 0 );
	expect( ( await slot.boundingBox() ).width ).toBe(
		( await inner.boundingBox() ).width
	);
	boxes
		.slice( 1 )
		.forEach( ( box, index ) =>
			expect(
				box.y - boxes[ index ].y - boxes[ index ].height
			).toBeCloseTo( 24, 0 )
		);
	const ground = await groundUnder( scrim );
	for ( const tag of [ 'h2', 'a' ] ) {
		expect(
			contrast(
				channels( await css( slot.locator( tag ), 'color' ) ),
				ground
			),
			tag
		).toBeGreaterThanOrEqual( 4.5 );
	}
	await context.close();
} );

test( 'on a theme with none of CoreX’s tokens and bands the words are read under a scrim, and the actions have a ground', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, { url: made.en.link } );
	await page.evaluate( () => {
		const names = [ ...document.styleSheets ]
			.flatMap( ( sheet ) => [ ...sheet.cssRules ] )
			.flatMap( ( rule ) => [ ...( rule.style ?? [] ) ] )
			.filter( ( name ) =>
				/^--(wp--(preset|custom)|corex)-/.test( name )
			);
		const none = document.createElement( 'style' );
		none.textContent = `* { ${ [ ...new Set( names ) ]
			.map( ( name ) => `${ name }: initial !important;` )
			.join( '' ) } }`;
		document.head.append( none );
		// Where the theme cannot draw the bands the renderer names none.
		document
			.querySelectorAll( '.corex-hero' )
			.forEach( ( root ) =>
				root.classList.remove( 'is-style-corex-band-dark' )
			);
	} );

	for ( const [ scrim, strength ] of Object.entries( SCRIMS ) ) {
		const parts = partsOf( page, `hx-${ scrim }` );
		await expect( parts.scrim ).toHaveCSS( 'opacity', strength );
		const ground = await groundUnder( parts.scrim );
		for ( const part of [ 'eyebrow', 'title', 'subtitle' ] ) {
			expect(
				contrast(
					channels( await css( parts[ part ], 'color' ) ),
					ground
				),
				part
			).toBeGreaterThanOrEqual( 4.5 );
		}
		expect(
			contrast( await ringOf( page, parts.cta ), ground )
		).toBeGreaterThanOrEqual( 3 );
	}
	for ( const action of [
		partsOf( page, 'hx-light' ).cta,
		partsOf( page, 'hx-light' ).second,
		partsOf( page, 'hx-plain' ).cta,
		partsOf( page, 'hx-plain' ).second,
	] ) {
		expect( await onItsGround( action ) ).toBeGreaterThanOrEqual( 4.5 );
	}
	// The main action does not look like the outline one: it stands out from the page.
	expect(
		contrast(
			channels(
				await css( partsOf( page, 'hx-plain' ).cta, 'background-color' )
			),
			[ 255, 255, 255 ]
		)
	).toBeGreaterThanOrEqual( 3 );
	await context.close();
} );

test( 'in forced colours the arrow, the edge of a button and the ring are drawn', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, {
		url: made.en.link,
		more: { forcedColors: 'active' },
	} );
	const { link, cta, root } = partsOf( page, 'hx-medium' );
	const ground = channels( await css( root, 'background-color' ) );

	for ( const [ name, colour ] of Object.entries( {
		arrow: channels( await css( link, 'background-color', '::after' ) ),
		edge: channels( await css( cta, 'border-top-color' ) ),
		ring: await ringOf( page, cta ),
	} ) ) {
		expect( contrast( colour, ground ), name ).toBeGreaterThanOrEqual( 3 );
	}
	await context.close();
} );

test( 'FR-057: an old hero opened in the editor is valid, is drawn as it was, and leaves the page as it was saved', async ( {
	page,
} ) => {
	const canvas = await openInEditor( page, made.old.id );
	await canvas.locator( '.corex-hero__title' ).first().click();

	expect(
		await page.evaluate( () =>
			window.wp.data
				.select( 'core/block-editor' )
				.getBlocks()
				.map( ( { isValid } ) => isValid )
		)
	).toEqual( [ true, true ] );
	expect( await isDirty( page ) ).toBe( false );
	await expect(
		canvas.locator( '.corex-hero--kit, .corex-hero__slot' )
	).toHaveCount( 0 );
} );

test( 'FR-050, FR-051, FR-054: the settings are in the side panel, and a picture with no scrim warns', async ( {
	page,
} ) => {
	const canvas = await openInEditor( page, made.old.id );
	await canvas.locator( '.corex-hero__title' ).first().click();
	await page.evaluate( () =>
		window.wp.data
			.dispatch( 'core/edit-post' )
			.openGeneralSidebar( 'edit-post/block' )
	);
	const panel = page.getByRole( 'region', { name: 'Editor settings' } );
	const warning = panel.locator( '.components-notice__content', {
		hasText: 'The text may not be readable over this picture. Add a scrim.',
	} );
	const first = canvas.locator( '.corex-hero' ).first();

	await expect( warning ).toBeVisible();
	await panel.getByLabel( 'Scrim' ).selectOption( 'light' );
	await expect( warning ).toHaveCount( 0 );
	const { scrim, title } = partsOf( canvas, 'is-style-corex-band-dark' );
	// The canvas has the band's sheet: the scrim and the words are the band's.
	await expect( scrim ).toHaveCSS(
		'background-color',
		MODES.default.custom.band
	);
	expect(
		contrast(
			channels( await css( title, 'color' ) ),
			await groundUnder( scrim )
		)
	).toBeGreaterThanOrEqual( 4.5 );

	await panel.getByLabel( 'Layout' ).selectOption( 'split' );
	await expect( first.locator( '.corex-hero__media img' ) ).toBeVisible();
	await expect( panel.getByLabel( 'Scrim' ) ).toHaveCount( 0 );
	await panel.getByLabel( 'Second action' ).selectOption( 'outline' );
	await expect( first.locator( '.corex-hero__second' ) ).toBeVisible();
	for ( const name of [ 'Button link', 'Second action link' ] ) {
		await expect(
			first
				.getByRole( 'group', { name, exact: true } )
				.getByRole( 'button' )
		).toBeVisible();
	}
} );

test( 'FR-054: a hero saved with a scrim is the dark band in the editor too', async ( {
	page,
} ) => {
	const canvas = await openInEditor( page, made.scrim.id );
	const { scrim, title } = partsOf( canvas, 'corex-hero--scrim' );

	await expect( scrim ).toHaveCSS(
		'background-color',
		MODES.default.custom.band
	);
	await expect( title ).toHaveCSS(
		'color',
		MODES.default.custom[ 'band-ink' ]
	);
	// So is the editor's button that sets an action's address.
	await expect(
		canvas
			.getByRole( 'group', { name: 'Button link' } )
			.getByRole( 'button' )
	).toHaveCSS( 'color', MODES.default.custom[ 'band-ink' ] );
} );

for ( const arabic of [ false, true ] ) {
	test( `FR-051: both labels are typed by the pointer and by the keyboard, empty or not, ${
		arabic ? 'in Arabic, right to left' : 'in English'
	}`, async ( { page, baseURL } ) => {
		if ( arabic ) {
			await page
				.context()
				.addCookies( [
					{ name: 'corex_e2e_locale', value: 'ar', url: baseURL },
				] );
		}
		const canvas = await openInEditor( page, made.fresh.id );

		for ( const [ index, part, name ] of [
			[ 0, 'cta', 'ctaText' ],
			[ 0, 'second', 'secondText' ],
			[ 1, 'cta', 'ctaText' ],
			[ 1, 'link', 'secondText' ],
		] ) {
			const label = () => attributeOf( page, index, name );
			const action = canvas
				.locator( '.corex-hero' )
				.nth( index )
				.locator( `.corex-hero__${ part }` );
			let typed = await label();

			// A press near either edge, and in the middle.
			for ( const share of [ 0.05, 0.5, 0.95 ] ) {
				await canvas.locator( '.wp-block-post-title' ).click();
				const { width, height } = await action.boundingBox();
				await action.click( {
					position: { x: width * share, y: height / 2 },
				} );
				await page.keyboard.press( 'End' );
				await page.keyboard.type( 'a b' );
				typed += 'a b';
				await expect.poll( label ).toBe( typed );
			}

			// Emptied, and typed again.
			for ( let left = typed.length; left > 0; left-- ) {
				await page.keyboard.press( 'Backspace' );
			}
			await expect.poll( label ).toBe( '' );
			await page.keyboard.type( 'c' );
			await expect.poll( label ).toBe( 'c' );
		}
	} );
}

test( 'FR-057: no block can go in the slot until a site names one; then an empty slot says so, and a block takes the title’s place', async ( {
	page,
} ) => {
	const canInsert = () =>
		page.evaluate( () => {
			const { getBlocks, canInsertBlockType } =
				window.wp.data.select( 'core/block-editor' );

			return [ 'core/heading', 'core/image' ].map( ( name ) =>
				canInsertBlockType( name, getBlocks()[ 0 ].clientId )
			);
		} );
	await openInEditor( page, made.fresh.id );
	expect( await canInsert() ).toEqual( [ false, false ] );

	// What the editor is told when a site's `register_block_type_args` filter names a block.
	await page.route( /\/post\.php/, async ( route ) => {
		const response = await route.fetch();
		const body = await response.text();

		return route.fulfill( {
			response,
			body: body.replace(
				/("corex\\?\/hero":\{.*?"allowedBlocks":)\[\]/,
				'$1["core/heading"]'
			),
		} );
	} );
	const canvas = await openInEditor( page, made.fresh.id );
	const first = canvas.locator( '.corex-hero' ).first();

	await expect(
		first.getByText(
			'You can put a block here in place of the headline and the text: Heading.'
		)
	).toBeVisible();
	await expect( first.locator( '.corex-hero__title' ) ).toBeVisible();
	expect( await canInsert() ).toEqual( [ true, false ] );
	expect( await isDirty( page ) ).toBe( false );

	await first
		.locator( '[data-corex-editor-only] .block-list-appender button' )
		.first()
		.click();
	const scene = first.locator( '.corex-hero__slot h2' );
	await expect( scene ).toBeVisible();
	await page.keyboard.type( 'A scene' );
	await expect( scene ).toHaveText( 'A scene' );
	await expect( first.locator( '.corex-hero__title' ) ).toHaveCount( 0 );
	expect(
		await page.evaluate( () =>
			window.wp.data.select( 'core/editor' ).getEditedPostContent()
		)
	).toMatch(
		/<!-- wp:corex\/hero \{[^\n]*\} -->\s*<!-- wp:heading -->\s*<h2 class="wp-block-heading">A scene<\/h2>/
	);
} );
