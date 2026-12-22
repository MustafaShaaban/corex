/**
<<<<<<< HEAD
 * The hero's editor draws the page in every way to set it (spec 136 slice 9, FR-050 to FR-055; design D-3).
=======
 * The hero's editor draws the page in every way to set it (spec 136 slice 9a, FR-050 to FR-054; designs D-3).
>>>>>>> origin/main
 *
 * `parity.json` holds one of them; the others are in `tests/Fixtures/Blocks/hero-variants.json`, which
 * `tests/Unit/Ui/HeroRendererTest.php` draws on the server.
 */
const path = require( 'path' );
const {
	installStandIns,
	normalizeTree,
	parityTree,
	registeredBlock,
	renderEdit,
} = require( '../packages/build-tools/parity' );

installStandIns( jest );

const variants = require( './Fixtures/Blocks/hero-variants.json' );
const HERO = path.resolve( __dirname, '../addons/corex-ui/src/Blocks/hero' );
const metadata = require( path.join( HERO, 'block.json' ) );

<<<<<<< HEAD
describe( 'FR-050 to FR-055: the hero in the editor', () => {
=======
describe( 'FR-050 to FR-054: the hero in the editor', () => {
>>>>>>> origin/main
	require( path.join( HERO, 'index.js' ) );

	test.each( variants.map( ( variant ) => [ variant.name, variant ] ) )(
		'%s',
		( _name, { attributes, tree } ) => {
			const markup = renderEdit( registeredBlock( 'corex/hero' ).edit, {
				metadata,
				attributes,
			} );

			expect( parityTree( markup, { prefix: 'corex-hero' } ) ).toEqual( {
				tree: normalizeTree( tree ),
				errors: [],
			} );
		}
	);
} );
