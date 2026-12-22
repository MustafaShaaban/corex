/**
 * `.wp-env.json` gives the container what CoreX needs to start (DECISIONS #736).
 *
 * This exists because the configuration mapped three plugins and the theme for six months and CoreX
 * never ran in it. A CoreX plugin loads its classes from the autoloader two directories above
 * itself, which in the container is `wp-content/vendor/autoload.php`; that folder was not mapped, a
 * plugin that finds no autoloader stays dormant by design, and `wp plugin list` went on saying
 * "active". Nothing in CI starts wp-env, so nothing noticed.
 *
 * The root autoloader's paths are relative to the folder that holds `vendor/`. So the rule the
 * configuration has to keep is one sentence: every directory `composer.json` autoloads from sits
 * under `wp-content/` at the same relative path it has in the repository. These tests read the
 * mounts the way wp-env derives them and hold the file to that rule, so an add-on or plugin added to
 * `composer.json` and not to `.wp-env.json` fails here and not in somebody's container.
 */
const fs = require( 'node:fs' );
const path = require( 'node:path' );

const repositoryRoot = path.resolve( __dirname, '..' );

/**
 * A repository file, parsed.
 *
 * @param {string} name Its path from the repository root.
 * @return {Object} The parsed JSON.
 */
function readJson( name ) {
	return JSON.parse(
		fs.readFileSync( path.join( repositoryRoot, name ), 'utf8' )
	);
}

/**
 * A path as written in either file, without `./` in front or `/` behind.
 *
 * @param {string} written The path as the file has it.
 * @return {string} The same path, comparable.
 */
function tidy( written ) {
	return written.replace( /^\.\//, '' ).replace( /\/+$/, '' );
}

/**
 * Where wp-env mounts each source: a plugin under `wp-content/plugins/<folder>`, a theme under
 * `wp-content/themes/<folder>`, a mapping where it says.
 *
 * @param {Object} config The parsed `.wp-env.json`.
 * @return {Map<string,string>} Container path to repository path.
 */
function mounts( config ) {
	const found = new Map();

	for ( const plugin of config.plugins ?? [] ) {
		found.set(
			`wp-content/plugins/${ path.posix.basename( tidy( plugin ) ) }`,
			tidy( plugin )
		);
	}

	for ( const theme of config.themes ?? [] ) {
		found.set(
			`wp-content/themes/${ path.posix.basename( tidy( theme ) ) }`,
			tidy( theme )
		);
	}

	for ( const [ inside, source ] of Object.entries(
		config.mappings ?? {}
	) ) {
		found.set( tidy( inside ), tidy( source ) );
	}

	return found;
}

/**
 * The repository path a container path is served from, or null when nothing mounted holds it.
 *
 * @param {Map<string,string>} mounted What `mounts()` returned.
 * @param {string}             inside  A path in the container, from `wp-content/`.
 * @return {string|null} The repository path behind it.
 */
function servedFrom( mounted, inside ) {
	for ( const [ mountPoint, source ] of mounted ) {
		if ( inside === mountPoint ) {
			return source;
		}

		if ( inside.startsWith( `${ mountPoint }/` ) ) {
			return `${ source }${ inside.slice( mountPoint.length ) }`;
		}
	}

	return null;
}

const mounted = mounts( readJson( '.wp-env.json' ) );
const autoloaded = Object.entries(
	readJson( 'composer.json' ).autoload[ 'psr-4' ]
).map( ( [ namespace, directory ] ) => [ namespace, tidy( directory ) ] );

describe( 'the wp-env configuration', () => {
	it( 'puts the root autoloader where a CoreX plugin looks for it', () => {
		expect( servedFrom( mounted, 'wp-content/vendor/autoload.php' ) ).toBe(
			'vendor/autoload.php'
		);
	} );

	it.each( autoloaded )(
		'holds the classes of %s where the root autoloader expects them',
		( namespace, directory ) => {
			expect( servedFrom( mounted, `wp-content/${ directory }` ) ).toBe(
				directory
			);
		}
	);

	it.each( [ 'composer.json', 'composer.lock' ] )(
		'gives Composer in the container the root %s, to install without PHP on the host',
		( file ) => {
			expect( servedFrom( mounted, `wp-content/${ file }` ) ).toBe(
				file
			);
		}
	);

	it( 'names the theme corex, as every other setup does', () => {
		expect( servedFrom( mounted, 'wp-content/themes/corex' ) ).toBe(
			'theme'
		);
	} );

	it( 'maps nothing the repository does not hold', () => {
		const missing = [ ...mounted.values() ].filter(
			( source ) =>
				// `vendor/` is written by `composer install` and is not in git.
				source !== 'vendor' &&
				! fs.existsSync( path.join( repositoryRoot, source ) )
		);

		expect( missing ).toEqual( [] );
	} );
} );
