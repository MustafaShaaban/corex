/**
 * Spec 149, slice 1 (User Story 1, FR-001 to FR-008, SC-005): a Query Loop of records chosen by hand, and
 * the Query Loop that takes the place of the retired `corex/posts` and `corex/projects`.
 *
 * In the block editor:
 * - an editor inserts "Chosen records", picks three posts out of date order by title, moves and removes them
 *   by keyboard, undoes and redoes; the canvas lists what the page then lists, in the same order;
 * - a chosen post that is unpublished is named in the panel and can be removed, and the page leaves it out;
 * - with nothing chosen the canvas lists no post and the page shows the loop's "No results";
 * - "Change design" and switching another loop to this one keep what they can;
 * - a page saved with the retired blocks opens unchanged, and "Replace with a Query Loop" writes lists
 *   that are measured on the page against the blocks' own print, at 375 and 1280px, both directions.
 *
 * The spec makes its records and pages and removes them. ENVIRONMENT-GATED: needs the site at COREX_BASE_URL.
 */
const zlib = require( 'node:zlib' );
const { test, expect } = require( '@playwright/test' );

const { STORAGE_STATE } = require( './global-setup' );
const { collectConsoleErrors } = require( './helpers' );

const VISITOR = { cookies: [], origins: [] };
const WIDTHS = [ 375, 1280 ];

/** An editor screen takes most of a minute to load and settle on a small server. */
const SLOW = 300000;

/** What this spec made, as `[ route, id ]`, removed at the end. */
const made = [];
const site = { posts: [], projects: [], pages: {} };

const loop = ( query, namespace = true ) =>
	`<!-- wp:query ${ JSON.stringify( {
		queryId: 149,
		query: { postType: 'post', perPage: 10, inherit: false, ...query },
		...( namespace ? { namespace: 'corex/chosen-records' } : {} ),
	} ) } --><div class="wp-block-query"><!-- wp:post-template --><!-- wp:post-title {"isLink":true} /--><!-- /wp:post-template --><!-- wp:query-no-results --><!-- wp:paragraph --><p>cx149 none</p><!-- /wp:paragraph --><!-- /wp:query-no-results --></div><!-- /wp:query -->`;

/**
 * A PNG of one colour, for a thumbnail: large enough that WordPress makes its medium size.
 *
 * @param {number} width
 * @param {number} height
 * @return {Buffer} The file.
 */
function png( width, height ) {
	const chunk = ( type, data ) => {
		const body = Buffer.concat( [ Buffer.from( type ), data ] );
		const size = Buffer.alloc( 4 );
		const sum = Buffer.alloc( 4 );
		size.writeUInt32BE( data.length );
		sum.writeUInt32BE( zlib.crc32( body ) );

		return Buffer.concat( [ size, body, sum ] );
	};
	const header = Buffer.alloc( 13 );
	header.writeUInt32BE( width, 0 );
	header.writeUInt32BE( height, 4 );
	header.set( [ 8, 0 ], 8 ); // 8 bits, greyscale.

	return Buffer.concat( [
		Buffer.from( '89504e470d0a1a0a', 'hex' ),
		chunk( 'IHDR', header ),
		chunk(
			'IDAT',
			zlib.deflateSync( Buffer.alloc( ( width + 1 ) * height, 120 ) )
		),
		chunk( 'IEND', Buffer.alloc( 0 ) ),
	] );
}

