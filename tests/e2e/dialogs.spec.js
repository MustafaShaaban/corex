/**
 * Spec 136, slices 8a and 8b (User Story 6 criteria 4 to 7; FR-037 to FR-039; design D-2): a modal and a
 * drawer that hold blocks, as a browser draws them. Every test runs for each of the two; the drawer's two
 * sides have tests of their own.
 *
 * For each, a published page holds one dialog of a heading, a list, an image and a button, one taller than any
 * window, one that plays (a video, a sound, two players and a map, each in a frame, and a modal and a drawer
 * with a sound each), and one that holds a carousel, tabs that advance, an accordion, a form and a dialog of
 * the other kind. A second page holds two saved before they held blocks, one with its text and one with a
 * title alone, and a third the same two, for the editor to open and save. A draft holds the first page's
 * content.
 *
 * What a dialog did before (its name, its focus, its backdrop, a text longer than the window) is
 * `block-dialogs.spec.js`'s, for the modal and the drawer. The spec makes its pages and removes them.
 * Nothing here reaches another site: the frames' addresses are answered by the test. ENVIRONMENT-GATED:
 * needs the site at COREX_BASE_URL.
 */
const { test, expect } = require( '@playwright/test' );

const { STORAGE_STATE } = require( './global-setup' );
const { MODES, showDarkVariation } = require( './theme-colours' );

const VISITOR = { cookies: [], origins: [] };
const DESKTOP = { width: 1280, height: 800 };
const PHONE = { width: 375, height: 812 };

/** Design D-2, in pixels: what the two share. */
const D2 = {
	edge: 24,
	header: 77,
	close: 44,
	gap: 16,
	image: 24,
	motion: '0.32s',
};

/**
 * What design D-2 gives each block of its own: its width, where the window has room, and how much of the window
 * it leaves clear, both sides together; the room it keeps above and below; where it comes in from; and how one
 * is saved.
 */
const KINDS = {
	modal: {
		other: 'drawer',
		width: 512,
		clear: 48,
		above: 24,
		corners: { ltr: '16px', rtl: '16px' },
		from: { transform: 'matrix(1, 0, 0, 1, 0, 8)' },
		old: {},
		oldPanel: 'corex-modal',
	},
	drawer: {
		other: 'modal',
		width: 384,
		clear: 48,
		above: 0,
		corners: { ltr: '16px 0px 0px 16px', rtl: '0px 16px 16px 0px' },
		from: { marginInlineEnd: '-24px' },
		old: { side: 'start' },
		oldPanel: 'corex-drawer corex-drawer--start',
	},
};

/**
 * How wide a panel is, and how far from the left of the window.
 *
 * @param {string}                          kind          The block.
 * @param {{width: number, height: number}} viewport      The window.
 * @param {boolean}                         [isAtTheLeft] Whether a drawer is on the left of it.
 * @return {{x: number, width: number}} Its place, in pixels.
 */
function placeOf( kind, viewport, isAtTheLeft = false ) {
	const { width: widest, clear } = KINDS[ kind ];
	const width = Math.min( widest, viewport.width - clear );
	const beside = viewport.width - width;
	if ( kind === 'modal' ) {
		return { x: beside / 2, width };
	}

	return { x: isAtTheLeft ? 0 : beside, width };
}

const comment = ( name, attributes ) =>
	`wp:${ name }${ attributes ? ` ${ JSON.stringify( attributes ) }` : '' }`;
const block = ( name, attributes, inner ) =>
	`<!-- ${ comment( name, attributes ) } -->${ inner }<!-- /wp:${ name } -->`;
const paragraph = ( text ) => block( 'paragraph', null, `<p>${ text }</p>` );
const html = ( markup ) => block( 'html', null, markup );
const dialogBlock = ( kind, className, title, triggerLabel, inner, more ) =>
	block(
		`corex/${ kind }`,
		{ className, title, triggerLabel, ...more },
		inner
	);
const slide = ( text ) => block( 'corex/slide', null, paragraph( text ) );
const tab = ( label, text ) =>
	block( 'corex/tab', { label }, paragraph( text ) );

const HEADING = block(
	'heading',
	{ level: 3 },
	'<h3 class="wp-block-heading">When we are open</h3>'
);
const LIST = block(
	'list',
	null,
	`<ul class="wp-block-list">${ block(
		'list-item',
		null,
		'<li>Sunday to Thursday.</li>'
	) }</ul>`
);
const IMAGE = block(
	'image',
	null,
	'<figure class="wp-block-image"><img src="/wp-includes/images/w-logo-blue.png" alt="The WordPress mark"/></figure>'
);
const BUTTON = block(
	'buttons',
	null,
	`<div class="wp-block-buttons">${ block(
		'button',
		null,
		'<div class="wp-block-button"><a class="wp-block-button__link wp-element-button" href="/">Call us</a></div>'
	) }</div>`
);
const FORM = `<!-- ${ comment( 'corex/form', { formSlug: 'contact' } ) } /-->`;

/** A sound a `video` and an `audio` play. The test answers for it, and for the frames. */
const SOUND = '/dx136-sound.wav';
const YOUTUBE = 'https://www.youtube.com/embed/dx136?autoplay=1';
const PLAYER = 'https://player.dx136.test/';
const MAP = 'https://map.dx136.test/';

/** The dialogs one that plays holds, by the class of each and its kind. */
const INNER = [
	[ 'dx136-inner-modal', 'modal' ],
	[ 'dx136-inner-drawer', 'drawer' ],
];

const PLAYS = [
	html( `<video class="dx136-video" src="${ SOUND }" loop></video>` ),
	html( `<audio class="dx136-audio" src="${ SOUND }" loop></audio>` ),
	html( `<iframe title="YouTube" src="${ YOUTUBE }"></iframe>` ),
	html(
		`<figure class="wp-block-embed is-type-video"><div class="wp-block-embed__wrapper"><iframe title="Player" src="${ PLAYER }"></iframe></div></figure>`
	),
	html( `<iframe title="Map" src="${ MAP }"></iframe>` ),
	...INNER.map( ( [ className, kind ] ) =>
		dialogBlock(
			kind,
			className,
			'Listen',
			`Open the inner ${ kind }`,
			html( `<audio src="${ SOUND }" loop></audio>` )
		)
	),
].join( '' );

const holds = ( kind ) =>
	[
		block(
			'corex/carousel',
			{ label: 'Our work' },
			[ 'Slide one', 'Slide two' ].map( slide ).join( '' )
		),
		block(
			'corex/tabs',
			{ advance: true },
			tab( 'First', 'Panel one' ) + tab( 'Second', 'Panel two' )
		),
		block(
			'corex/accordion',
			null,
			block(
				'corex/accordion-item',
				{ question: 'Where?' },
				paragraph( 'Here.' )
			)
		),
		FORM,
		dialogBlock(
			KINDS[ kind ].other,
			'dx136-terms',
			'Terms',
			'Read the terms',
			paragraph( 'Small print.' )
		),
	].join( '' );

