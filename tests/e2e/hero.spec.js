/**
 * Spec 136, slice 9 (User Story 7; FR-050 to FR-057; designs D-3 and D-3a): the hero's layouts, its second action,
 * its scrim, its picture, its video and its slot, as a browser draws them.
 *
 * One published page holds a hero for each way to set it, over a picture that is all white, the hardest to read on;
 * another holds the same in Arabic; a third the hard cases, a group that chose colours and words that do not fit. A
 * draft holds an old hero and another new ones, for the editor. The video's pages hold it behind the text and beside
 * it, in English and in Arabic, at full width and at the content's, and in a dialog, a tab and a carousel; its file is
 * two seconds of a test card (ffmpeg's `testsrc`), answered by the test at an address of no site. The spec makes the pages and removes them. That a hero
 * with no new setting is drawn as before is `HeroTest.php`'s. ENVIRONMENT-GATED: needs the site at COREX_BASE_URL.
 */
const fs = require( 'node:fs' );
const { join } = require( 'node:path' );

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

const LOOP = fs.readFileSync( join( __dirname, 'fixtures', 'hero-loop.webm' ) );
const FOOTAGE = 'https://video.example.test/loop.webm';
/** A poster with fewer pixels than the hero it covers, answered by the test. */
const SMALL_POSTER = 'https://video.example.test/poster.jpg';

/**
 * A video behind the text under a scrim, one with no scrim, and one beside the text.
 *
 * @param {Object} words   Their words.
 * @param {Object} image   Their poster.
 * @param {string} [align] Their width; the content's with none.
 * @return {string} The page's content.
 */
const videosOf = ( words, image, align ) =>
	[
		{ className: 'vx-scrim', scrim: 'light', textAlign: 'start' },
		{ className: 'vx-bare' },
		{ className: 'vx-split', layout: 'split' },
	]
		.map( ( set ) =>
			hero( {
				...words,
				...LINKS,
				align,
				secondStyle: 'outline',
				image,
				videoWebm: FOOTAGE,
				...set,
			} )
		)
		.join( '' );

/**
 * A hero with a video in a dialog, in the second of two tabs, in each of two slides, and in a brass band.
 *
 * @param {Object} image Their poster.
 * @return {string} The page's content.
 */
const heldOf = ( image ) => {
	const set = ( className, more ) =>
		hero( {
			title: 'T',
			className,
			image,
			videoWebm: FOOTAGE,
			...more,
		} );
	const brass = 'is-style-corex-band-brass';

	return [
		block( 'corex/modal', { label: 'Open' }, set( 'vx-dialog' ) ),
		block(
			'corex/tabs',
			null,
			block( 'corex/tab', { label: 'One', fragment: 'one' }, SCENE ) +
				block(
					'corex/tab',
					{ label: 'Two', fragment: 'two' },
					set( 'vx-tab' )
				)
		),
		block(
			'corex/carousel',
			{ perView: 1 },
			block( 'corex/slide', null, set( 'vx-first' ) ) +
				block( 'corex/slide', null, set( 'vx-second' ) )
		),
		block(
			'group',
			{ className: brass },
			`<div class="wp-block-group ${ brass }">${ set(
				'vx-brass'
			) }</div>`
		),
	].join( '' );
};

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
 * @param {(page: Object) => void}             [prepare]        Sets the page up before it is opened.
 * @return {Promise<{context: import('@playwright/test').BrowserContext, page: import('@playwright/test').Page}>} The page, loaded.
 */
async function visit( browser, { url, arabic, isDark, more }, prepare ) {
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
	await prepare?.( page );
	await page.goto( url );
	if ( isDark ) {
		await showDarkVariation( page );
	}
	await page.evaluate( () => document.fonts.ready );

	return { context, page };
}

// A fast connection, whatever the machine's is.
const onFastConnection = ( page ) =>
	page.addInitScript( () =>
		Object.defineProperty( window.navigator, 'connection', {
			value: { effectiveType: '4g', saveData: false },
		} )
	);

/**
 * Answers a request for the video, as a server that sends a part of a file.
 *
 * @param {import('@playwright/test').Route} route The request.
 */
const sendLoop = ( route ) => {
	const [ , from = 0 ] =
		/bytes=(\d+)-/.exec( route.request().headers().range ) ?? [];

	return route.fulfill( {
		status: 206,
		headers: {
			'content-type': 'video/webm',
			'accept-ranges': 'bytes',
			'content-range': `bytes ${ from }-${ LOOP.length - 1 }/${
				LOOP.length
			}`,
		},
		body: LOOP.subarray( Number( from ) ),
	} );
};

