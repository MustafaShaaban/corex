/**
 * Spec 136, slice 8a (User Story 6 criteria 4 to 7; FR-037 to FR-039; design D-2): a modal that holds
 * blocks, as a browser draws it.
 *
 * A published page holds one modal of a heading, a list, an image and a button, one taller than any window,
 * one that plays (a video, a sound, two players and a map, each in a frame, and a modal of its own with a
 * sound), and one that holds a carousel, tabs that advance, an accordion, a form and a modal. A second page
 * holds two modals saved before this slice, one with its text and one with a title alone, and a third the
 * same two, for the editor to open and save. A draft holds the first page's content.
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

/** Design D-2, in pixels. */
const D2 = {
	width: 512,
	clear: 24,
	header: 77,
	close: 44,
	gap: 16,
	image: 24,
	motion: '0.32s',
};

const comment = ( name, attributes ) =>
	`wp:${ name }${ attributes ? ` ${ JSON.stringify( attributes ) }` : '' }`;
const block = ( name, attributes, inner ) =>
	`<!-- ${ comment( name, attributes ) } -->${ inner }<!-- /wp:${ name } -->`;
const paragraph = ( text ) => block( 'paragraph', null, `<p>${ text }</p>` );
const html = ( markup ) => block( 'html', null, markup );
const modal = ( className, title, triggerLabel, inner ) =>
	block( 'corex/modal', { className, title, triggerLabel }, inner );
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

const PLAYS = [
	html( `<video class="dx136-video" src="${ SOUND }" loop></video>` ),
	html( `<audio class="dx136-audio" src="${ SOUND }" loop></audio>` ),
	html( `<iframe title="YouTube" src="${ YOUTUBE }"></iframe>` ),
	html(
		`<figure class="wp-block-embed is-type-video"><div class="wp-block-embed__wrapper"><iframe title="Player" src="${ PLAYER }"></iframe></div></figure>`
	),
	html( `<iframe title="Map" src="${ MAP }"></iframe>` ),
	modal(
		'dx136-inner',
		'Listen',
		'Open the inner',
		html(
			`<audio class="dx136-inner-audio" src="${ SOUND }" loop></audio>`
		)
	),
].join( '' );

const HOLDS = [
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
	modal(
		'dx136-terms',
		'Terms',
		'Read the terms',
		paragraph( 'Small print.' )
	),
].join( '' );

const PAGE = [
	modal(
		'dx136-studio',
		'Visit our studio',
		'See where we are',
		HEADING + LIST + IMAGE + BUTTON
	),
	modal(
		'dx136-long',
		'A title that is longer than one line of the panel is, and wraps',
		'Read it all',
		Array.from( { length: 40 }, ( _, index ) =>
			paragraph( `Paragraph ${ index + 1 }.` )
		).join( '' )
	),
	modal( 'dx136-plays', 'Watch', 'Watch it', PLAYS ),
	modal( 'dx136-holds', 'All of it', 'Open all of it', HOLDS ),
].join( '' );

/** Two modals as a page saved before this slice holds them. */
const OLD = [
	{
		title: 'Terms',
		triggerLabel: 'Read the terms',
		content: 'Read <strong>this</strong> first.',
		className: 'dx136-old',
	},
	{ title: 'A title alone', className: 'dx136-old-title' },
]
	.map(
		( attributes ) => `<!-- ${ comment( 'corex/modal', attributes ) } /-->`
	)
	.join( '' );

const made = { page: null, old: null, migrated: null, draft: null };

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
	made.page = await create( 'dx136-dialogs', 'publish', PAGE );
	made.old = await create( 'dx136-dialogs-old', 'publish', OLD );
	made.migrated = await create( 'dx136-dialogs-migrated', 'publish', OLD );
	made.draft = await create( 'dx136 dialogs in the editor', 'draft', PAGE );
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
 * @param {string}                             [options.url]     The page; the published one by default.
 * @param {boolean}                            [options.arabic]  Whether the request is in Arabic.
 * @param {string}                             [options.baseURL] The site, for the locale cookie.
 * @param {Object}                             [options.context] What else the browser is told.
 * @return {Promise<{context: import('@playwright/test').BrowserContext, page: import('@playwright/test').Page, loads: Array<string>}>} The page, loaded, and the frames' addresses as they are asked for.
 */