const pageOf = ( kind ) =>
	[
		dialogBlock(
			kind,
			'dx136-studio',
			'Visit our studio',
			'See where we are',
			HEADING + LIST + IMAGE + BUTTON
		),
		dialogBlock(
			kind,
			'dx136-long',
			'A title that is longer than one line of the panel is, and wraps',
			'Read it all',
			Array.from( { length: 40 }, ( _, index ) =>
				paragraph( `Paragraph ${ index + 1 }.` )
			).join( '' )
		),
		dialogBlock( kind, 'dx136-plays', 'Watch', 'Watch it', PLAYS ),
		dialogBlock(
			kind,
			'dx136-holds',
			'All of it',
			'Open all of it',
			holds( kind )
		),
	].join( '' );

// Two as a page saved before they held blocks has them.
const oldOf = ( kind ) =>
	[
		{
			title: 'Terms',
			triggerLabel: 'Read the terms',
			content: 'Read <strong>this</strong> first.',
			className: 'dx136-old',
			...KINDS[ kind ].old,
		},
		{ title: 'A title alone', className: 'dx136-old-title' },
	]
		.map(
			( attributes ) =>
				`<!-- ${ comment( `corex/${ kind }`, attributes ) } /-->`
		)
		.join( '' );

// A dark group that chose white, or a colour of another slug, for its headings and its links.
const coloured = ( inner, slug = 'white' ) => {
	const color = { text: `var:preset|color|${ slug }` };

	return block(
		'group',
		{
			backgroundColor: 'ink',
			style: { elements: { heading: { color }, link: { color } } },
		},
		`<div class="wp-block-group has-ink-background-color has-background has-link-color">${ inner }</div>`
	);
};
const heading = ( level, text, attributes = {}, className = '' ) =>
	block(
		'heading',
		{ level, ...attributes },
		`<h${ level } class="wp-block-heading${ className }">${ text }</h${ level }>`
	);
const LINK = paragraph( '<a href="/">A link</a>' );

const colouredOf = ( kind ) =>
	coloured(
		dialogBlock(
			kind,
			'dx136-coloured',
			'On its own ground',
			'Open the coloured',
			heading( 2, 'A heading' ) +
				LINK +
				coloured( heading( 2, 'Chosen' ) + LINK, 'accent' ) +
				block(
					'columns',
					null,
					`<div class="wp-block-columns">${ block(
						'column',
						null,
						`<div class="wp-block-column">${
							heading( 2, 'In a column' ) +
							heading(
								2,
								'Set large',
								{ fontSize: '2xl' },
								' has-2-xl-font-size'
							)
						}</div>`
					) }</div>`
				) +
				INNER.map( ( [ className, inner ] ) =>
					dialogBlock(
						inner,
						className,
						'Its own title',
						`Open the coloured ${ inner }`,
						heading( 2, 'Its own heading' )
					)
				).join( '' )
		)
	);

// One nobody has typed in, and one with a label.
const newOf = ( kind ) =>
	`<!-- ${ comment( `corex/${ kind }` ) } /-->${ dialogBlock(
		kind,
		'dx136-labelled',
		'Terms',
		'اقرأ',
		paragraph( 'Small print.' )
	) }`;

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

/** Eight thousand samples of silence: one second a browser plays. */
function silence() {
	const samples = 8000;
	const sound = Buffer.alloc( 44 + samples, 128 );
	sound.write( 'RIFF', 0 );
	sound.writeUInt32LE( 36 + samples, 4 );
	sound.write( 'WAVEfmt ', 8 );
	sound.writeUInt32LE( 16, 16 );
	sound.writeUInt16LE( 1, 20 );
	sound.writeUInt16LE( 1, 22 );
	sound.writeUInt32LE( 8000, 24 );
	sound.writeUInt32LE( 8000, 28 );
	sound.writeUInt16LE( 1, 32 );
	sound.writeUInt16LE( 8, 34 );
	sound.write( 'data', 36 );
	sound.writeUInt32LE( samples, 40 );

	return sound;
}

/**
 * A visitor's page.
 *
 * @param {import('@playwright/test').Browser} browser           The browser.
 * @param {Object}                             options
 * @param {string}                             options.url       The page.
 * @param {boolean}                            [options.arabic]  Whether the request is in Arabic.
 * @param {string}                             [options.baseURL] The site, for the locale cookie.
 * @param {Object}                             [options.context] What else the browser is told.
 * @return {Promise<{context: import('@playwright/test').BrowserContext, page: import('@playwright/test').Page, loads: Array<string>}>} The page, loaded, and the frames' addresses as they are asked for.
 */
async function visit( browser, { url, arabic = false, baseURL, ...options } ) {
	const context = await browser.newContext( {
		storageState: VISITOR,
		viewport: DESKTOP,
		reducedMotion: 'reduce',
		...options.context,
	} );
	if ( arabic ) {
		await context.addCookies( [
			{ name: 'corex_e2e_locale', value: 'ar', url: baseURL },
		] );
	}
	const loads = [];
	await context.route( `**${ SOUND }`, ( route ) =>
		route.fulfill( { contentType: 'audio/wav', body: silence() } )
	);
	for ( const address of [ YOUTUBE, PLAYER, MAP ] ) {
		await context.route(
			( { href } ) => href === address,
			( route ) => {
				loads.push( address );

				return route.fulfill( {
					contentType: 'text/html',
					body: '<p>A frame</p>',
				} );
			}
		);
	}
	const page = await context.newPage();
	await page.goto( url );

	return { context, page, loads };
}

/**
 * A dialog block's own elements, not those of one inside it.
 *
 * @param {import('@playwright/test').Page} page      The page, or the editor's canvas.
 * @param {string}                          className The class it was given.
 * @return {Object} Its trigger, panel, header, title, close button and body.
 */
function partsOf( page, className ) {
	const wrap = page.locator( `.${ className }` );
	const dialog = wrap.locator( ':scope > dialog' );
	const header = dialog.locator( ':scope > [class$="__header"]' );

	return {
		trigger: wrap.locator( ':scope > button' ),
		dialog,
		header,
		title: header.locator( 'h2' ),
		close: header.locator( 'button' ),
		body: dialog.locator( ':scope > div:last-child' ),
	};
}

