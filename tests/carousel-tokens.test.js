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

/** Design 149-D1, `design/handoffs/spec-149-carousel.md`. */
const APPROVED = {
	gap: 'var(--wp--preset--spacing--40)',
	peek: '2.5rem',
	fadeSize: 'min(6rem, 10vw)',
	arrowSize: '2.75rem',
	arrowIconSize: '1.25rem',
	arrowColor: 'var(--wp--preset--color--ink)',
	arrowBackground: 'var(--wp--preset--color--surface-raised)',
	arrowBackgroundHover: 'var(--wp--preset--color--surface-alt)',
	arrowBackgroundActive: 'var(--wp--preset--color--surface-strong)',
	arrowBorder: '1px solid var(--wp--preset--color--border)',
	arrowRadius: 'var(--wp--custom--radius--full)',
	arrowInset: 'var(--wp--preset--spacing--30)',
	arrowGap: 'var(--wp--preset--spacing--20)',
	arrowColorDisabled: 'var(--wp--preset--color--border)',
	arrowBackgroundDisabled: 'transparent',
	arrowBorderColorDisabled: 'var(--wp--preset--color--surface-strong)',
	dotSize: '0.5rem',
	dotSizeCurrent: '1.25rem',
	dotTarget: '1.5rem',
	dotGap: '0',
	dotColor: 'var(--wp--preset--color--border)',
	dotColorCurrent: 'var(--wp--preset--color--accent)',
	dotRadius: 'var(--wp--custom--radius--full)',
	controlsGap: 'var(--wp--preset--spacing--30)',
	controlsOffset: 'var(--wp--preset--spacing--40)',
	pauseSize: '3rem',
	pauseColor: 'var(--wp--preset--color--ink)',
	pauseBackground: 'var(--wp--preset--color--surface-raised)',
	pauseBackgroundActive: 'var(--wp--preset--color--surface-strong)',
	pauseBorderColorActive: 'var(--wp--preset--color--ink)',
	pauseRadius: 'var(--wp--custom--radius--md)',
	pauseInsetBlock: '0',
	pauseInsetInline: 'var(--wp--preset--spacing--20)',
	slideDuration: '320ms',
	slideEasing: 'cubic-bezier(0.2, 0, 0, 1)',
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
	let left = '';
	let depth = 0;
	for ( const part of css.split( /(\bvar\(|[()])/ ) ) {
		const isInside = depth > 0;
		if ( part === 'var(' || ( isInside && part === '(' ) ) {
			depth++;
		} else if ( isInside && part === ')' ) {
			depth--;
		}
		left += isInside || depth > 0 ? '' : part;
	}

	return left;
}

describe( 'FR-080, FR-084, FR-087: the tokens', () => {
	test( 'theme.json ships each with its approved value', () => {
		expect( tokensOf( 'theme/theme.json' ) ).toEqual( APPROVED );
	} );

	/** The literal each preset of a default ends in, where a theme has none of them (FR-080, FR-087). */
	const LAST = {
		'--wp--preset--spacing--20': '0.5rem',
		'--wp--preset--spacing--30': '1rem',
		'--wp--preset--spacing--40': '1.5rem',
		'--wp--custom--radius--md': '0.625rem',
		'--wp--custom--radius--full': '9999px',
		'--wp--preset--color--ink': 'currentcolor',
		'--wp--preset--color--border': 'currentcolor',
		'--wp--preset--color--accent': 'currentcolor',
		'--wp--preset--color--surface-raised': 'transparent',
		'--wp--preset--color--surface-alt': 'transparent',
		'--wp--preset--color--surface-strong': 'transparent',
	};
	const kebab = ( name ) =>
		name.replace( /[A-Z]/g, ( letter ) => `-${ letter.toLowerCase() }` );

	test.each(
		Object.entries( APPROVED ).filter(
			( [ name ] ) => ! name.endsWith( 'Width' )
		)
	)(
		'the sheet reads %s on the root of a new carousel, and falls back to the approved value and then to a literal',
		( name, value ) => {
			const fallback = value.replace(
				/var\((--[\w-]+)\)/,
				( _call, preset ) =>
					`var(${ preset }, ${
						// An edge or an icon stays to be seen, whatever its colour.
						/^(?!.*Background).*Color/.test( name )
							? 'currentcolor'
							: LAST[ preset ]
					})`
			);

			expect( SHEET ).toContain(
				`--corex-carousel-${ kebab(
					name
				) }: var(--wp--custom--carousel--${ kebab(
					name
				) }, ${ fallback });`
			);
		}
	);

	test( 'PHP falls back to the widths the sheet is written with', () => {
		const php = read( 'addons/corex-ui/src/Blocks/CarouselWidthStyle.php' );

		expect( php ).toContain( `TABLET = '${ APPROVED.tabletWidth }';` );
		expect( php ).toContain( `DESKTOP = '${ APPROVED.desktopWidth }';` );
		expect( WIDTHS.match( /[1-9]\d*px/g ) ).toEqual( [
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
		/#[\da-f]{3,8}\b(?!\{)|\b(?:rgba?|hsla?|cubic-bezier|steps)\(|(?:[1-9]|\d\.)\d*(?:px|r?em|m?s|ch)\b|\bease\b|\blinear\b(?!-gradient)/i;

	test( 'the sheets hold no length, colour, time or easing outside a fallback', () => {
		// The width the arrows need beside the row apart: a condition, whichever way it is asked.
		const narrow = /\((?:100% - 16rem|16rem - 100%)\) \* 99999/g;
		expect( SHEET.match( narrow ) ).toHaveLength( 2 );
		expect( withoutVars( SHEET.replace( narrow, '' ) ) ).not.toMatch(
			LITERAL
		);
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
		'a { inline-size: calc(100% - 4px) }',
		'a { transition-timing-function: linear }',
	] )( 'that check finds the literal in "%s"', ( css ) => {
		expect( withoutVars( css ) ).toMatch( LITERAL );
	} );
} );