/**
 * A visitor's page that may move, and every request for the video.
 *
 * @param {import('@playwright/test').Browser} browser           The browser.
 * @param {Object}                             options           Those of `visit()`, and:
 * @param {Object}                             [options.more]    What else the browser is told.
 * @param {(page: Object) => void}             [options.prepare] Sets the page up before it is opened.
 * @param {(route: Object) => void}            [options.answer]  Answers a request for the video.
 * @return {Promise<{context: import('@playwright/test').BrowserContext, page: import('@playwright/test').Page, asked: Array<string>}>} The page, loaded, and the requests.
 */
async function visitVideo(
	browser,
	{ prepare = onFastConnection, answer = sendLoop, more, ...options }
) {
	const asked = [];
	const opened = await visit(
		browser,
		{ ...options, more: { reducedMotion: 'no-preference', ...more } },
		async ( page ) => {
			await page.route( FOOTAGE, ( route ) => {
				asked.push( route.request().url() );

				return answer( route );
			} );
			await prepare( page );
		}
	);

	return { ...opened, asked };
}

/**
 * A hero's video and its button.
 *
 * @param {import('@playwright/test').Page} page      The page.
 * @param {string}                          className A class of the hero's.
 */
const videoOf = ( page, className ) => {
	const { root } = partsOf( page, className );
	const video = root.locator( 'video' );

	return {
		root,
		video,
		button: root.locator( '.corex-play-pause' ),
		isPlaying: () => video.evaluate( ( { paused } ) => ! paused ),
	};
};

/**
 * Scrolls to a hero and waits until its video plays.
 *
 * @param {import('@playwright/test').Page} page      The page.
 * @param {string}                          className A class of the hero's.
 */
async function playingIn( page, className ) {
	const parts = videoOf( page, className );
	await parts.root.evaluate( ( element ) =>
		(
			element.querySelector( '.corex-hero__media' ) ?? element
		).scrollIntoView( {
			block: 'center',
		} )
	);
	await expect( parts.button ).toBeVisible();
	await expect.poll( parts.isPlaying ).toBe( true );

	return parts;
}

/**
 * Takes CoreX's tokens and bands out of a page, as on a theme with none of them.
 *
 * @param {import('@playwright/test').Page} page The page.
 */
