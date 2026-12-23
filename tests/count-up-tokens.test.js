/**
 * The tokens of figures that count up, and their public contract (spec 149 slice 5; FR-045, FR-080 to FR-087): what the
 * theme ships, what the stat's sheet and the script fall back to, what the fixture client theme changes, and the
 * example in the README of corex-ui, which is run here as it is written. `tests/Integration/Blocks/CountUpTest.php` runs
 * the block of the same example on WordPress.
 */
const { readFileSync } = require( 'node:fs' );
const { join } = require( 'node:path' );

const read = ( file ) =>
	readFileSync( join( __dirname, '..', file ), 'utf8' ).replace(
		/\r\n/g,
		'\n'
	);
const tokensOf = ( file ) =>
	JSON.parse( read( file ) ).settings.custom.countUp ?? {};

/** Design 149-D3, `design/handoffs/spec-149-motion.md`. */
const APPROVED = {
	duration: '1200ms',
	easing: 'cubic-bezier(0.2, 0, 0, 1)',
	threshold: '0.5',
};

/** The stat's own sheet, without what it says of itself. */
const SHEET = read( 'addons/corex-ui/src/Blocks/stat/style.scss' ).replace(
	/\/\*[\s\S]*?\*\/|\/\/.*$/gm,
	''
);

/**
 * @param {string} css A sheet.
 * @return {string} The sheet with every `var()` taken out, and its fallback with it.
 */
function withoutVars( css ) {
	const inner = /var\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)/g;

	return css.replace( inner, '' );
}

describe( 'FR-080, FR-084, FR-087: the tokens', () => {
	test( 'theme.json ships each with its approved value', () => {
		expect( tokensOf( 'theme/theme.json' ) ).toEqual( APPROVED );
	} );

	test( 'the stat’s sheet reads each on its root, and falls back to the approved value', () => {
		Object.entries( APPROVED ).forEach( ( [ name, value ] ) => {
			expect( SHEET ).toContain(
				`--corex-count-up-${ name }: var(--wp--custom--count-up--${ name }, ${ value });`
			);
		} );
	} );

	test( 'the script falls back to the approved values', () => {
		const script = read( 'addons/corex-ui/src/Blocks/shared/count-up.js' );

		expect( script ).toContain( 'const DURATION = 1200;' );
		expect( script ).toContain( `const EASING = '${ APPROVED.easing }';` );
		expect( script ).toContain( 'const THRESHOLD = 0.5;' );
	} );
} );

describe( 'FR-085: what a client theme can change', () => {
	const FIXTURE =
		'tests/e2e/fixtures/themes/corex-e2e-count-up-child/theme.json';

	test( 'the fixture theme sets every token, each unlike its default', () => {
		const set = tokensOf( FIXTURE );

		expect( Object.keys( set ) ).toEqual( Object.keys( APPROVED ) );
		Object.entries( set ).forEach( ( [ name, value ] ) => {
			expect( value ).not.toBe( APPROVED[ name ] );
		} );
	} );

	const LITERAL =
		/#[\da-f]{3,8}\b|\b(?:rgba?|hsla?|cubic-bezier|steps)\(|\d(?:px|r?em|m?s|vw|vh|ch)\b|\bease\b|\blinear\b/i;

	test( 'the stat’s sheet holds no length, colour, time or easing outside a fallback', () => {
		expect( withoutVars( SHEET ) ).not.toMatch( LITERAL );
	} );

	test.each( [
		'a { transition: color 200ms }',
		'a { color: #123456 }',
		'a { --x: cubic-bezier(0, 0, 1, 1) }',
		'a { gap: var(--y, 1rem) 4px }',
	] )( 'that check finds the literal in "%s"', ( css ) => {
		expect( withoutVars( css ) ).toMatch( LITERAL );
	} );
} );

describe( 'FR-045, FR-083: the public contract, in the README of corex-ui', () => {
	const section = () =>
		read( 'addons/corex-ui/README.md' )
			.split( /^### /m )
			.find( ( text ) => text.startsWith( 'Figures that count up' ) ) ??
		'';
	const example = ( language ) =>
		new RegExp( `\`\`\`${ language }\\n([\\s\\S]*?)\`\`\`` ).exec(
			section()
		)?.[ 1 ];

	test( 'names the handle, the attribute, and every token with its default', () => {
		expect( section() ).toContain( '`corex-count-up`' );
		expect( section() ).toContain( '`data-corex-count-up`' );
		Object.entries( APPROVED ).forEach( ( [ name, value ] ) => {
			expect( section() ).toContain(
				`| \`${ name }\` | \`${ value }\` |`
			);
		} );
	} );

	test( 'its block loads the script by the handle', () => {
		expect( JSON.parse( example( 'json' ) ).viewScript ).toBe(
			'corex-count-up'
		);
	} );

	test( 'its markup is a figure the script counts', () => {
		const watched = [];
		window.matchMedia = () => ( {
			matches: false,
			addEventListener: () => {},
		} );
		window.IntersectionObserver = class {
			observe( element ) {
				watched.push( element.textContent );
			}
		};
		window.KeyframeEffect = class {
			getComputedTiming = () => ( { progress: 0 } );
		};
		window.Animation = class {};
		window.Range.prototype.getClientRects = () => [];
		document.body.innerHTML = example( 'html' );
		require( '../addons/corex-ui/src/Blocks/shared/count-up.js' );

		expect( watched ).toEqual( [ '1,300+' ] );
	} );
} );