async function adminSession( browser ) {
	const context = await browser.newContext( { storageState: STORAGE_STATE } );
	const page = await context.newPage();
	await page.goto( '/wp-admin/' );
	const { nonce, root } = await page.evaluate( () => window.wpApiSettings );
	// WordPress's own address for a route: `/wp-json/` or, under plain permalinks, `?rest_route=`.
	const route = ( path, query = '' ) =>
		`${ root }${ path }${ query && ( root.includes( '?' ) ? '&' : '?' ) }${ query }`;
	const headers = { 'X-WP-Nonce': nonce };

	return {
		close: () => context.close(),
		async create( type, data ) {
			const answer = await page.request.post(
				route( `wp/v2/${ type }` ),
				{
					headers,
					data: { status: 'publish', ...data },
				}
			);
			expect( answer.status(), await answer.text() ).toBe( 201 );
			const record = await answer.json();
			made.push( [ type, record.id ] );

			return record;
		},
		async upload( name, buffer ) {
			const answer = await page.request.post( route( 'wp/v2/media' ), {
				headers: {
					...headers,
					'Content-Type': 'image/png',
					'Content-Disposition': `attachment; filename="${ name }"`,
				},
				data: buffer,
			} );
			expect( answer.status(), await answer.text() ).toBe( 201 );
			const { id } = await answer.json();
			made.push( [ 'media', id ] );

			return id;
		},
		update: ( type, id, data ) =>
			page.request.post( route( `wp/v2/${ type }/${ id }` ), {
				headers,
				data,
			} ),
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
	// Dated apart, so no list of the site puts them in the order the test chooses.
	for ( const [ title, day ] of [
		[ 'cx149 Alpha', '01' ],
		[ 'cx149 Beta', '02' ],
		[ 'cx149 Gamma', '03' ],
	] ) {
		site.posts.push(
			await admin.create( 'posts', {
				title,
				date: `2020-01-${ day }T00:00:00`,
			} )
		);
	}
	const thumbnail = await admin.upload( 'cx149.png', png( 900, 600 ) );
	for ( const [ title, extra ] of [
		[ 'cx149 Harbour', { featured_media: thumbnail } ],
		[
			'cx149 A project whose title is long enough to take more than one line of its card',
			{ featured_media: thumbnail },
		],
		[ 'cx149 No picture', {} ],
	] ) {
		site.projects.push(
			await admin.create( 'corex_project', { title, ...extra } )
		);
	}
	const [ alpha, beta, gamma ] = site.posts.map( ( { id } ) => id );
	for ( const [ name, content ] of Object.entries( {
		// Not empty: WordPress opens its starter patterns over the inserter of an empty page.
		pick: '<!-- wp:paragraph --><p>cx149 intro</p><!-- /wp:paragraph -->',
		missing: loop( { corexChosen: [ gamma, alpha, beta ] } ),
		empty: loop( { corexChosen: [] } ),
		design: loop( { corexChosen: [ beta, gamma ] } ),
		change: loop( { postType: 'page', order: 'asc' }, false ),
		retired:
			'<!-- wp:corex/posts {"count":4} /--><!-- wp:corex/projects {"count":3,"align":"wide"} /-->',
		coloured:
			'<!-- wp:corex/posts {"count":2,"backgroundColor":"dark","textColor":"surface","style":{"spacing":{"padding":{"top":"2rem","bottom":"2rem"}}}} /-->',
		plain: loop( {}, false ),
	} ) ) {
		site.pages[ name ] = await admin.create( 'pages', {
			title: `cx149 ${ name }`,
			content,
		} );
	}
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
 * Opens a page of this spec in the block editor.
 *
 * @param {import('@playwright/test').Page} page
 * @param {string}                          name The page, by its name in `site.pages`.
 * @return {Promise<import('@playwright/test').FrameLocator>} The canvas.
 */
async function edit( page, name ) {
	await page.goto(
		`/wp-admin/post.php?post=${ site.pages[ name ].id }&action=edit`
	);
	await page.waitForFunction( () =>
		window.wp?.data?.select( 'core/editor' )?.getCurrentPostId()
	);
	await page.evaluate( () => {
		window.wp.data
			.dispatch( 'core/preferences' )
			.set( 'core/edit-post', 'welcomeGuide', false );
		window.wp.data
			.dispatch( 'core/interface' )
			.enableComplementaryArea( 'core', 'edit-post/block' );
	} );

	return page.frameLocator( 'iframe[name="editor-canvas"]' );
}

// The attributes of the page's block at a place, as the editor holds them.
const attributesOf = ( page, at = 0 ) =>
	page.evaluate(
		( index ) =>
			window.wp.data.select( 'core/block-editor' ).getBlocks()[ index ]
				?.attributes,
		at
	);

const select = ( page, at = 0 ) =>
	page.evaluate( ( index ) => {
		const { getBlocks } = window.wp.data.select( 'core/block-editor' );
		window.wp.data
			.dispatch( 'core/block-editor' )
			.selectBlock( getBlocks()[ index ].clientId );
	}, at );

const canvasTitles = ( canvas ) =>
	canvas.locator( 'li.wp-block-post:visible .wp-block-post-title' );

// The chosen records' names, as the panel lists them.
const chosen = ( page ) =>
	page.locator( '.interface-complementary-area ol > li' );

// Keeps what a screen reader is given to say. The region holds the last words only, and the open
// inserter speaks late; words taken away in the same task never reach a person, nor this list.
const listen = ( page ) =>
	page.evaluate( () => {
		const region = document.getElementById( 'a11y-speak-polite' );
		window.cxSaid = [];
		new window.MutationObserver( () =>
			window.cxSaid.push( region.textContent.trim() )
		).observe( region, {
			childList: true,
			characterData: true,
			subtree: true,
		} );
	} );

const expectSaid = ( page, words ) =>
	expect
		.poll( () => page.evaluate( () => window.cxSaid.join( '\n' ) ) )
		.toContain( words );

async function save( page ) {
	await page.evaluate( () =>
		window.wp.data.dispatch( 'core/editor' ).savePost()
	);
	await page.waitForFunction( () => {
		const editor = window.wp.data.select( 'core/editor' );

		return ! editor.isSavingPost() && ! editor.isEditedPostDirty();
	} );
}

async function visit( browser, name, { width = 1280, arabic = false } = {} ) {
	const context = await browser.newContext( {
		storageState: VISITOR,
		viewport: { width, height: 900 },
	} );
	if ( arabic ) {
		await context.addCookies( [
			{
				name: 'corex_e2e_locale',
				value: 'ar',
				url: new URL( site.pages[ name ].link ).origin,
			},
		] );
	}
	const page = await context.newPage();
	await page.goto( site.pages[ name ].link );

	return { context, page };
}

async function pageTitles( browser, name ) {
	const { context, page } = await visit( browser, name );
	const titles = await page
		.locator( 'li.wp-block-post .wp-block-post-title' )
		.allTextContents();
	const text = await page.locator( 'main' ).innerText();
	await context.close();

	return { titles, text };
}

test.describe( 'chosen records in the editor', () => {
	test.use( {
		storageState: STORAGE_STATE,
		viewport: { width: 1280, height: 1000 },
		actionTimeout: 30000,
	} );
	test.setTimeout( SLOW );

	test( 'US1 scenarios 1 and 2, FR-001, FR-002, FR-004: picked, moved and removed by keyboard; the canvas and the page agree', async ( {
		page,
		browser,
	} ) => {
		const errors = collectConsoleErrors( page );
		const canvas = await edit( page, 'pick' );

		await page.getByRole( 'button', { name: 'Block Inserter' } ).click();
		await page
			.getByRole( 'searchbox', { name: 'Search' } )
			.fill( 'Chosen records' );
		await page
			.getByRole( 'listbox', { name: 'Blocks', exact: true } )
			.getByRole( 'option', { name: 'Chosen records' } )
			.click();

		// WordPress's own query controls are gone; ours has a post type and a search.
		await expect(
			page.getByRole( 'button', { name: 'Chosen records' } ).first()
		).toBeVisible();
		await expect( page.getByLabel( 'Order by' ) ).toHaveCount( 0 );
		await expect( page.getByLabel( 'Items per page' ) ).toHaveCount( 0 );
		expect( ( await attributesOf( page, 1 ) ).query ).toMatchObject( {
			postType: 'post',
			inherit: false,
			corexChosen: [],
		} );

		await listen( page );
		const search = page.getByRole( 'combobox', { name: 'Add a record' } );
		await search.focus();
		// Enter on words no offered record has: they stay, and the record marked before them is not added.
		await page.keyboard.type( 'cx149 nothing' );
		await page.keyboard.press( 'Enter' );
		await expect( search ).toHaveValue( 'cx149 nothing' );
		expect( ( await attributesOf( page, 1 ) ).query.corexChosen ).toEqual(
			[]
		);
		await search.fill( '' );
		for ( const title of [ 'cx149 Beta', 'cx149 Gamma', 'cx149 Alpha' ] ) {
			await page.keyboard.type( title, { delay: 40 } );
			await expect(
				page.getByRole( 'option', { name: title, selected: true } )
			).toBeVisible();
			await page.keyboard.press( 'Enter' );
			await expect( chosen( page ).last() ).toContainText( title );
			await expect( search ).toBeFocused();
			await expectSaid( page, `“${ title }” added.` );
		}
		await expect( canvasTitles( canvas ) ).toHaveText( [
			'cx149 Beta',
			'cx149 Gamma',
			'cx149 Alpha',
		] );

		// Up twice by keyboard: the button keeps the keyboard, and at the top it does nothing more.
		const up = page.getByRole( 'button', {
			name: 'Move “cx149 Alpha” up',
		} );
		await up.focus();
		await page.keyboard.press( 'Enter' );
		await expect( chosen( page ).nth( 1 ) ).toContainText( 'cx149 Alpha' );
		await expect( up ).toBeFocused();
		await expectSaid( page, '“cx149 Alpha” is now number 2 of 3.' );
		await page.keyboard.press( 'Enter' );
		await expect( chosen( page ).first() ).toContainText( 'cx149 Alpha' );
		await expect( up ).toBeFocused();
		await expect( up ).toHaveAttribute( 'aria-disabled', 'true' );

		// Undo and redo take one step each.
		const undo = () =>
			page.evaluate( () =>
				window.wp.data.dispatch( 'core/editor' ).undo()
			);
		await undo();
		await expect( chosen( page ).nth( 1 ) ).toContainText( 'cx149 Alpha' );
		await undo();
		await expect( chosen( page ).nth( 2 ) ).toContainText( 'cx149 Alpha' );
		await page.evaluate( () =>
			window.wp.data.dispatch( 'core/editor' ).redo()
		);
		await expect( canvasTitles( canvas ) ).toHaveText( [
			'cx149 Beta',
			'cx149 Alpha',
			'cx149 Gamma',
		] );

		await save( page );
		expect( ( await pageTitles( browser, 'pick' ) ).titles ).toEqual(
			await canvasTitles( canvas ).allTextContents()
		);

		// Removed by keyboard: the next record's button takes it.
		await page
			.getByRole( 'button', { name: 'Remove “cx149 Alpha”' } )
			.focus();
		await page.keyboard.press( 'Enter' );
		await expect(
			page.getByRole( 'button', { name: 'Remove “cx149 Gamma”' } )
		).toBeFocused();
		await expect( canvasTitles( canvas ) ).toHaveText( [
			'cx149 Beta',
			'cx149 Gamma',
		] );
		await save( page );
		expect( ( await pageTitles( browser, 'pick' ) ).titles ).toEqual( [
			'cx149 Beta',
			'cx149 Gamma',
		] );
		expect( errors ).toEqual( [] );
	} );

	test( 'US1 scenario 3, FR-005: a chosen record that is unpublished leaves the page and is named in the panel', async ( {
		page,
		browser,
	} ) => {
		const [ alpha ] = site.posts;
		const admin = await adminSession( browser );
		await admin.update( 'posts', alpha.id, { status: 'draft' } );
		try {
			expect( ( await pageTitles( browser, 'missing' ) ).titles ).toEqual(
				[ 'cx149 Gamma', 'cx149 Beta' ]
			);

			const canvas = await edit( page, 'missing' );
			await select( page );
			await expect( chosen( page ).nth( 1 ) ).toContainText(
				'cx149 AlphaNot shown: it is not published.'
			);
			await expect( canvasTitles( canvas ) ).toHaveText( [
				'cx149 Gamma',
				'cx149 Beta',
			] );
			// The page is as it was: opening it changed nothing.
			expect(
				await page.evaluate( () =>
					window.wp.data.select( 'core/editor' ).isEditedPostDirty()
				)
			).toBe( false );

			await page
				.getByRole( 'button', { name: 'Remove “cx149 Alpha”' } )
				.click();
			await expect( chosen( page ) ).toHaveCount( 2 );
		} finally {
			await admin.update( 'posts', alpha.id, { status: 'publish' } );
			await admin.close();
		}
	} );

	test( 'US1 scenario 4, FR-003: with nothing chosen neither the canvas nor the page lists a record', async ( {
		page,
		browser,
	} ) => {
		const { titles, text } = await pageTitles( browser, 'empty' );
		expect( titles ).toEqual( [] );
		expect( text ).toContain( 'cx149 none' );

		const canvas = await edit( page, 'empty' );
		await select( page );
		await expect(
			page.getByText( 'Choose the records to show.' )
		).toBeVisible();
		await expect( canvas.getByText( 'No results found.' ) ).toBeVisible( {
			timeout: 30000,
		} );
		await expect( canvas.getByText( 'cx149 none' ) ).toBeVisible();
		await expect( canvasTitles( canvas ) ).toHaveCount( 0 );
	} );

	test( 'FR-001: "Change design" keeps the chosen records', async ( {
		page,
	} ) => {
		const canvas = await edit( page, 'design' );
		await select( page );
		await expect( canvasTitles( canvas ) ).toHaveCount( 2 );
		const before = await page.evaluate( () =>
			window.wp.data
				.select( 'core/block-editor' )
				.getBlocks()
				.map( ( { clientId } ) => clientId )
		);

		await page.getByRole( 'button', { name: 'Change design' } ).click();
		await page
			.locator( '.block-library-query-pattern__selection-content' )
			.getByRole( 'option' )
			.first()
			.click();

		await expect
			.poll( () =>
				page.evaluate(
					() =>
						window.wp.data
							.select( 'core/block-editor' )
							.getBlocks()[ 0 ].clientId
				)
			)
			.not.toBe( before[ 0 ] );
		// The new design is a pattern, whose settings WordPress opens with "Edit pattern".
		await page
			.getByRole( 'button', { name: 'Edit pattern' } )
			.first()
			.click();
		await expect( chosen( page ) ).toHaveText( [
			'cx149 Beta',
			'cx149 Gamma',
		] );
		expect( ( await attributesOf( page ) ).query ).toMatchObject( {
			postType: 'post',
			inherit: false,
			corexChosen: [ site.posts[ 1 ].id, site.posts[ 2 ].id ],
		} );
	} );

	test( 'US1, FR-001: another Query Loop becomes one of chosen records and keeps its post type', async ( {
		page,
	} ) => {
		await edit( page, 'change' );
		await select( page );
		await page
			.locator( '.block-editor-block-variation-transforms' )
			.getByLabel( 'Chosen records' )
			.click();

		await expect( page.getByLabel( 'Post type' ) ).toHaveValue( 'page' );
		expect( ( await attributesOf( page ) ).query ).toEqual( {
			perPage: 10,
			postType: 'page',
			inherit: false,
			corexChosen: [],
		} );
	} );
} );

/**
 * What a visitor sees of each list on a page: every card, its title and link, and its thumbnail, each
 * measured from the list's own corner.
 *
 * @param {import('@playwright/test').Page} page
 * @param {string[]}                        names The lists, by their class.
 * @return {Promise<Object>} The measurements, by list.
 */
const measure = ( page, names ) =>
	page.evaluate( ( lists ) => {
		const read = ( element, origin ) => {
			if ( ! element ) {
				return null;
			}
			const box = element.getBoundingClientRect();
			const style = window.getComputedStyle( element );

			return {
				box: [
					box.x - origin.x,
					box.y - origin.y,
					box.width,
					box.height,
				].map( ( number ) => Math.round( number * 2 ) / 2 ),
				look: [
					'color',
					'backgroundColor',
					'boxShadow',
					'borderRadius',
					'fontFamily',
					'fontSize',
					'fontWeight',
					'lineHeight',
					'letterSpacing',
					'textAlign',
					'textDecorationLine',
					'textDecorationThickness',
				].map( ( name ) => `${ name }: ${ style[ name ] }` ),
			};
		};

		return Object.fromEntries(
			lists.map( ( name ) => {
				const root = document.querySelector( `.${ name }` );
				const origin = root.getBoundingClientRect();

				return [
					name,
					{
						list: [ origin.x, origin.width, origin.height ].map(
							( number ) => Math.round( number * 2 ) / 2
						),
						cards: [
							...root.querySelectorAll( `.${ name }__item` ),
						].map( ( card ) => {
							const title = card.querySelector(
								`.${ name }__title`
							);
							const link = title.querySelector( 'a' );

							return {
								tag: `${ card.localName } ${ title.localName }`,
								text: link.textContent,
								href: link.href,
								card: read( card, origin ),
								title: read( title, origin ),
								link: read( link, origin ).look,
								picture: read(
									card.querySelector( 'img' ),
									origin
								)?.box,
							};
						} ),
					},
				];
			} )
		);
	}, names );

async function measured( browser, name, lists ) {
	const found = {};
	for ( const arabic of [ false, true ] ) {
		for ( const width of WIDTHS ) {
			const { context, page } = await visit( browser, name, {
				width,
				arabic,
			} );
			await page.evaluate( async () => {
				document
					.querySelectorAll( 'img' )
					.forEach( ( image ) => ( image.loading = 'eager' ) );
				await Promise.all(
					[ ...document.images ].map( ( image ) =>
						image.decode().catch( () => {} )
					)
				);
				await document.fonts.ready;
			} );
			found[ `${ width }px ${ arabic ? 'rtl' : 'ltr' }` ] = await measure(
				page,
				lists
			);
			await context.close();
		}
	}

	return found;
}

test.describe( 'the retired lists', () => {
	test.use( {
		storageState: STORAGE_STATE,
		viewport: { width: 1280, height: 1000 },
		actionTimeout: 30000,
	} );
	test.setTimeout( SLOW );

	for ( const [ name, lists ] of [
		[ 'retired', [ 'corex-posts', 'corex-projects' ] ],
		[ 'coloured', [ 'corex-posts' ] ],
	] ) {
		test( `US1 scenario 5, FR-007: the ${ name } lists stay as saved until "Replace with a Query Loop" is pressed, and look the same after it`, async ( {
			page,
			browser,
		} ) => {
			const before = await measured( browser, name, lists );
			for ( const list of lists ) {
				expect(
					before[ '1280px ltr' ][ list ].cards.length
				).toBeGreaterThan( 1 );
			}

			const canvas = await edit( page, name );
			await expect(
				canvas.locator( `.${ lists.at( -1 ) }__item` ).first()
			).toBeVisible();
			expect(
				await page.evaluate( () =>
					window.wp.data.select( 'core/editor' ).isEditedPostDirty()
				)
			).toBe( false );

			for ( const at of lists.keys() ) {
				await select( page, at );
				await page
					.getByRole( 'button', {
						name: 'Replace with a Query Loop',
					} )
					.click();
			}
			expect(
				await page.evaluate( () =>
					window.wp.data
						.select( 'core/block-editor' )
						.getBlocks()
						.map( ( block ) => block.name )
				)
			).toEqual( lists.map( () => 'core/query' ) );
			await save( page );

			expect( await measured( browser, name, lists ) ).toEqual( before );
		} );
	}

	test( 'FR-007, FR-091: their stylesheets load only where a list of theirs is', async ( {
		browser,
	} ) => {
		const sheets = async ( name ) => {
			const { context, page } = await visit( browser, name );
			const found = await page
				.locator(
					'#corex-posts-style-css, #corex-posts-style-inline-css, #corex-projects-style-css, #corex-projects-style-inline-css'
				)
				.count();
			await context.close();

			return found;
		};

		// Replaced by the test before this one: no retired block is left on the page.
		expect( await sheets( 'retired' ) ).toBe( 2 );
		expect( await sheets( 'plain' ) ).toBe( 0 );
	} );
} );