const withoutTokens = ( page ) =>
	page.evaluate( () => {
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
let poster;
let smallPoster;

test.beforeAll( async ( { browser } ) => {
	// Two pictures and twelve pages, on a site that may answer slowly.
	test.setTimeout( 300_000 );
	const { context, page, headers, route } = await adminSession( browser );
	const canvas = await context.newPage();
	await canvas.setViewportSize( { width: 1600, height: 900 } );
	const upload = async ( name, background ) => {
		await canvas.setContent(
			`<body style="background: ${ background }"></body>`
		);

		return (
			await page.request.post( route( 'wp/v2/media' ), {
				headers: {
					...headers,
					'Content-Type': 'image/jpeg',
					'Content-Disposition': `attachment; filename="${ name }.jpg"`,
				},
				data: await canvas.screenshot( { type: 'jpeg' } ),
			} )
		).json();
	};
	picture = await upload( 'hx136-white', 'white' );
	// Enough in it to be a picture to the browser, which does not count a flat colour as the largest paint.
	poster = await upload(
		'hx136-poster',
		'repeating-conic-gradient(#e2c188 0 3deg, #5b616d 6deg 9deg)'
	);
	smallPoster = await canvas.screenshot( {
		type: 'jpeg',
		clip: { x: 400, y: 225, width: 640, height: 360 },
	} );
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
	const still = { id: poster.id, url: poster.source_url, alt: 'Rays' };
	for ( const language of [ 'en', 'ar' ] ) {
		made[ `${ language }Video` ] = await create(
			`hx136-video-${ language }`,
			'publish',
			videosOf( WORDS[ language ], still, 'full' )
		);
		made[ `${ language }Narrow` ] = await create(
			`hx136-narrow-${ language }`,
			'publish',
			videosOf( WORDS[ language ], still )
		);
	}
	made.small = await create(
		'hx136-small',
		'publish',
		videosOf( WORDS.en, { url: SMALL_POSTER, alt: 'Rays' }, 'full' )
	);
	made.held = await create( 'hx136-held', 'publish', heldOf( still ) );
	made.video = await create(
		'hx136 video',
		'draft',
		hero( {
			title: 'T',
			ctaText: 'Go',
			ctaUrl: '/a/',
			scrim: 'light',
			image: still,
			videoWebm: FOOTAGE,
		} )
	);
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
	for ( const media of [ picture, poster ] ) {
		if ( media?.id ) {
			await remove( `wp/v2/media/${ media.id }` );
		}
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
	await withoutTokens( page );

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

for ( const viewport of [ DESKTOP, PHONE ] ) {
	for ( const language of [ 'en', 'ar' ] ) {
		const isArabic = language === 'ar';

		test( `FR-055, D-3: the Pause button stands in its corner, clear of the actions, at ${ viewport.width }px, ${ language }`, async ( {
			browser,
			baseURL,
		} ) => {
			const { context, page } = await visitVideo( browser, {
				url: made[ `${ language }Video` ].link,
				arabic: isArabic && baseURL,
				more: { viewport },
			} );

			for ( const [ name, inset ] of [
				[ 'vx-scrim', 24 ],
				[ 'vx-bare', 24 ],
				[ 'vx-split', 12 ],
			] ) {
				const { button, root } = await playingIn( page, name );
				const { actions, media } = partsOf( page, name );
				const place = await (
					inset === 12 ? media : root
				).boundingBox();
				const box = await button.boundingBox();
				const above = await actions.boundingBox();

				expect( box.height ).toBe( 48 );
				expect( box.width ).toBeGreaterThanOrEqual( 95 );
				expect(
					place.y + place.height - box.y - box.height
				).toBeCloseTo( inset, 0 );
				expect(
					isArabic
						? box.x - place.x
						: place.x + place.width - box.x - box.width
				).toBeCloseTo( inset, 0 );
				if ( inset === 24 ) {
					expect( box.y - above.y - above.height ).toBeCloseTo(
						24,
						0
					);
					expect(
						place.y + place.height - above.y - above.height
					).toBeCloseTo( 96, 0 );
				}
				await expect( button ).toHaveText(
					isArabic ? 'إيقاف مؤقت' : 'Pause'
				);
				await expect( button ).toHaveAccessibleName(
					isArabic
						? 'إيقاف فيديو الخلفية مؤقتًا'
						: 'Pause background video'
				);

				await button.click();
				await expect( button ).toHaveAccessibleName(
					isArabic ? 'تشغيل فيديو الخلفية' : 'Play background video'
				);
				// The play mark points the way the line runs.
				expect(
					await css( button.locator( 'svg' ), 'transform' )
				).toBe( isArabic ? 'matrix(-1, 0, 0, 1, 0, 0)' : 'none' );
			}
			await context.close();
		} );
	}
}

for ( const isDark of [ false, true ] ) {
	test( `D-3: the Pause button is read on a ground of its own, whatever the footage, and its ring is seen, ${
		isDark ? 'dark' : 'light'
	}`, async ( { browser } ) => {
		const { context, page } = await visitVideo( browser, {
			url: made.enVideo.link,
			isDark,
		} );

		for ( const name of [ 'vx-scrim', 'vx-bare', 'vx-split' ] ) {
			const { button } = await playingIn( page, name );
			await page.mouse.move( 0, 0 );
			await settle( page );
			const own = channels( await css( button, 'background-color' ) );
			const ring = await ringOf( page, button );

			expect( await onItsGround( button ) ).toBeGreaterThanOrEqual( 4.5 );
			expect(
				contrast(
					channels( await css( button, 'border-top-color' ) ),
					own
				)
			).toBeGreaterThanOrEqual( 3 );
			expect( contrast( ring, own ) ).toBeGreaterThanOrEqual( 3 );
			if ( name === 'vx-scrim' ) {
				// Over a white frame, the hardest.
				expect(
					contrast(
						ring,
						await groundUnder( partsOf( page, name ).scrim )
					)
				).toBeGreaterThanOrEqual( 3 );
			}
		}
		await context.close();
	} );
}

for ( const [ name, { of, viewport } ] of Object.entries( {
	'at 1280px': { of: 'enVideo', viewport: DESKTOP },
	'at 375px': { of: 'enVideo', viewport: PHONE },
	// The browser counts such a poster as less than its size, and the video, were it counted, as more.
	'with a poster smaller than the hero': { of: 'small', viewport: DESKTOP },
} ) ) {
	test( `US7 criterion 13, SC-007: the poster is the largest paint, the video is asked for after the page has loaded, and nothing moves, ${ name }`, async ( {
		browser,
	} ) => {
		test.setTimeout( 180_000 );

		// The browser did not name the video each time that it could.
		for ( let load = 0; load < 4; load++ ) {
			const { context, page } = await visitVideo( browser, {
				url: made[ of ].link,
				more: { viewport },
				prepare: async ( opened ) => {
					await onFastConnection( opened );
					// A font of the theme's that comes late can move the words by itself, video or not.
					await opened.route( /\.woff2/, ( route ) =>
						route.abort()
					);
					await opened.route( SMALL_POSTER, ( route ) =>
						route.fulfill( {
							contentType: 'image/jpeg',
							body: smallPoster,
						} )
					);
					await opened.addInitScript( () => {
						window.largest = [];
						window.moved = 0;
						const watch = ( type, note ) =>
							new window.PerformanceObserver( ( list ) =>
								list.getEntries().forEach( note )
							).observe( { type, buffered: true } );
						watch( 'largest-contentful-paint', ( { element } ) =>
							window.largest.push( element.className )
						);
						watch( 'layout-shift', ( { value } ) => {
							window.moved += value;
						} );
					} );
				},
			} );
			const { video, isPlaying } = videoOf( page, 'vx-scrim' );
			await expect( video ).toHaveClass( /is-shown/ );
			await expect.poll( isPlaying ).toBe( true );
			// Long enough for a paint of the video to be reported.
			await page.waitForTimeout( 500 );

			const read = await page.evaluate(
				( address ) => ( {
					largest: window.largest.at( -1 ),
					moved: window.moved,
					wait:
						performance.getEntriesByName( address )[ 0 ].startTime -
						performance.getEntriesByType( 'navigation' )[ 0 ]
							.loadEventStart,
				} ),
				FOOTAGE
			);
			expect( read.largest ).toContain( 'corex-hero__bg' );
			expect( read.moved ).toBe( 0 );
			expect( read.wait ).toBeGreaterThanOrEqual( 0 );
			await context.close();
		}
	} );
}

const cdp = async ( page, method, params ) => {
	const session = await page.context().newCDPSession( page );
	await session.send( 'Network.enable' );
	await session.send( method, params );
};

for ( const [ name, how ] of Object.entries( {
	'reduced motion': { more: { reducedMotion: 'reduce' } },
	'Save-Data': {
		prepare: ( page ) =>
			cdp( page, 'Emulation.setDataSaverOverride', {
				dataSaverEnabled: true,
			} ),
	},
	'a slow phone connection': {
		more: { viewport: PHONE },
		prepare: ( page ) =>
			cdp( page, 'Network.emulateNetworkConditions', {
				offline: false,
				latency: 400,
				downloadThroughput: 50_000,
				uploadThroughput: 50_000,
				connectionType: 'cellular3g',
			} ),
	},
	'scripts off': { more: { javaScriptEnabled: false } },
} ) ) {
	test( `US7 criterion 13, FR-055: with ${ name } the video is never asked for; the poster stays, with no button`, async ( {
		browser,
	} ) => {
		test.setTimeout( 120_000 );
		const { context, page, asked } = await visitVideo( browser, {
			url: made.enVideo.link,
			...how,
		} );
		const { root } = videoOf( page, 'vx-split' );
		await page.waitForTimeout( 500 );
		await root.scrollIntoViewIfNeeded();
		await page.waitForTimeout( 500 );

		expect( asked ).toEqual( [] );
		await expect(
			page.locator( '.corex-hero :is(video, .corex-play-pause)' )
		).toHaveCount( 0 );
		await expect(
			partsOf( page, 'vx-scrim' ).root.locator( 'img' )
		).toBeVisible();
		await context.close();
	} );
}

test( 'US7 criterion 14: Pause and Play by the keyboard and by the pointer; the button is the last stop of the hero, and keeps the focus', async ( {
	browser,
} ) => {
	const { context, page } = await visitVideo( browser, {
		url: made.enVideo.link,
	} );
	const { button, video, isPlaying } = await playingIn( page, 'vx-scrim' );
	await partsOf( page, 'vx-scrim' ).second.focus();
	await page.keyboard.press( 'Tab' );
	await expect( button ).toBeFocused();

	await page.keyboard.press( 'Space' );
	await expect( button ).toHaveText( 'Play' );
	expect( await isPlaying() ).toBe( false );
	// Early in the loop, and slowly, so that its end does not come before it is read.
	await video.evaluate( ( element ) => {
		element.playbackRate = 0.1;
		element.currentTime = 0.5;
	} );

	await page.keyboard.press( 'Enter' );
	await expect( button ).toHaveText( 'Pause' );
	await expect( button ).toBeFocused();
	expect( await isPlaying() ).toBe( true );
	// It goes on from where it stood.
	expect(
		await video.evaluate( ( { currentTime } ) => currentTime )
	).toBeGreaterThanOrEqual( 0.5 );

	await button.click();
	expect( await isPlaying() ).toBe( false );
	// Another hero's video is its own.
	const other = await playingIn( page, 'vx-bare' );
	await expect( other.button ).toHaveText( 'Pause' );
	await context.close();
} );

test( 'FR-055: out of view the video is held, and plays on in view unless a person paused it', async ( {
	browser,
} ) => {
	const { context, page } = await visitVideo( browser, {
		url: made.enVideo.link,
	} );
	const { button, isPlaying } = await playingIn( page, 'vx-scrim' );
	const other = await playingIn( page, 'vx-split' );
	await expect.poll( isPlaying ).toBe( false );
	await expect( button ).toHaveText( 'Pause' );

	await playingIn( page, 'vx-scrim' );
	await button.click();
	await playingIn( page, 'vx-split' );
	await expect.poll( other.isPlaying ).toBe( true );
	await button.scrollIntoViewIfNeeded();
	await page.waitForTimeout( 300 );
	expect( await isPlaying() ).toBe( false );
	await context.close();
} );

test( 'FR-055, FR-038: in a dialog, a tab and a slide the video plays only while it is shown, and a person’s Pause stays', async ( {
	browser,
} ) => {
	const { context, page, asked } = await visitVideo( browser, {
		url: made.held.link,
	} );
	const dialog = videoOf( page, 'vx-dialog' );
	const open = page.locator( '.corex-modal__trigger' );
	await expect( dialog.video ).toHaveCount( 0 );

	await open.click();
	await expect( dialog.button ).toHaveText( 'Pause' );
	await page.keyboard.press( 'Escape' );
	await expect.poll( dialog.isPlaying ).toBe( false );
	await open.click();
	await expect.poll( dialog.isPlaying ).toBe( true );
	await expect( dialog.button ).toHaveText( 'Pause' );

	await dialog.button.click();
	await page.keyboard.press( 'Escape' );
	await open.click();
	await expect( dialog.button ).toHaveText( 'Play' );
	await page.waitForTimeout( 300 );
	expect( await dialog.isPlaying() ).toBe( false );
	await page.keyboard.press( 'Escape' );

	const tab = videoOf( page, 'vx-tab' );
	await expect( tab.video ).toHaveCount( 0 );
	await page.getByRole( 'tab', { name: 'Two' } ).click();
	await playingIn( page, 'vx-tab' );
	await page.getByRole( 'tab', { name: 'One' } ).click();
	await expect.poll( tab.isPlaying ).toBe( false );

	const first = await playingIn( page, 'vx-first' );
	await expect( videoOf( page, 'vx-second' ).video ).toHaveCount( 0 );
	await page.locator( '.corex-carousel__arrow' ).last().click();
	await expect
		.poll( () => videoOf( page, 'vx-second' ).video.count() )
		.toBe( 1 );
	await expect.poll( first.isPlaying ).toBe( false );
	expect( asked.length ).toBeGreaterThan( 0 );
	await context.close();
} );

test( 'FR-055, FR-038: in a dialog that a site fades out the video is held, and plays on however soon the dialog opens again', async ( {
	browser,
} ) => {
	const { context, page } = await visitVideo( browser, {
		url: made.held.link,
	} );
	await page.addStyleTag( {
		content: `.corex-modal { animation: none !important; transition: opacity 1s, display 1s allow-discrete, overlay 1s allow-discrete !important; }
			.corex-modal:not([open]) { opacity: 0; }`,
	} );
	const { root, button, isPlaying } = videoOf( page, 'vx-dialog' );
	const dialog = page.locator( 'dialog.corex-modal' );
	const open = () => dialog.evaluate( ( element ) => element.showModal() );
	// As a person does: the dialog has said that it closed before it can be opened again.
	const close = () =>
		dialog.evaluate(
			( element ) =>
				new Promise( ( resolve ) => {
					element.addEventListener( 'close', () => resolve(), {
						once: true,
					} );
					element.close();
				} )
		);
	await open();
	await expect.poll( () => button.count() ).toBe( 1 );
	await expect.poll( isPlaying ).toBe( true );

	// Opened again while it is still drawn, and once it has gone.
	for ( const isGone of [ false, true ] ) {
		await close();
		await expect.poll( isPlaying ).toBe( false );
		if ( isGone ) {
			await expect( root ).toBeHidden();
		} else {
			await expect( root ).toBeVisible();
		}
		await expect( button ).toHaveText( 'Pause' );
		await open();
		await expect.poll( isPlaying ).toBe( true );
		await expect( button ).toHaveText( 'Pause' );
	}

	await button.click();
	await close();
	await open();
	await page.waitForTimeout( 300 );
	expect( await isPlaying() ).toBe( false );
	await expect( button ).toHaveText( 'Play' );
	await context.close();
} );

test( 'reduced motion switched on while it plays: the poster alone; switched off: it plays on', async ( {
	browser,
} ) => {
	const { context, page } = await visitVideo( browser, {
		url: made.enVideo.link,
	} );
	const { button, video, isPlaying } = await playingIn( page, 'vx-scrim' );

	await button.focus();
	await page.emulateMedia( { reducedMotion: 'reduce' } );
	await expect( button ).toHaveCount( 0 );
	// The button had the focus: the hero has it now, and the next stop is after the hero.
	await expect( partsOf( page, 'vx-scrim' ).root ).toBeFocused();
	expect( ( await video.boundingBox() ).width ).toBe( 1 );
	expect( await isPlaying() ).toBe( false );

	await page.emulateMedia( { reducedMotion: 'no-preference' } );
	await expect( button ).toHaveText( 'Pause' );
	expect( ( await video.boundingBox() ).width ).toBe( DESKTOP.width );
	await context.close();
} );

for ( const [ name, answer ] of Object.entries( {
	'is not there': ( route ) => route.fulfill( { status: 404 } ),
	'is no video': ( route ) =>
		route.fulfill( { contentType: 'video/webm', body: 'words' } ),
} ) ) {
	test( `US7 edge case: a file that ${ name } leaves the poster, with no button`, async ( {
		browser,
	} ) => {
		const { context, page, asked } = await visitVideo( browser, {
			url: made.enVideo.link,
			answer,
		} );
		await expect.poll( () => asked.length ).toBeGreaterThan( 0 );
		await expect(
			page.locator( '.vx-scrim :is(video, .corex-play-pause)' )
		).toHaveCount( 0 );
		await expect( page.locator( '.vx-scrim img' ) ).toBeVisible();
		await context.close();
	} );
}

test( 'the button has a ground of its own in a brass band, and on a theme with none of CoreX’s tokens', async ( {
	browser,
} ) => {
	const brass = await visitVideo( browser, { url: made.held.link } );
	const inBand = await playingIn( brass.page, 'vx-brass' );
	expect( await css( inBand.button, 'background-color' ) ).toMatch(
		/^rgb\(/
	);
	expect( await onItsGround( inBand.button ) ).toBeGreaterThanOrEqual( 4.5 );
	await brass.context.close();

	const { context, page } = await visitVideo( browser, {
		url: made.enVideo.link,
	} );
	await withoutTokens( page );
	for ( const name of [ 'vx-scrim', 'vx-bare', 'vx-split' ] ) {
		const { button } = await playingIn( page, name );
		expect( await css( button, 'background-color' ) ).toMatch( /^rgb\(/ );
		expect( await onItsGround( button ) ).toBeGreaterThanOrEqual( 4.5 );
		expect( ( await button.boundingBox() ).height ).toBe( 48 );
		await ringOf( page, button );
	}

	// A theme with a light ground of that name and no bands.
	await page.addStyleTag( {
		content:
			'* { --wp--preset--color--surface-alt: #f4f1ea !important; } .corex-play-pause { transition: none !important; }',
	} );
	const { button } = await playingIn( page, 'vx-scrim' );
	const states = {
		rest: () => page.mouse.move( 0, 0 ),
		hover: () => button.hover(),
		'hover and focus': () => ringOf( page, button ),
		focus: () => page.mouse.move( 0, 0 ),
	};
	for ( const [ state, enter ] of Object.entries( states ) ) {
		await enter();
		const own = channels( await css( button, 'background-color' ) );
		expect( await onItsGround( button ), state ).toBeGreaterThanOrEqual(
			4.5
		);
		expect(
			contrast(
				channels( await css( button, 'border-top-color' ) ),
				own
			),
			state
		).toBeGreaterThanOrEqual( 3 );
	}
	await context.close();
} );

test( 'in forced colours the button’s edge, its mark and its ring are drawn', async ( {
	browser,
} ) => {
	const { context, page } = await visitVideo( browser, {
		url: made.enVideo.link,
		more: { forcedColors: 'active' },
	} );
	const { button } = await playingIn( page, 'vx-scrim' );
	const own = channels( await css( button, 'background-color' ) );

	for ( const [ name, colour ] of Object.entries( {
		edge: channels( await css( button, 'border-top-color' ) ),
		mark: channels( await css( button.locator( 'path' ), 'stroke' ) ),
		ring: await ringOf( page, button ),
	} ) ) {
		expect( contrast( colour, own ), name ).toBeGreaterThanOrEqual( 3 );
	}
	await context.close();
} );

/** The spacing steps of two themes: Twenty Twenty-Five, and one with less room still. */
const SCALES = {
	'Twenty Twenty-Five': {
		20: '10px',
		30: '20px',
		40: '30px',
		50: 'clamp(30px, 5vw, 50px)',
		60: 'clamp(30px, 7vw, 70px)',
		70: 'clamp(50px, 7vw, 90px)',
		80: 'clamp(70px, 10vw, 140px)',
	},
	'a tight theme': {
		20: '4px',
		25: '6px',
		30: '8px',
		40: '12px',
		50: '16px',
		60: '20px',
		70: '28px',
		80: '36px',
	},
};

for ( const [ theme, scale ] of Object.entries( SCALES ) ) {
	for ( const viewport of [ PHONE, DESKTOP ] ) {
		test( `on the spacing of ${ theme } the button is clear of the content, at ${ viewport.width }px`, async ( {
			browser,
		} ) => {
			const { context, page } = await visitVideo( browser, {
				url: made.enVideo.link,
				more: { viewport },
			} );
			await page.addStyleTag( {
				content: `* { ${ Object.entries( scale )
					.map(
						( [ step, length ] ) =>
							`--wp--preset--spacing--${ step }: ${ length } !important;`
					)
					.join( '' ) } }`,
			} );
			const step = parseFloat( scale[ 40 ] );

			for ( const text of [ '100%', '200%' ] ) {
				await page.addStyleTag( {
					content: `html { font-size: ${ text }; }`,
				} );
				for ( const name of [ 'vx-scrim', 'vx-bare' ] ) {
					const { button, root } = await playingIn( page, name );
					const { actions, subtitle } = partsOf( page, name );

					for ( const last of [ actions, subtitle ] ) {
						const box = await button.boundingBox();
						const place = await root.boundingBox();
						const above = await last.boundingBox();
						expect(
							place.y + place.height - box.y - box.height
						).toBeCloseTo( step, 0 );
						expect(
							box.y - above.y - above.height
						).toBeGreaterThanOrEqual( step - 0.5 );
						// Then the same with no actions.
						await actions.evaluate( ( element ) => {
							element.style.display = 'none';
						} );
					}
					await actions.evaluate( ( element ) => {
						element.style.display = '';
					} );
				}
			}
			await context.close();
		} );
	}
}

for ( const language of [ 'en', 'ar' ] ) {
	for ( const width of [ 375, 320 ] ) {
		test( `with text at 200% at ${ width }px the button is whole, inside its hero or its frame, and covers no action, ${ language }`, async ( {
			browser,
			baseURL,
		} ) => {
			test.setTimeout( 120_000 );
			for ( const entry of [ 'Video', 'Narrow' ] ) {
				const { context, page } = await visitVideo( browser, {
					url: made[ language + entry ].link,
					arabic: language === 'ar' && baseURL,
					more: { viewport: { ...PHONE, width } },
				} );
				await page.addStyleTag( {
					content: 'html { font-size: 200%; }',
				} );

				for ( const name of [ 'vx-scrim', 'vx-bare', 'vx-split' ] ) {
					const where = `${ entry } ${ name }`;
					const { button, root } = await playingIn( page, name );
					const { actions, media } = partsOf( page, name );
					const box = await button.boundingBox();
					const place = await (
						name === 'vx-split' ? media : root
					).boundingBox();
					const mark = await button.locator( 'svg' ).boundingBox();
					const words = await button.evaluate( ( element ) => {
						const range = document.createRange();
						range.selectNodeContents( element.lastChild );
						const {
							x,
							y,
							width: across,
							height,
						} = range.getBoundingClientRect();

						return { x, y, width: across, height };
					} );
					const above = await actions.boundingBox();

					for ( const [ inside, outside ] of [
						[ box, place ],
						[ mark, box ],
						[ words, box ],
					] ) {
						expect( inside.x, where ).toBeGreaterThanOrEqual(
							outside.x
						);
						expect( inside.y, where ).toBeGreaterThanOrEqual(
							outside.y
						);
						expect(
							inside.x + inside.width,
							where
						).toBeLessThanOrEqual( outside.x + outside.width );
						expect(
							inside.y + inside.height,
							where
						).toBeLessThanOrEqual( outside.y + outside.height );
					}
					expect( mark.width, where ).toBeCloseTo( 40, 0 );
					expect( box.y, where ).toBeGreaterThanOrEqual(
						above.y + above.height
					);
				}
				await context.close();
			}
		} );
	}
}

test( 'FR-056: a page whose heroes have no video loads no script and no style for one', async ( {
	browser,
} ) => {
	for ( const [ entry, count ] of [
		[ made.en, 0 ],
		[ made.enVideo, 1 ],
	] ) {
		const { context, page } = await visit( browser, { url: entry.link } );
		await expect(
			page.locator( 'script[src*="/hero/view.js"]' )
		).toHaveCount( count );
		// In the head, so nothing is drawn before it. WordPress prints a small sheet in the page.
		await expect(
			page.locator(
				'head :is(link[href*="/hero/view.css"], style[id^="corex-hero-view-style"])'
			)
		).toHaveCount( count );
		await context.close();
	}
} );

test( 'FR-055: the editor draws the poster and not the video, and says when a video has no poster', async ( {
	page,
} ) => {
	const canvas = await openInEditor( page, made.video.id );
	await canvas.locator( '.corex-hero__title' ).first().click();
	expect( await isDirty( page ) ).toBe( false );
	await expect( canvas.locator( '.corex-hero--video img' ) ).toBeVisible();
	await expect( canvas.locator( 'video' ) ).toHaveCount( 0 );
	// The canvas has the video's style: the room for its button is the page's.
	await expect( canvas.locator( '.corex-hero--video' ) ).toHaveCSS(
		'padding-bottom',
		'96px'
	);

	await page.evaluate( () =>
		window.wp.data
			.dispatch( 'core/edit-post' )
			.openGeneralSidebar( 'edit-post/block' )
	);
	const panel = page.getByRole( 'region', { name: 'Editor settings' } );
	const warning = panel.locator( '.components-notice__content', {
		hasText:
			'The video is not shown yet: it needs a poster. Add a picture.',
	} );
	await expect( panel.getByText( 'loop.webm' ) ).toBeVisible();
	await expect(
		panel.getByRole( 'button', { name: 'Add MP4 video' } )
	).toBeVisible();
	await expect( warning ).toHaveCount( 0 );

	await panel.getByRole( 'button', { name: 'Remove picture' } ).click();
	await expect( warning ).toBeVisible();
	await expect( canvas.locator( '.corex-hero--kit' ) ).toHaveCount( 0 );
	await panel.getByRole( 'button', { name: 'Remove WebM video' } ).click();
	await expect( warning ).toHaveCount( 0 );
	// The panel stays open, and the focus goes to the button that adds one.
	await expect(
		panel.getByRole( 'button', { name: 'Add WebM video' } )
	).toBeFocused();
} );

test( 'FR-055: in the side panel nothing runs out of its button or the panel, and a video removed leaves the focus on its Add button', async ( {
	page,
} ) => {
	const canvas = await openInEditor( page, made.video.id );
	await canvas.locator( '.corex-hero__title' ).first().click();
	await page.evaluate( () => {
		const { dispatch, select } = window.wp.data;
		dispatch( 'core/edit-post' ).openGeneralSidebar( 'edit-post/block' );
		const [ { clientId } ] = select( 'core/block-editor' ).getBlocks();
		dispatch( 'core/block-editor' ).updateBlockAttributes( clientId, {
			image: {},
			videoMp4: `https://a.test/${ encodeURIComponent(
				'بحر ' + 'a'.repeat( 80 )
			) }.mp4`,
		} );
	} );
	const panel = page.getByRole( 'region', { name: 'Editor settings' } );
	const named = ( name ) => panel.getByRole( 'button', { name } );
	const file = panel.getByText( `بحر ${ 'a'.repeat( 80 ) }.mp4` );
	await expect( file ).toBeVisible();

	for ( const name of [ 'WebM', 'MP4' ] ) {
		const replace = named( `Replace ${ name } video` );
		expect(
			await replace.evaluate(
				( { scrollWidth, clientWidth } ) => scrollWidth - clientWidth
			)
		).toBeLessThanOrEqual( 0 );
	}
	const body = panel.locator( '.components-panel__body', {
		has: page.getByRole( 'button', { name: 'Background video' } ),
	} );
	expect(
		await body.evaluate(
			( { scrollWidth, clientWidth } ) => scrollWidth - clientWidth
		)
	).toBe( 0 );
	const inner = await body.boundingBox();
	const across = await file.boundingBox();
	expect( across.x + across.width ).toBeLessThanOrEqual(
		inner.x + inner.width - 16
	);
	const notice = await body.locator( '.components-notice' ).boundingBox();
	const first = await named( 'Replace WebM video' ).boundingBox();
	expect( first.y - notice.y - notice.height ).toBeGreaterThanOrEqual( 8 );

	for ( const name of [ 'MP4', 'WebM' ] ) {
		await named( `Remove ${ name } video` ).focus();
		await page.keyboard.press( 'Enter' );
		await expect( named( `Add ${ name } video` ) ).toBeFocused();
	}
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
