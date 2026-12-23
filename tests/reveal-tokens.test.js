/**
 * The tokens of blocks that reveal (spec 149 slice 6; FR-080 to FR-087): what the theme ships, what the sheet and the script
 * fall back to, what the fixture client theme changes, and what the README of corex-ui says of each.
 */
const { readFileSync } = require( 'node:fs' );
const { join } = require( 'node:path' );

const read = ( file ) =>
	readFileSync( join( __dirname, '..', file ), 'utf8' ).replace(
		/\r\n/g,
		'\n'
	);
const tokensOf = ( file ) =>
	JSON.parse( read( file ) ).settings.custom.reveal ?? {};
const property = ( name ) =>
	name.replace( /[A-Z]/g, ( letter ) => `-${ letter.toLowerCase() }` );

/** Design 149-D3, `design/handoffs/spec-149-motion.md`. */
const APPROVED = {
	distance: '1.5rem',
	opacityStart: '0.9',
	duration: '500ms',
	easing: 'cubic-bezier(0.2, 0, 0, 1)',
	stagger: '80ms',
	staggerMax: '400ms',
	threshold: '0.15',
};

/** The sheet, without what it says of itself. */
const SHEET = read( 'addons/corex-ui/src/Blocks/shared/reveal.scss' ).replace(
	/\/\*[\s\S]*?\*\/|\/\/.*$/gm,
	''
);

describe( 'FR-080, FR-084, FR-087: the tokens', () => {
	test( 'theme.json ships each with its approved value, the distance as spacing 40', () => {
		const theme = JSON.parse( read( 'theme/theme.json' ) ).settings;

		expect( theme.custom.reveal ).toEqual( {
			...APPROVED,
			distance: 'var(--wp--preset--spacing--40)',
		} );
		expect(
			theme.spacing.spacingSizes.find( ( { slug } ) => slug === '40' )
				.size
		).toBe( APPROVED.distance );
	} );

	test.each( Object.entries( APPROVED ) )(
		'the sheet reads %s on the block, and falls back to the approved value',
		( name, value ) => {
			expect( SHEET ).toContain(
				`--corex-reveal-${ property(
					name
				) }: var(--wp--custom--reveal--${ property(
					name
				) }, ${ value });`
			);
		}
	);

	test( 'a class wins over them: they have no weight of their own', () => {
		expect( SHEET ).toMatch(
			/:where\(\[data-corex-reveal\]\) \{\s*--corex-reveal-distance:/
		);
	} );
} );

describe( 'FR-085: what a client theme can change', () => {
	test( 'the fixture theme sets every token, each unlike its default', () => {
		const set = tokensOf(
			'tests/e2e/fixtures/themes/corex-e2e-reveal-child/theme.json'
		);

		expect( Object.keys( set ) ).toEqual( Object.keys( APPROVED ) );
		Object.entries( set ).forEach( ( [ name, value ] ) => {
			expect( value ).not.toBe( APPROVED[ name ] );
		} );
	} );

	// With every `var()` taken out, and its fallback with it.
	const withoutVars = ( css ) =>
		css.replace( /var\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)/g, '' );
	const LITERAL =
		/#[\da-f]{3,8}\b|\b(?:rgba?|hsla?|cubic-bezier|steps)\(|\d(?:px|r?em|m?s|vw|vh|ch)\b|\bease\b|\blinear\b/i;

	/** The one time that is not a look: how long a movement and its wait are at most. */
	const LONGEST = /--corex-reveal-longest: (\d+)ms;/;

	test( 'the sheet holds no length, colour, time or easing outside a fallback', () => {
		expect(
			withoutVars( SHEET )
				// In a selector, not a value: the numbers of the turns.
				.replace( /#\{\$\w+\}/g, '' )
				.replace( LONGEST, '' )
		).not.toMatch( LITERAL );
	} );

	test( 'as the page opens a movement lasts no longer than on scroll', () => {
		const [ , onScroll ] = /LONGEST = (\d+);/.exec(
			read( 'addons/corex-ui/src/Blocks/shared/motion.js' )
		);

		expect( SHEET.match( LONGEST )[ 1 ] ).toBe( onScroll );
	} );

	test.each( [
		'a { animation: b 200ms }',
		'a { translate: 0 24px }',
		'a { --x: cubic-bezier(0, 0, 1, 1) }',
	] )( 'that check finds the literal in "%s"', ( css ) => {
		expect( withoutVars( css ) ).toMatch( LITERAL );
	} );
} );

test.each( [ '`data-corex-reveal`', '`data-corex-reveal-turn`' ] )(
	'FR-083: the README of corex-blocks names %s too',
	( name ) => {
		expect( read( 'plugins/corex-blocks/README.md' ) ).toContain( name );
	}
);

describe( 'FR-083: the public contract, in the README of corex-ui', () => {
	const section = read( 'addons/corex-ui/README.md' )
		.split( /^### /m )
		.find( ( text ) => text.startsWith( 'Blocks that reveal' ) );

	test.each( [
		'`corex_reveal_blocks`',
		'`data-corex-reveal`',
		'`data-corex-reveal-turn`',
		...Object.entries( APPROVED ).map( ( [ name, value ] ) =>
			name === 'distance'
				? '| `distance` | spacing 40 (`1.5rem`) |'
				: `| \`${ name }\` | \`${ value }\` |`
		),
	] )( 'names %s', ( name ) => {
		expect( section ).toContain( name );
	} );
} );