/**
 * The first frame of a dialog's entrance.
 *
 * @param {import('@playwright/test').Browser} browser               The browser.
 * @param {Object}                             options
 * @param {string}                             options.url           The page.
 * @param {string}                             options.className     The class the block was given.
 * @param {string}                             options.reducedMotion What the visitor asked for.
 * @param {Array<string>}                      options.properties    What to read beside its time and its opacity.
 * @return {Promise<?Object>} Each property and its value; `null` when it does not move or fade.
 */
async function entrance(
	browser,
	{ url, className, reducedMotion, properties }
) {
	const { context, page } = await visit( browser, {
		url,
		context: { reducedMotion },
	} );
	const { trigger, dialog } = partsOf( page, className );
	await expect( trigger ).toBeVisible();
	// Pressed and read in one go: on a slow machine the entrance is over before a second call.
	const read = await dialog.evaluate(
		( element, names ) => {
			element.previousElementSibling.click();
			const [ animation ] = element.getAnimations();
			if ( ! animation ) {
				return null;
			}
			animation.pause();
			animation.currentTime = 0;
			const drawn = window.getComputedStyle( element );

			return Object.fromEntries(
				names.map( ( name ) => [ name, drawn[ name ] ] )
			);
		},
		[ 'animationDuration', 'opacity', ...properties ]
	);
	await context.close();

	return read;
}

const isPlaying = ( page, selector ) =>
	page.locator( selector ).evaluate( ( media ) => ! media.paused );

/**
 * How far a text's colour stands from the ground of the nearest panel or group around it (WCAG 2.2, 1.4.3).
 *
 * @param {import('@playwright/test').Locator} locator The text.
 * @return {Promise<number>} The contrast ratio.
 */
const contrast = ( locator ) =>
	locator.evaluate( ( element ) => {
		const luminance = ( colour ) => {
			const [ red, green, blue ] = colour
				.match( /[\d.]+/g )
				.slice( 0, 3 )
				.map( ( channel ) => channel / 255 )
				.map( ( channel ) =>
					channel <= 0.04045
						? channel / 12.92
						: ( ( channel + 0.055 ) / 1.055 ) ** 2.4
				);

			return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
		};
		const [ darker, lighter ] = [
			window.getComputedStyle( element ).color,
			window.getComputedStyle(
				element.closest( 'dialog, .has-background' )
			).backgroundColor,
		]
			.map( luminance )
			.sort( ( one, other ) => one - other );

		return ( lighter + 0.05 ) / ( darker + 0.05 );
	} );

/**
 * Opens a page in the editor and waits for its first dialog block.
 *
 * @param {import('@playwright/test').Page} page The admin's page.
 * @param {number}                          id   The page's id.
 * @param {string}                          kind The block.
 * @return {Promise<import('@playwright/test').FrameLocator>} The editor's canvas.
 */