async function visit(
	browser,
	{ url = made.page.link, arabic = false, baseURL, ...options } = {}
) {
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
 * A modal's own elements, not those of one inside it.
 *
 * @param {import('@playwright/test').Page} page      The page.
 * @param {string}                          className The class it was given.
 * @return {Object} Its trigger, panel, title, close button and body.
 */
function partsOf( page, className ) {
	const wrap = page.locator( `.${ className }` );
	const dialog = wrap.locator( ':scope > dialog' );
	const header = dialog.locator( ':scope > .corex-modal__header' );

	return {
		trigger: wrap.locator( ':scope > .corex-modal__trigger' ),
		dialog,
		header,
		title: header.locator( '.corex-modal__title' ),
		close: header.locator( '.corex-modal__close' ),
		body: dialog.locator( ':scope > .corex-modal__body' ),
	};
}

const isPlaying = ( page, selector ) =>
	page.locator( selector ).evaluate( ( media ) => ! media.paused );

for ( const [ size, viewport ] of [
	[ '1280px', DESKTOP ],
	[ '375px', PHONE ],
] ) {
	for ( const arabic of [ false, true ] ) {
		const language = arabic ? 'in Arabic, right to left' : 'in English';

		test( `US6 Independent Test, FR-037: a modal with an image, a list and a button opens and closes by the keyboard, as D-2 draws it, at ${ size } ${ language }`, async ( {
			browser,
			baseURL,
		} ) => {
			const { context, page } = await visit( browser, {
				arabic,
				baseURL,
				context: { viewport },
			} );
			const { trigger, dialog, header, title, close, body } = partsOf(
				page,
				'dx136-studio'
			);

			await trigger.focus();
			await page.keyboard.press( 'Enter' );
			await expect( dialog ).toHaveAccessibleName( 'Visit our studio' );
			await expect(
				body.getByRole( 'heading', { name: 'When we are open' } )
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
			const width = Math.min( D2.width, viewport.width - 2 * D2.clear );
			expect( panel.width ).toBeCloseTo( width, 0 );
			expect( panel.x ).toBeCloseTo( ( viewport.width - width ) / 2, 0 );
			expect( ( await header.boundingBox() ).height ).toBeCloseTo(
				D2.header,
				0
			);
			const cross = await close.boundingBox();
			expect( [ cross.width, cross.height ] ).toEqual( [
				D2.close,
				D2.close,
			] );
			// The mark is 24px from the panel's end, its target 12px; the edge is 1px.
			expect(
				arabic
					? cross.x - panel.x
					: panel.x + panel.width - cross.x - cross.width
			).toBeCloseTo( 13, 0 );
			// The heading, the list, the image and the button, and the room before each.
			expect(
				await body.evaluate( ( element ) => {
					const boxes = [ ...element.children ].map( ( child ) =>
						child.getBoundingClientRect()
					);
					const { top } = element.getBoundingClientRect();

					return boxes.map( ( box, index ) =>
						Math.round(
							box.top - ( boxes[ index - 1 ]?.bottom ?? top )
						)
					);
				} )
			).toEqual( [ D2.clear, D2.gap, D2.image, D2.image ] );
			const text = await title.evaluate( ( element ) => {
				const { fontSize, fontWeight, lineHeight } =
					window.getComputedStyle( element );

				return [ fontSize, fontWeight, lineHeight ].map( parseFloat );
			} );
			expect( Math.round( text[ 0 ] ) ).toBe(
				viewport === PHONE ? 22 : 28
			);
			expect( text[ 1 ] ).toBe( 600 );
			expect( text[ 2 ] / text[ 0 ] ).toBeCloseTo( 1.3, 2 );
			await expect( dialog ).toHaveCSS( 'border-radius', '16px' );

			await page.keyboard.press( 'Escape' );
			await expect( dialog ).toBeHidden();
			await expect( trigger ).toBeFocused();
			await context.close();
		} );
	}

	test( `D-2: what is taller than the window scrolls under a header that stays, 24px clear of the window, at ${ size }`, async ( {
		browser,
	} ) => {
		const { context, page } = await visit( browser, {
			context: { viewport },
		} );
		const { trigger, dialog, close, title, body } = partsOf(
			page,
			'dx136-long'
		);
		await trigger.click();
		const panel = await dialog.boundingBox();
		expect( panel.y ).toBeCloseTo( D2.clear, 0 );
		expect( panel.height ).toBeCloseTo( viewport.height - 2 * D2.clear, 0 );

		// Close, then the body, which the arrows and End then scroll.
		await page.keyboard.press( 'Tab' );
		await expect( body ).toBeFocused();
		await page.keyboard.press( 'End' );
		await expect( body.getByText( 'Paragraph 40.' ) ).toBeInViewport();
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
	const { context, page, loads } = await visit( browser );
	const { trigger, dialog, close } = partsOf( page, 'dx136-plays' );
	const frame = ( name ) => dialog.locator( `iframe[title="${ name }"]` );
	const count = ( address ) =>
		loads.filter( ( load ) => load === address ).length;
	await expect.poll( () => loads.length ).toBe( 3 );
	const steps = await page.evaluate( () => window.history.length );
	const closings = [
		() => page.keyboard.press( 'Escape' ),
		() => close.click(),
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
	expect( await page.evaluate( () => window.history.length ) ).toBe( steps );
	await context.close();
} );

test( 'FR-038, nesting: a modal in a modal opens over it, Escape closes the inner alone, and closing the outer stops the inner', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser );
	const outer = partsOf( page, 'dx136-plays' );
	const inner = partsOf( page, 'dx136-inner' );
	const play = () =>
		page.evaluate( () =>
			document.querySelector( '.dx136-inner-audio' ).play()
		);
	// The browser says a dialog closed just after it did.
	const expectQuiet = () =>
		expect
			.poll( () => isPlaying( page, '.dx136-inner-audio' ) )
			.toBe( false );

	await outer.trigger.click();
	await expect( inner.dialog ).toBeHidden();
	await inner.trigger.click();
	await expect( inner.dialog ).toBeVisible();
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

test( 'FR-037: a carousel, tabs that advance, an accordion and a form work in a modal, and the tabs wait while it is closed', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, {
		context: { reducedMotion: 'no-preference' },
	} );
	const { trigger, dialog, body } = partsOf( page, 'dx136-holds' );
	const selected = body.locator( '[role="tab"][aria-selected="true"]' );

	// Longer than a tab stands (five seconds), closed.
	await page.waitForTimeout( 7000 );
	await expect( selected ).toHaveText( 'First' );
	await trigger.click();
	await expect( dialog ).toBeVisible();
	// A pointer over the tabs would hold them.
	await page.mouse.move( 5, 5 );
	await expect( selected ).toHaveText( 'Second', { timeout: 10_000 } );
	await expect( body.getByText( 'Panel two' ) ).toBeVisible();

	// The carousel had no box while the modal was closed; its arrow moves it one slide.
	const carousel = body.locator( '.corex-carousel' );
	await carousel.locator( '.corex-carousel__arrow--next' ).click();
	await expect( carousel.getByText( 'Slide two' ) ).toBeInViewport( {
		ratio: 0.9,
	} );

	await body.getByText( 'Where?' ).click();
	await expect( body.getByText( 'Here.' ) ).toBeVisible();

	// The form says what is missing, in the modal, which stays open.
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
			fields.map( ( field ) => field.getBoundingClientRect().width )
		);
	const { width } = await form.boundingBox();
	widths.forEach( ( one ) => expect( one ).toBeCloseTo( width, 0 ) );
	await context.close();
} );

test( 'D-2: it comes in over 320ms, 8px up and from clear, and does neither under reduced motion', async ( {
	browser,
} ) => {
	const entrance = async ( reducedMotion ) => {
		const { context, page } = await visit( browser, {
			context: { reducedMotion },
		} );
		const { trigger, dialog } = partsOf( page, 'dx136-studio' );
		await trigger.click();
		const read = await dialog.evaluate( ( element ) => {
			const [ animation ] = element.getAnimations();
			if ( ! animation ) {
				return null;
			}
			animation.pause();
			animation.currentTime = 0;
			const { animationDuration, opacity, transform } =
				window.getComputedStyle( element );

			return { animationDuration, opacity, transform };
		} );
		await context.close();

		return read;
	};

	expect( await entrance( 'reduce' ) ).toBeNull();
	expect( await entrance( 'no-preference' ) ).toEqual( {
		animationDuration: D2.motion,
		opacity: '0',
		transform: 'matrix(1, 0, 0, 1, 0, 8)',
	} );
} );

for ( const [ mode, colours ] of Object.entries( MODES ) ) {
	test( `D-2: the panel, its edges, the cross and the scrim take the kit's colours, ${ mode }`, async ( {
		browser,
	} ) => {
		const { context, page } = await visit( browser );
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
			'border-top-color',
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
			mode === 'dark' ? 'rgba(7, 9, 12, 0.72)' : 'rgba(15, 17, 22, 0.54)'
		);
		await context.close();
	} );
}

