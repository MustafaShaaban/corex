/**
 * The carousel's tokens (spec 149 slice 3; FR-080 to FR-087): what the theme ships, what the block's sheets fall back to,
 * what the fixture client theme changes, and that the sheets hold no value of their own. What each token draws is measured
 * in `tests/e2e/carousel.spec.js`.
 */
const { readFileSync } = require( 'node:fs' );
const { join } = require( 'node:path' );

const read = ( file ) =>
	readFileSync( join( __dirname, '..', file ), 'utf8' ).replace(
		/\r\n/g,
		'\n'
	);
const tokensOf = ( file ) =>
	JSON.parse( read( file ) ).settings.custom.carousel ?? {};
const withoutComments = ( css ) =>
	css.replace( /\/\*[\s\S]*?\*\/|\/\/.*$/gm, '' );

/** Design 149-D1, `design/handoffs/spec-149-carousel.md`: those the block reads so far. */
const APPROVED = {
	gap: 'var(--wp--preset--spacing--40)',
	peek: '2.5rem',
	tabletWidth: '782px',
	desktopWidth: '1200px',
};

const SHEET = withoutComments(
	read( 'addons/corex-ui/src/Blocks/carousel/_row.scss' ) +
		read( 'addons/corex-ui/src/Blocks/carousel/style.scss' ) +
		read( 'addons/corex-ui/src/Blocks/carousel/editor.scss' )
);
const WIDTHS = withoutComments(
	read( 'addons/corex-ui/assets/carousel-widths.css' )
);

/**
 * @param {string} css A sheet.
 * @return {string} The sheet with every `var()` taken out, and its fallback with it.
 */
function withoutVars( css ) {
	let left = css;
	let before;
	// The innermost calls first, then those that held them.
	do {
		before = left;
		left = left.replace( /\b(?:var|calc)\([^()]*\)/g, '' );
	} while ( left !== before );

	return left;
}

describe( 'FR-080, FR-084, FR-087: the tokens', () => {
	test( 'theme.json ships each with its approved value', () => {
		expect( tokensOf( 'theme/theme.json' ) ).toEqual( APPROVED );
	} );

	test( 'the sheet reads each on the root of a carousel with sizes, and falls back to the approved value', () => {
		expect( SHEET ).toContain(
			'--corex-carousel-gap: var(--wp--custom--carousel--gap, var(--wp--preset--spacing--40, 1.5rem));'
		);
		expect( SHEET ).toContain(
			`--corex-carousel-peek: var(--wp--custom--carousel--peek, ${ APPROVED.peek });`
		);
	} );

	test( 'PHP falls back to the widths the sheet is written with', () => {
		const php = read( 'addons/corex-ui/src/Blocks/CarouselWidthStyle.php' );

		expect( php ).toContain( `TABLET = '${ APPROVED.tabletWidth }';` );
		expect( php ).toContain( `DESKTOP = '${ APPROVED.desktopWidth }';` );
		expect( WIDTHS.match( /\d+px/g ) ).toEqual( [
			APPROVED.tabletWidth,
			APPROVED.tabletWidth,
			APPROVED.desktopWidth,
			APPROVED.desktopWidth,
		] );
	} );
} );

describe( 'FR-085: what a client theme can change', () => {
	test( 'the fixture theme sets every token, each unlike its default', () => {
		const set = tokensOf(
			'tests/e2e/fixtures/themes/corex-e2e-carousel-child/theme.json'
		);

		expect( Object.keys( set ) ).toEqual( Object.keys( APPROVED ) );
		Object.entries( set ).forEach( ( [ name, value ] ) => {
			expect( value ).not.toBe( APPROVED[ name ] );
		} );
	} );

	const LITERAL =
		/#[\da-f]{3,8}\b(?!\{)|\b(?:rgba?|hsla?|cubic-bezier|steps)\(|(?:[1-9]|\d\.)\d*(?:px|r?em|m?s|ch)\b|\bease\b|\blinear\b/i;

	test( 'the sheets hold no length, colour, time or easing outside a fallback', () => {
		expect( withoutVars( SHEET ) ).not.toMatch( LITERAL );
		// The two widths apart, which a media condition cannot read.
		expect(
			withoutVars( WIDTHS.replace( /@media [^{]+/g, '' ) )
		).not.toMatch( LITERAL );
	} );

	test.each( [
		'a { transition: color 200ms }',
		'a { color: #123456 }',
		'a { --x: cubic-bezier(0, 0, 1, 1) }',
		'a { gap: var(--y, var(--z, 1rem)) 4px }',
		'a { inline-size: min(100%, 0.5rem) }',
	] )( 'that check finds the literal in "%s"', ( css ) => {
		expect( withoutVars( css ) ).toMatch( LITERAL );
	} );
} );