async function openInEditor( page, id, kind ) {
	await page.setViewportSize( DESKTOP );
	await page.goto( `/wp-admin/post.php?post=${ id }&action=edit` );
	const canvas = page.frameLocator( 'iframe[name="editor-canvas"]' );
	await expect(
		canvas.locator( `.wp-block-corex-${ kind }` ).first()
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

for ( const [ kind, own ] of Object.entries( KINDS ) ) {
	test.describe( `the ${ kind }`, () => {
		const made = {};

		test.beforeAll( async ( { browser } ) => {
			// Six pages for each block, on a site that may answer slowly.
			test.setTimeout( 180_000 );
			const { context, page, nonce, route } =
				await adminSession( browser );
			const create = async ( title, status, content ) =>
				(
					await page.request.post( route( 'wp/v2/pages' ), {
						headers: { 'X-WP-Nonce': nonce },
						data: { title, status, content },
					} )
				).json();
			made.page = await create(
				`dx136-${ kind }`,
				'publish',
				pageOf( kind )
			);
			made.old = await create(
				`dx136-${ kind }-old`,
				'publish',
				oldOf( kind )
			);
			made.migrated = await create(
				`dx136-${ kind }-migrated`,
				'publish',
				oldOf( kind )
			);
			made.draft = await create(
				`dx136 ${ kind } in the editor`,
				'draft',
				pageOf( kind )
			);
			made.coloured = await create(
				`dx136-${ kind }-coloured`,
				'publish',
				colouredOf( kind )
			);
			made.fresh = await create(
				`dx136 new ${ kind }`,
				'draft',
				newOf( kind )
			);
			await context.close();
		} );

		test.afterAll( async ( { browser } ) => {
			const { context, page, nonce, route } =
				await adminSession( browser );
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

		for ( const [ size, viewport ] of [
			[ '1280px', DESKTOP ],
			[ '375px', PHONE ],
		] ) {
			for ( const arabic of [ false, true ] ) {
				const language = arabic
					? 'in Arabic, right to left'
					: 'in English';

				test( `US6 Independent Test, FR-037: a ${ kind } with an image, a list and a button opens and closes by the keyboard, as D-2 draws it, at ${ size } ${ language }`, async ( {
					browser,
					baseURL,
				} ) => {
					const { context, page } = await visit( browser, {
						url: made.page.link,
						arabic,
						baseURL,
						context: { viewport },
					} );
					const { trigger, dialog, header, title, close, body } =
						partsOf( page, 'dx136-studio' );

					await trigger.focus();
					await page.keyboard.press( 'Enter' );
					await expect( dialog ).toHaveAccessibleName(
						'Visit our studio'
					);
					await expect(
						body.getByRole( 'heading', {
							name: 'When we are open',
						} )
					).toBeVisible();
					await expect( body.getByRole( 'listitem' ) ).toBeVisible();
					await expect(
						body.getByRole( 'img', { name: 'The WordPress mark' } )
					).toBeVisible();
					await expect( close ).toBeFocused();
					await page.keyboard.press( 'Tab' );
					await expect(
						body.getByRole( 'link', { name: 'Call us' } )
					).toBeFocused();

					const panel = await dialog.boundingBox();
					const place = placeOf( kind, viewport, arabic );
					expect( panel.width ).toBeCloseTo( place.width, 0 );
					expect( panel.x ).toBeCloseTo( place.x, 0 );
					expect( ( await header.boundingBox() ).height ).toBeCloseTo(
						D2.header,
						0
					);
					const cross = await close.boundingBox();
					expect( [ cross.width, cross.height ] ).toEqual( [
						D2.close,
						D2.close,
					] );
					// The mark is 24px from the panel's end, its target 12px, inside the edge there.
					const edge = await dialog.evaluate( ( element ) =>
						parseFloat(
							window.getComputedStyle( element )
								.borderInlineEndWidth
						)
					);
					expect( edge ).toBe( kind === 'modal' ? 1 : 0 );
					expect(
						arabic
							? cross.x - panel.x
							: panel.x + panel.width - cross.x - cross.width
					).toBeCloseTo( 12 + edge, 0 );
					// The heading, the list, the image and the button, and the room before each.
					expect(
						await body.evaluate( ( element ) => {
							const boxes = [ ...element.children ].map(
								( child ) => child.getBoundingClientRect()
							);
							const { top } = element.getBoundingClientRect();

							return boxes.map( ( box, index ) =>
								Math.round(
									box.top -
										( boxes[ index - 1 ]?.bottom ?? top )
								)
							);
						} )
					).toEqual( [ D2.edge, D2.gap, D2.image, D2.image ] );
					const text = await title.evaluate( ( element ) => {
						const { fontSize, fontWeight, lineHeight } =
							window.getComputedStyle( element );

						return [ fontSize, fontWeight, lineHeight ].map(
							parseFloat
						);
					} );
					expect( Math.round( text[ 0 ] ) ).toBe(
						viewport === PHONE ? 22 : 28
					);
					expect( text[ 1 ] ).toBe( 600 );
					expect( text[ 2 ] / text[ 0 ] ).toBeCloseTo( 1.3, 2 );
					await expect( dialog ).toHaveCSS(
						'border-radius',
						own.corners[ arabic ? 'rtl' : 'ltr' ]
					);

					await page.keyboard.press( 'Escape' );
					await expect( dialog ).toBeHidden();
					await expect( trigger ).toBeFocused();
					await context.close();
				} );
			}

			test( `D-2: what is taller than the window scrolls under a header that stays, in a panel as tall as the window lets it be, at ${ size }`, async ( {
				browser,
			} ) => {
				const { context, page } = await visit( browser, {
					url: made.page.link,
					context: { viewport },
				} );
				const { trigger, dialog, close, title, body } = partsOf(
					page,
					'dx136-long'
				);
				await trigger.click();
				const panel = await dialog.boundingBox();
				expect( panel.y ).toBeCloseTo( own.above, 0 );
				expect( panel.height ).toBeCloseTo(
					viewport.height - 2 * own.above,
					0
				);

				// Close, then the body, which the arrows and End then scroll.
				await page.keyboard.press( 'Tab' );
				await expect( body ).toBeFocused();
				await page.keyboard.press( 'End' );
				await expect(
					body.getByText( 'Paragraph 40.' )
				).toBeInViewport();
				await expect( title ).toBeInViewport( { ratio: 1 } );
				await expect( close ).toBeInViewport( { ratio: 1 } );
				expect(
					await body.evaluate(
						( element ) => element.scrollWidth - element.clientWidth
					)
				).toBe( 0 );

				await close.click();
				await expect( dialog ).toBeHidden();
				await context.close();
			} );
		}

		test( 'FR-038: however it closes, a video and a sound stop, a player starts over, and a map stays as it is', async ( {
			browser,
		} ) => {
			const { context, page, loads } = await visit( browser, {
				url: made.page.link,
			} );
			const { trigger, dialog, close } = partsOf( page, 'dx136-plays' );
			const frame = ( name ) =>
				dialog.locator( `iframe[title="${ name }"]` );
			const count = ( address ) =>
				loads.filter( ( load ) => load === address ).length;
			await expect.poll( () => loads.length ).toBe( 3 );
			const steps = await page.evaluate( () => window.history.length );
			const closings = [
				() => page.keyboard.press( 'Escape' ),
				() => close.click(),
				// Beside the panel: a modal is in the middle and a drawer at the right.
				() => page.mouse.click( 5, 5 ),
			];

			for ( const [ index, shut ] of closings.entries() ) {
				await trigger.click();
				await expect( frame( 'YouTube' ) ).toBeVisible();
				await page.evaluate( () =>
					Promise.all(
						[ '.dx136-video', '.dx136-audio' ].map( ( media ) =>
							document.querySelector( media ).play()
						)
					)
				);
				expect( await isPlaying( page, '.dx136-video' ) ).toBe( true );

				await shut();
				await expect( dialog ).toBeHidden();
				// The browser says a dialog closed just after it did.
				await expect
					.poll( () => isPlaying( page, '.dx136-video' ) )
					.toBe( false );
				expect( await isPlaying( page, '.dx136-audio' ) ).toBe( false );
				// Out of the page, so nothing of it plays, and not asked for again while the dialog is closed.
				await expect( frame( 'YouTube' ) ).toHaveCount( 0 );
				await expect( frame( 'Player' ) ).toHaveCount( 0 );
				await expect( frame( 'Map' ) ).toHaveCount( 1 );
				expect( count( YOUTUBE ) ).toBe( index + 1 );
			}

			await trigger.click();
			await expect( frame( 'Player' ) ).toBeVisible();
			await expect.poll( () => count( YOUTUBE ) ).toBe( 4 );
			await expect.poll( () => count( PLAYER ) ).toBe( 4 );
			expect( count( MAP ) ).toBe( 1 );
			// Going back leaves the page, and does not step through the resets.
			expect( await page.evaluate( () => window.history.length ) ).toBe(
				steps
			);
			await context.close();
		} );

		for ( const [ className, innerKind ] of INNER ) {
			test( `FR-038, nesting: a ${ innerKind } in it opens over it in its own place, Escape closes the inner alone, and closing the outer stops the inner`, async ( {
				browser,
			} ) => {
				const { context, page } = await visit( browser, {
					url: made.page.link,
				} );
				const outer = partsOf( page, 'dx136-plays' );
				const inner = partsOf( page, className );
				const sound = `.${ className } audio`;
				const play = () =>
					page.evaluate(
						( selector ) =>
							document.querySelector( selector ).play(),
						sound
					);
				// The browser says a dialog closed just after it did.
				const expectQuiet = () =>
					expect.poll( () => isPlaying( page, sound ) ).toBe( false );

				await outer.trigger.click();
				await expect( inner.dialog ).toBeHidden();
				await inner.trigger.click();
				await expect( inner.dialog ).toBeVisible();
				// Its place is the window's, not the panel's around it.
				const panel = await inner.dialog.boundingBox();
				const place = placeOf( innerKind, DESKTOP );
				expect( panel.width ).toBeCloseTo( place.width, 0 );
				expect( panel.x ).toBeCloseTo( place.x, 0 );
				if ( innerKind === 'drawer' ) {
					expect( panel.height ).toBeCloseTo( DESKTOP.height, 0 );
				}
				await play();
				await page.keyboard.press( 'Escape' );
				await expect( inner.dialog ).toBeHidden();
				await expect( outer.dialog ).toBeVisible();
				await expect( inner.trigger ).toBeFocused();
				await expectQuiet();

				await inner.trigger.click();
				await play();
				await outer.dialog.evaluate( ( dialog ) => dialog.close() );
				await expect( inner.dialog ).toBeHidden();
				await expectQuiet();
				// Nothing left open over the page: it answers.
				await expect( outer.trigger ).toBeFocused();
				await outer.trigger.click();
				await expect( outer.dialog ).toBeVisible();
				await context.close();
			} );
		}

		test( 'FR-037: a carousel, tabs that advance, an accordion and a form work in it, and the tabs wait while it is closed', async ( {
			browser,
		} ) => {
			const { context, page } = await visit( browser, {
				url: made.page.link,
				context: { reducedMotion: 'no-preference' },
			} );
			const { trigger, dialog, body } = partsOf( page, 'dx136-holds' );
			const selected = body.locator(
				'[role="tab"][aria-selected="true"]'
			);

			// Longer than a tab stands (five seconds), closed.
			await page.waitForTimeout( 7000 );
			await expect( selected ).toHaveText( 'First' );
			await trigger.click();
			await expect( dialog ).toBeVisible();
			// A pointer over the tabs would hold them.
			await page.mouse.move( 5, 5 );
			await expect( selected ).toHaveText( 'Second', {
				timeout: 10_000,
			} );
			await expect( body.getByText( 'Panel two' ) ).toBeVisible();

			// The carousel had no box while the dialog was closed; its arrow moves it one slide.
			const carousel = body.locator( '.corex-carousel' );
			await carousel.locator( '.corex-carousel__arrow--next' ).click();
			await expect( carousel.getByText( 'Slide two' ) ).toBeInViewport( {
				ratio: 0.9,
			} );

			await body.getByText( 'Where?' ).click();
			await expect( body.getByText( 'Here.' ) ).toBeVisible();

			// The form says what is missing, in the dialog, which stays open.
			const form = body.locator( 'form' );
			await form.locator( '[type="submit"]' ).click();
			await expect(
				form.locator( '.corex-form__error' ).first()
			).not.toBeEmpty();
			await expect( dialog ).toBeVisible();

			// Every field of it has a line of its own.
			const widths = await form
				.locator( '.corex-form__field' )
				.evaluateAll( ( fields ) =>
					fields.map(
						( field ) => field.getBoundingClientRect().width
					)
				);
			const { width } = await form.boundingBox();
			widths.forEach( ( one ) => expect( one ).toBeCloseTo( width, 0 ) );
			await context.close();
		} );

		for ( const width of [ DESKTOP.width, 320 ] ) {
			test( `D-2: a form in it, or one of a flow, is one column, its button on one line and no wider, at ${ width }px`, async ( {
				browser,
			} ) => {
				const { context, page } = await visit( browser, {
					url: made.page.link,
					context: { viewport: { width, height: 800 } },
				} );
				const { trigger, body } = partsOf( page, 'dx136-holds' );
				await trigger.click();
				const form = body.locator( 'form' );
				const submit = form.locator( '[type="submit"]' );
				await submit.evaluate( ( button ) => {
					button.textContent = 'Send us your message';
				} );

				for ( const isOfAFlow of [ false, true ] ) {
					if ( isOfAFlow ) {
						// As `FlowBlockRenderer` prints one.
						await form.evaluate( ( element ) => {
							const flow = document.createElement( 'section' );
							flow.className = 'corex-flow';
							element.replaceWith( flow );
							flow.append( element );
						} );
					}
					expect(
						await form.evaluate(
							( element ) =>
								window
									.getComputedStyle( element )
									.gridTemplateColumns.split( ' ' ).length
						)
					).toBe( 1 );
					expect(
						await submit.evaluate( ( button ) => {
							const words = document.createRange();
							words.selectNodeContents( button );

							return words.getClientRects().length;
						} )
					).toBe( 1 );
					// As wide as its label, not as the panel.
					expect( ( await submit.boundingBox() ).width ).toBeLessThan(
						( await form.boundingBox() ).width
					);
					expect(
						await body.evaluate(
							( element ) =>
								element.scrollWidth - element.clientWidth
						)
					).toBe( 0 );
				}
				await context.close();
			} );
		}

		test( 'D-2: it comes in over 320ms, from its place in the design and from clear, and does neither under reduced motion', async ( {
			browser,
		} ) => {
			const enter = ( reducedMotion ) =>
				entrance( browser, {
					url: made.page.link,
					className: 'dx136-studio',
					reducedMotion,
					properties: Object.keys( own.from ),
				} );

			expect( await enter( 'reduce' ) ).toBeNull();
			expect( await enter( 'no-preference' ) ).toEqual( {
				animationDuration: D2.motion,
				opacity: '0',
				...own.from,
			} );
		} );

		for ( const [ mode, colours ] of Object.entries( MODES ) ) {
			test( `D-2: the panel, its edges, the cross and the scrim take the kit's colours, ${ mode }`, async ( {
				browser,
			} ) => {
				const { context, page } = await visit( browser, {
					url: made.page.link,
				} );
				if ( mode === 'dark' ) {
					await showDarkVariation( page );
				}
				const { trigger, dialog, header, close } = partsOf(
					page,
					'dx136-studio'
				);
				await trigger.click();
				await expect( dialog ).toHaveCSS(
					'background-color',
					colours.preset[ 'surface-raised' ]
				);
				await expect( dialog ).toHaveCSS( 'color', colours.preset.ink );
				await expect( dialog ).toHaveCSS(
					'border-left-color',
					colours.preset.border
				);
				await expect( header ).toHaveCSS(
					'border-bottom-color',
					colours.preset[ 'surface-strong' ]
				);
				await expect( close ).toHaveCSS(
					'color',
					colours.preset[ 'ink-soft' ]
				);
				expect(
					await dialog.evaluate(
						( element ) =>
							window.getComputedStyle( element, '::backdrop' )
								.backgroundColor
					)
				).toBe(
					mode === 'dark'
						? 'rgba(7, 9, 12, 0.72)'
						: 'rgba(15, 17, 22, 0.54)'
				);
				await context.close();
			} );
		}

		test( 'D-2: in a group that chose colours for its headings and links, the panel keeps its own; a block in it that chose keeps the chosen', async ( {
			browser,
		} ) => {
			const { context, page } = await visit( browser, {
				url: made.coloured.link,
			} );
			const outer = partsOf( page, 'dx136-coloured' );
			const inner = INNER.map( ( [ className ] ) =>
				partsOf( page, className )
			);
			await outer.trigger.click();
			const chosen = outer.body.locator( ':scope > .wp-block-group' );

			for ( const text of [
				outer.title,
				outer.body.locator( ':scope > h2' ),
				outer.body.locator( ':scope > p a' ),
				outer.body.locator( '.wp-block-column h2' ).first(),
				...inner.flatMap( ( { title, body } ) => [
					title,
					body.locator( 'h2' ),
				] ),
			] ) {
				expect( await contrast( text ) ).toBeGreaterThanOrEqual( 4.5 );
			}
			const accent = MODES.default.preset.accent;
			await expect( chosen.locator( 'h2' ) ).toHaveCSS( 'color', accent );
			await expect( chosen.locator( 'a' ) ).toHaveCSS( 'color', accent );
			await context.close();
		} );

		test( 'D-2: a heading is smaller than the title wherever in the body it is, but one an editor sized; a dialog inside has its own', async ( {
			browser,
		} ) => {
			const { context, page } = await visit( browser, {
				url: made.coloured.link,
			} );
			const outer = partsOf( page, 'dx136-coloured' );
			const inner = INNER.map( ( [ className ] ) =>
				partsOf( page, className )
			);
			await outer.trigger.click();
			const size = ( locator ) =>
				locator.evaluate( ( element ) =>
					parseFloat( window.getComputedStyle( element ).fontSize )
				);
			const column = outer.body.locator( '.wp-block-column h2' );

			expect( await size( outer.title ) ).toBe( 28 );
			for ( const text of [
				outer.body.locator( ':scope > h2' ),
				outer.body.locator( ':scope > .wp-block-group h2' ),
				column.first(),
				...inner.map( ( { body } ) => body.locator( 'h2' ) ),
			] ) {
				expect( await size( text ) ).toBe( 22 );
			}
			expect( await size( column.last() ) ).toBe( 36 );
			for ( const { title } of inner ) {
				expect( await size( title ) ).toBe( 28 );
			}
			await context.close();
		} );

		for ( const { width, height, text } of [
			{ width: 375, height: 667, text: 200 },
			{ width: 320, height: 667, text: 200 },
			{ width: 320, height: 256, text: 100 },
			{ width: 240, height: 600, text: 100 },
			{ width: 667, height: 375, text: 100 },
		] ) {
			test( `with text at ${ text }% in a ${ width }x${ height } window the title wraps by words and what it holds is in reach`, async ( {
				browser,
			} ) => {
				const { context, page } = await visit( browser, {
					url: made.page.link,
					context: { viewport: { width, height } },
				} );
				await page.addStyleTag( {
					content: `html { font-size: ${ text }%; }`,
				} );
				const { trigger, dialog, title, body, close } = partsOf(
					page,
					'dx136-long'
				);
				await trigger.click();
				await expect( close ).toBeInViewport( { ratio: 1 } );

				// Every word is on one line, whole.
				expect(
					await title.evaluate( ( element ) => {
						const words = element.firstChild;

						return [ ...words.data.matchAll( /\S+/g ) ]
							.filter( ( word ) => {
								const range = document.createRange();
								range.setStart( words, word.index );
								range.setEnd(
									words,
									word.index + word[ 0 ].length
								);

								return range.getClientRects().length > 1;
							} )
							.map( String );
					} )
				).toEqual( [] );
				// One line of the body at the least, inside its padding.
				expect(
					await body.evaluate( ( element ) => {
						const { paddingTop, paddingBottom, lineHeight } =
							window.getComputedStyle( element );

						return (
							element.clientHeight -
							parseFloat( paddingTop ) -
							parseFloat( paddingBottom ) -
							parseFloat( lineHeight )
						);
					} )
				).toBeGreaterThan( -10 );
				expect(
					await dialog.evaluate(
						( element ) => element.scrollWidth - element.clientWidth
					)
				).toBe( 0 );

				await page.keyboard.press( 'Tab' );
				await expect( body ).toBeFocused();
				await page.keyboard.press( 'End' );
				await expect(
					body.getByText( 'Paragraph 40.' )
				).toBeInViewport();
				await context.close();
			} );
		}

		test( 'what is put in it after the page loaded is in reach of the keyboard when it is more than fits', async ( {
			browser,
		} ) => {
			const { context, page } = await visit( browser, {
				url: made.page.link,
			} );
			const { trigger, body } = partsOf( page, 'dx136-studio' );
			await trigger.click();
			await expect( body ).not.toHaveAttribute( 'tabindex' );
			const add = ( height ) =>
				body.evaluate( ( element, tall ) => {
					const late = document.createElement( 'div' );
					late.style.blockSize = tall;
					element.append( late );
				}, height );

			// Something that fits changes nothing; more than fits makes the body a stop.
			await add( '10px' );
			await page.waitForTimeout( 200 );
			await expect( body ).not.toHaveAttribute( 'tabindex' );
			await add( '2000px' );
			await expect( body ).toHaveAttribute( 'tabindex', '0' );
			await page.keyboard.press( 'Tab' );
			await expect( body ).toBeFocused();
			await context.close();
		} );

		test( 'a control that takes focus in a body that scrolls is in view with its ring', async ( {
			browser,
		} ) => {
			const { context, page } = await visit( browser, {
				url: made.page.link,
				context: { viewport: { width: 375, height: 480 } },
			} );
			const { trigger, body } = partsOf( page, 'dx136-holds' );
			await trigger.click();
			const controls = body.locator(
				'form :is(input:not([tabindex]), textarea, button)'
			);
			expect( await controls.count() ).toBe( 4 );

			for ( const control of await controls.all() ) {
				for ( const from of [ 'the top', 'the end' ] ) {
					const room = await control.evaluate( ( element, start ) => {
						const holder =
							element.closest( 'dialog' ).lastElementChild;
						holder.scrollTop = start === 'the top' ? 0 : 1e6;
						element.blur();
						element.focus( { focusVisible: true } );
						const ring = window.getComputedStyle( element );
						const reach =
							parseFloat( ring.outlineWidth ) +
							parseFloat( ring.outlineOffset );
						const [ box, frame ] = [ element, holder ].map(
							( one ) => one.getBoundingClientRect()
						);

						return Math.min(
							box.top - reach - frame.top,
							frame.bottom - box.bottom - reach
						);
					}, from );
					expect( room ).toBeGreaterThanOrEqual( 0 );
				}
			}
			await context.close();
		} );

		test( 'on a theme with none of CoreX’s tokens the panel has a ground, its text is read on it, and it stays inside the window', async ( {
			browser,
		} ) => {
			const { context, page } = await visit( browser, {
				url: made.page.link,
			} );
			await page.evaluate( () => {
				const names = [ ...document.styleSheets ]
					.flatMap( ( sheet ) => [ ...sheet.cssRules ] )
					.flatMap( ( rule ) => [ ...( rule.style ?? [] ) ] )
					.filter( ( name ) =>
						/^--wp--(preset|custom)--/.test( name )
					);
				const none = document.createElement( 'style' );
				none.textContent = `* { ${ [ ...new Set( names ) ]
					.map( ( name ) => `${ name }: initial !important;` )
					.join( '' ) } }`;
				document.head.append( none );
			} );
			const { trigger, dialog, title, body } = partsOf(
				page,
				'dx136-long'
			);
			await trigger.click();

			await expect( dialog ).not.toHaveCSS(
				'background-color',
				'rgba(0, 0, 0, 0)'
			);
			expect( await contrast( title ) ).toBeGreaterThanOrEqual( 4.5 );
			await expect( title ).toHaveCSS( 'font-size', '24px' );
			expect( ( await dialog.boundingBox() ).height ).toBeCloseTo(
				DESKTOP.height - 2 * own.above,
				0
			);
			await page.keyboard.press( 'Tab' );
			await expect( body ).toBeFocused();
			await context.close();
		} );

		test( 'D-2: with scripts off the panel is in the page, where the block is, with no trigger and no close button', async ( {
			browser,
		} ) => {
			const { context, page } = await visit( browser, {
				url: made.page.link,
				context: { javaScriptEnabled: false },
			} );
			const { trigger, dialog, close, title, body } = partsOf(
				page,
				'dx136-studio'
			);

			await expect( title ).toBeVisible();
			await expect(
				body.getByRole( 'link', { name: 'Call us' } )
			).toBeVisible();
			await expect( trigger ).toBeHidden();
			await expect( close ).toBeHidden();
			await expect( dialog ).toHaveCSS( 'position', 'static' );
			expect( ( await dialog.boundingBox() ).width ).toBeCloseTo(
				own.width,
				0
			);
			await context.close();
		} );

		test( 'FR-039: one saved before the change opens with its title, its label and its text', async ( {
			browser,
		} ) => {
			const { context, page } = await visit( browser, {
				url: made.old.link,
			} );
			const { trigger, dialog, title, body } = partsOf(
				page,
				'dx136-old'
			);

			await expect( trigger ).toHaveText( 'Read the terms' );
			await expect( dialog ).toHaveClass( own.oldPanel );
			await trigger.click();
			await expect( dialog ).toBeVisible();
			await expect( title ).toHaveText( 'Terms' );
			await expect( body ).toHaveText( 'Read this first.' );
			// One line of words, not three pieces under each other.
			expect(
				await body.evaluate( ( element ) => {
					const range = document.createRange();
					range.selectNodeContents( element );

					return new Set(
						[ ...range.getClientRects() ].map( ( { bottom } ) =>
							Math.round( bottom )
						)
					).size;
				} )
			).toBe( 1 );
			await context.close();
		} );

		test( 'FR-039: opened in the editor an old one holds its text as a paragraph, and the page saved from it keeps it', async ( {
			page,
			browser,
		} ) => {
			const canvas = await openInEditor( page, made.migrated.id, kind );
			expect(
				await page.evaluate( () =>
					window.wp.data
						.select( 'core/block-editor' )
						.getBlocks()
						.map( ( { attributes, innerBlocks } ) => [
							attributes.title,
							attributes.triggerLabel,
							attributes.content,
							innerBlocks.map( ( one ) => [
								one.name,
								String( one.attributes.content ),
							] ),
						] )
				)
			).toEqual( [
				[
					'Terms',
					'Read the terms',
					'',
					[
						[
							'core/paragraph',
							'Read <strong>this</strong> first.',
						],
					],
				],
				[ 'A title alone', '', '', [] ],
			] );
			await expect(
				canvas.locator( '.block-editor-warning' )
			).toHaveCount( 0 );
			// Opened and left alone, the page has nothing to save.
			await page.waitForTimeout( 1000 );
			expect( await isDirty( page ) ).toBe( false );

			await canvas.locator( '.dx136-old dialog p' ).click();
			await page.keyboard.press( 'End' );
			await page.keyboard.type( ' Then sign.' );
			await page.evaluate( () =>
				window.wp.data.dispatch( 'core/editor' ).savePost()
			);
			await expect.poll( () => isDirty( page ) ).toBe( false );

			const visitor = await visit( browser, { url: made.migrated.link } );
			const { trigger, dialog, title, body } = partsOf(
				visitor.page,
				'dx136-old'
			);
			await expect( dialog ).toHaveClass( own.oldPanel );
			await trigger.click();
			await expect( title ).toHaveText( 'Terms' );
			await expect( body ).toHaveText( 'Read this first. Then sign.' );
			await visitor.context.close();
		} );

		test( 'US6 criterion 5: in the editor the button and the open panel stand in place, and all of it is typed there', async ( {
			page,
		} ) => {
			const canvas = await openInEditor( page, made.draft.id, kind );
			const { trigger, dialog, title, close, body } = partsOf(
				canvas,
				'dx136-studio'
			);
			await expect(
				canvas.locator( '.block-editor-warning' )
			).toHaveCount( 0 );
			expect( await isDirty( page ) ).toBe( false );

			// In the canvas, under its button, as wide as on the page.
			const button = await trigger.boundingBox();
			const panel = await dialog.boundingBox();
			expect( panel.y ).toBeGreaterThanOrEqual(
				button.y + button.height
			);
			expect( panel.x ).toBeCloseTo( button.x, 0 );
			expect( panel.width ).toBeCloseTo( own.width, 0 );
			await expect( body.getByText( 'When we are open' ) ).toBeVisible();

			const attribute = ( name ) =>
				page.evaluate(
					( one ) =>
						window.wp.data
							.select( 'core/block-editor' )
							.getBlocks()[ 0 ].attributes[ one ],
					name
				);
			await title.click();
			await page.keyboard.press( 'End' );
			await page.keyboard.type( ' & shop' );
			await expect
				.poll( () => attribute( 'title' ) )
				.toBe( 'Visit our studio & shop' );
			await trigger.locator( '[contenteditable]' ).click();
			await page.keyboard.press( 'End' );
			await page.keyboard.type( ' now' );
			await expect
				.poll( () => attribute( 'triggerLabel' ) )
				.toBe( 'See where we are now' );

			// The close button closes nothing there.
			await close.click();
			await expect( dialog ).toBeVisible();

			// The panel of one with much in it is as tall as that: nothing scrolls inside the canvas.
			const long = partsOf( canvas, 'dx136-long' );
			expect(
				await long.body.evaluate(
					( element ) => element.scrollHeight - element.clientHeight
				)
			).toBe( 0 );
		} );

		for ( const arabic of [ false, true ] ) {
			test( `US6 criterion 5: the button's label is typed by the pointer, wherever on the button, and by the keyboard, empty or not, ${
				arabic ? 'in Arabic, right to left' : 'in English'
			}`, async ( { page, baseURL } ) => {
				if ( arabic ) {
					await page.context().addCookies( [
						{
							name: 'corex_e2e_locale',
							value: 'ar',
							url: baseURL,
						},
					] );
				}
				const canvas = await openInEditor( page, made.fresh.id, kind );
				const triggers = canvas.locator( `.corex-${ kind }__trigger` );
				const label = ( index ) =>
					page.evaluate(
						( at ) =>
							window.wp.data
								.select( 'core/block-editor' )
								.getBlocks()[ at ].attributes.triggerLabel,
						index
					);
				const pressAt = async ( index, share ) => {
					const box = await triggers.nth( index ).boundingBox();
					await page.mouse.click(
						box.x + box.width * share,
						box.y + box.height / 2
					);
				};
				const titleOfPage = canvas.locator( '.wp-block-post-title' );

				// Empty: a press in the middle, on the words that stand in.
				await pressAt( 0, 0.5 );
				await page.keyboard.type( 'a' );
				await expect.poll( () => label( 0 ) ).toBe( 'a' );

				// Not empty: a press on either edge, outside the words, types at their end.
				await titleOfPage.click();
				await pressAt( 1, 0.04 );
				await page.keyboard.type( 'b' );
				await expect.poll( () => label( 1 ) ).toBe( 'اقرأb' );
				await titleOfPage.click();
				await pressAt( 1, 0.96 );
				await page.keyboard.type( 'c' );
				await expect.poll( () => label( 1 ) ).toBe( 'اقرأbc' );

				// By the keyboard: down from the page's title to the block and into the label, which is then
				// emptied and typed again.
				await titleOfPage.click();
				await page.keyboard.press( 'End' );
				await page.keyboard.press( 'ArrowDown' );
				await page.keyboard.press( 'ArrowDown' );
				await expect(
					triggers.first().locator( '[role="textbox"]' )
				).toBeFocused();
				await page.keyboard.press( 'End' );
				await page.keyboard.type( 'd' );
				await expect.poll( () => label( 0 ) ).toBe( 'ad' );
				await page.keyboard.press( 'Backspace' );
				await page.keyboard.press( 'Backspace' );
				await expect.poll( () => label( 0 ) ).toBe( '' );
				await page.keyboard.type( 'e' );
				await expect.poll( () => label( 0 ) ).toBe( 'e' );
			} );
		}
	} );
}

test.describe( 'the drawer’s sides', () => {
	/** Whether each side is the left one, on a page read left to right. */
	const SIDES = { start: true, end: false };
	let made;

	test.beforeAll( async ( { browser } ) => {
		const { context, page, nonce, route } = await adminSession( browser );
		const content = Object.keys( SIDES )
			.map( ( side ) =>
				dialogBlock(
					'drawer',
					`dx136-${ side }`,
					'Menu',
					`From the ${ side }`,
					paragraph( 'What it holds.' ),
					{ side }
				)
			)
			.join( '' );
		made = await (
			await page.request.post( route( 'wp/v2/pages' ), {
				headers: { 'X-WP-Nonce': nonce },
				data: { title: 'dx136-sides', status: 'publish', content },
			} )
		).json();
		await context.close();
	} );

	test.afterAll( async ( { browser } ) => {
		const { context, page, nonce, route } = await adminSession( browser );
		await page.request.delete(
			route( `wp/v2/pages/${ made.id }`, 'force=true' ),
			{ headers: { 'X-WP-Nonce': nonce } }
		);
		await context.close();
	} );

	for ( const viewport of [ DESKTOP, PHONE ] ) {
		for ( const arabic of [ false, true ] ) {
			test( `D-2, FR-037: each is on its side, its edge and its round corners inside, at ${ viewport.width }px ${
				arabic ? 'in Arabic, right to left' : 'in English'
			}`, async ( { browser, baseURL } ) => {
				const { context, page } = await visit( browser, {
					url: made.link,
					arabic,
					baseURL,
					context: { viewport },
				} );

				for ( const [ side, isAtTheLeft ] of Object.entries( SIDES ) ) {
					const { trigger, dialog, close } = partsOf(
						page,
						`dx136-${ side }`
					);
					await trigger.click();
					const isLeft = isAtTheLeft !== arabic;
					expect( await dialog.boundingBox() ).toEqual( {
						...placeOf( 'drawer', viewport, isLeft ),
						y: 0,
						height: viewport.height,
					} );
					await expect( dialog ).toHaveCSS(
						'border-radius',
						isLeft ? '0px 16px 16px 0px' : '16px 0px 0px 16px'
					);
					await expect( dialog ).toHaveCSS(
						'border-width',
						isLeft ? '0px 1px 0px 0px' : '0px 0px 0px 1px'
					);
					// The close button is at the end of the header, whatever the side.
					const cross = await close.boundingBox();
					const panel = await dialog.boundingBox();
					expect(
						cross.x + cross.width / 2 < panel.x + panel.width / 2
					).toBe( arabic );
					await page.keyboard.press( 'Escape' );
					await expect( trigger ).toBeFocused();
				}
				await context.close();
			} );
		}
	}

	for ( const [ side, margin ] of [
		[ 'start', 'marginInlineStart' ],
		[ 'end', 'marginInlineEnd' ],
	] ) {
		test( `D-2: at the ${ side } it comes in over 320ms from 24px beyond its edge`, async ( {
			browser,
		} ) => {
			expect(
				await entrance( browser, {
					url: made.link,
					className: `dx136-${ side }`,
					reducedMotion: 'no-preference',
					properties: [ margin ],
				} )
			).toEqual( {
				animationDuration: D2.motion,
				opacity: '0',
				[ margin ]: '-24px',
			} );
		} );
	}

	test( 'US6 criterion 5: the side is chosen in the block’s settings, and the panel in the canvas takes it', async ( {
		page,
	} ) => {
		const canvas = await openInEditor( page, made.id, 'drawer' );
		const { dialog } = partsOf( canvas, 'dx136-end' );
		await expect( dialog ).toHaveClass( /corex-drawer--end/ );
		await page.evaluate( () => {
			const { select, dispatch } = window.wp.data;
			const [ , last ] = select( 'core/block-editor' ).getBlocks();
			dispatch( 'core/block-editor' ).selectBlock( last.clientId );
			dispatch( 'core/edit-post' ).openGeneralSidebar(
				'edit-post/block'
			);
		} );
		await page.getByLabel( 'Slide from' ).selectOption( 'start' );
		await expect( dialog ).toHaveClass( /corex-drawer--start/ );
	} );
} );
