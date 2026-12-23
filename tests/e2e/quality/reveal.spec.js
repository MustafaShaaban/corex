/**
 * A page whose sections reveal (spec 149, FR-055, SC-003): its layout shift is 0, and its largest paint is the element it is
 * without the setting and does not wait for the movement of the first screen, which starts at nothing on this page.
 *
 * `seed-quality-site.php` makes the page. The one without the setting is the same page with its marks taken out on the way.
 */
const { test, expect } = require( '@playwright/test' );

const { PHONE, DESKTOP } = require( './site' );

const ADDRESS = '/reveal/';
/** The time of the movement, in milliseconds: as long as a client may set, so that a paint that waits for it is far off. */
const DURATION = 4000;

test.use( {
	storageState: { cookies: [], origins: [] },
	reducedMotion: 'no-preference',
} );

/**
 * @param {import('@playwright/test').Page} page        The page.
 * @param {boolean}                         isRevealing Whether its blocks have the setting.
 * @return {Promise<{opened: string[], largest: string, wait: number, shift: number}>} The strength each block that moved as the page
 *         opened is set to start at, the largest paint, how long after the first it came, and what shifted to the end of a scroll.
 */
async function measure( page, isRevealing ) {
	await page.route( `**${ ADDRESS }`, async ( route ) => {
		const response = await route.fetch();
		const html = ( await response.text() ).replace(
			'</head>',
			`<style>.quality-reveal { --corex-reveal-duration: ${ DURATION }ms; }</style></head>`
		);
		await route.fulfill( {
			response,
			body: isRevealing
				? html
				: html.replace( / data-corex-reveal(-turn)?="[^"]*"/g, '' ),
		} );
	} );
	// A font that comes late moves the page by itself.
	await page.route( /\.woff2?(\?|$)/, ( route ) => route.abort() );
	await page.addInitScript( () => {
		window.seen = { shift: 0, opened: [] };
		document.addEventListener( 'animationstart', ( event ) => {
			if ( event.animationName === 'corex-reveal' ) {
				window.seen.opened.push(
					window
						.getComputedStyle( event.target )
						.getPropertyValue( '--corex-reveal-opacity-start' )
						.trim()
				);
			}
		} );
		const watch = ( type, note ) =>
			new window.PerformanceObserver( ( list ) =>
				list.getEntries().forEach( note )
			).observe( { type, buffered: true } );
		watch( 'layout-shift', ( { value } ) => {
			window.seen.shift += value;
		} );
		watch( 'largest-contentful-paint', ( { element, startTime } ) => {
			window.seen.largest = element?.textContent.trim().slice( 0, 80 );
			window.seen.at = startTime;
		} );
	} );
	await page.goto( ADDRESS, { waitUntil: 'load' } );
	await page.waitForTimeout( DURATION + 500 );
	const { opened, largest, wait } = await page.evaluate( () => ( {
		opened: window.seen.opened,
		largest: window.seen.largest,
		wait:
			window.seen.at -
			performance.getEntriesByName( 'first-contentful-paint' )[ 0 ]
				.startTime,
	} ) );
	const shift = await page.evaluate( async () => {
		for ( let y = 0; y < document.documentElement.scrollHeight; y += 300 ) {
			window.scrollTo( 0, y );
			await new Promise( ( resolve ) => setTimeout( resolve, 60 ) );
		}

		return window.seen.shift;
	} );

	return { opened, largest, wait, shift };
}

for ( const viewport of [ PHONE, DESKTOP ] ) {
	test( `the page of sections that reveal keeps still, and paints its largest element as soon, at ${ viewport.width }px`, async ( {
		page,
		context,
	} ) => {
		await page.setViewportSize( viewport );
		const moving = await measure( page, true );
		await expect( page.locator( '[data-corex-reveal]' ) ).toHaveCount( 9 );
		const other = await context.newPage();
		await other.setViewportSize( viewport );
		const still = await measure( other, false );

		// The first screen moves, and from the hardest start there is; nothing on the other page does.
		expect( moving.opened ).toEqual( [ '0' ] );
		expect( still.opened ).toEqual( [] );
		expect( moving.shift ).toBe( 0 );
		expect( still.largest ).toContain( 'A section of a page' );
		expect( moving.largest ).toBe( still.largest );
		expect( moving.wait ).toBeLessThan( DURATION / 4 );
	} );
}