test( 'D-2: with scripts off the panel is in the page, where the block is, with no trigger and no close button', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, {
		context: { javaScriptEnabled: false },
	} );
	const { trigger, dialog, close, title, body } = partsOf(
		page,
		'dx136-studio'
	);

	await expect( title ).toBeVisible();
	await expect( body.getByRole( 'link', { name: 'Call us' } ) ).toBeVisible();
	await expect( trigger ).toBeHidden();
	await expect( close ).toBeHidden();
	await expect( dialog ).toHaveCSS( 'position', 'static' );
	expect( ( await dialog.boundingBox() ).width ).toBeCloseTo( D2.width, 0 );
	await context.close();
} );

test( 'FR-039: a modal saved before the change opens with its title, its label and its text', async ( {
	browser,
} ) => {
	const { context, page } = await visit( browser, { url: made.old.link } );
	const { trigger, dialog, title, body } = partsOf( page, 'dx136-old' );

	await expect( trigger ).toHaveText( 'Read the terms' );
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

/**
 * Opens a page in the editor and waits for its first modal.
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
		canvas.locator( '.wp-block-corex-modal' ).first()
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

test( 'FR-039: opened in the editor an old modal holds its text as a paragraph, and the page saved from it keeps it', async ( {
	page,
	browser,
} ) => {
	const canvas = await openInEditor( page, made.migrated.id );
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
			[ [ 'core/paragraph', 'Read <strong>this</strong> first.' ] ],
		],
		[ 'A title alone', '', '', [] ],
	] );
	await expect( canvas.locator( '.block-editor-warning' ) ).toHaveCount( 0 );
	// Opened and left alone, the page has nothing to save.
	await page.waitForTimeout( 1000 );
	expect( await isDirty( page ) ).toBe( false );

	await canvas.locator( '.dx136-old .corex-modal__body p' ).click();
	await page.keyboard.press( 'End' );
	await page.keyboard.type( ' Then sign.' );
	await page.evaluate( () =>
		window.wp.data.dispatch( 'core/editor' ).savePost()
	);
	await expect.poll( () => isDirty( page ) ).toBe( false );

	const visitor = await visit( browser, { url: made.migrated.link } );
	const { trigger, title, body } = partsOf( visitor.page, 'dx136-old' );
	await trigger.click();
	await expect( title ).toHaveText( 'Terms' );
	await expect( body ).toHaveText( 'Read this first. Then sign.' );
	await visitor.context.close();
} );

test( 'US6 criterion 5: in the editor the button and the open panel stand in place, and all of it is typed there', async ( {
	page,
} ) => {
	const canvas = await openInEditor( page, made.draft.id );
	const { trigger, dialog, title, close, body } = partsOf(
		canvas,
		'dx136-studio'
	);
	await expect( canvas.locator( '.block-editor-warning' ) ).toHaveCount( 0 );
	expect( await isDirty( page ) ).toBe( false );

	// In the canvas, under its button, as wide as on the page.
	const button = await trigger.boundingBox();
	const panel = await dialog.boundingBox();
	expect( panel.y ).toBeGreaterThanOrEqual( button.y + button.height );
	expect( panel.x ).toBeCloseTo( button.x, 0 );
	expect( panel.width ).toBeCloseTo( D2.width, 0 );
	await expect( body.getByText( 'When we are open' ) ).toBeVisible();

	const attribute = ( name ) =>
		page.evaluate(
			( one ) =>
				window.wp.data.select( 'core/block-editor' ).getBlocks()[ 0 ]
					.attributes[ one ],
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
