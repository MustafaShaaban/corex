#!/usr/bin/env node
/**
 * Shared-host `dist` builder (spec 061, FR-061-06).
 *
 * Assembles a flat, deployable WordPress tree in `dist/` from repo SOURCE — never from the local
 * symlinked/junctioned `wp/wp-content/`. The result is what a shared host / cPanel / Azure SFTP deploy receives.
 *
 * Build entry: `npm run build:dist [-- --client=acme] [--with-plugin=<folder>]… [--pdf-fonts=all] [--zip] [--dry-run]`
 * Verify:      `npm run verify:dist`
 *
 * Design: the planning logic (`buildPlan`) and the verifier (`verifyDist`) are pure and exported so they can be
 * unit-tested without copying WordPress core. The CLI wires them to the filesystem.
 *
 * What goes in:
 *   - WordPress core from `wp/` (wp-admin, wp-includes, root loaders) — EXCLUDING wp-content, wp-config.php
 *     and .htaccess, which belong to the host.
 *   - wp-content/plugins: the framework plugins (plugins/*) + add-ons (addons/corex-*), as real folders.
 *   - wp-content/themes: the CoreX parent theme (theme/) + the client theme (when --client is given).
 *   - the client plugin from sites/<client>/ (when --client is given).
 *   - wp-content/packages/cli: the CLI package, so `wp corex` exists on the host.
 *   - wp-content/vendor: the production packages and an autoloader generated for this layout by Composer,
 *     inside the package (see shared-host-dist-autoload.mjs). The checkout's vendor/ is not copied. What a
 *     package ships that the artifact may never hold (its own .github, tests) is removed after the install.
 *     The PDF library keeps the fonts for Latin, Greek, Cyrillic, Hebrew and Arabic text; `--pdf-fonts=all`
 *     keeps every font it ships, which is most of the package's weight.
 *   - a corex-release.json manifest.
 *
 * What is always excluded: .git, .github, node_modules, tests, dev tooling, env/secrets, uploads, wp-config.php,
 * .htaccess, debug.log, caches, and agent/.claude state. `dist/` itself is git-ignored and never committed.
 *
 * Needs `composer` on the PATH to build and `php` on the PATH to verify.
 */

import {
	existsSync,
	mkdirSync,
	rmSync,
	cpSync,
	writeFileSync,
	readFileSync,
	readdirSync,
	statSync,
} from 'node:fs';
import { join, basename, relative, resolve, sep } from 'node:path';
import { describeFolder } from './release-content-hash.mjs';
import { missingScriptTranslations } from './i18n-arabic.mjs';
import { templateOf } from './verify-client-theme.mjs';
import {
	PACKAGE_ROOT,
	planAutoload,
	installPackagedVendor,
	verifyPackagedAutoload,
} from './shared-host-dist-autoload.mjs';

/** What is in `wp/` and is not WordPress core: the content tree, and the two files a host keeps as its own. */
const NOT_CORE = [ 'wp-content', 'wp-config.php', '.htaccess' ];

/** Path segments that must never appear in the artifact (matched case-insensitively against any path part). */
export const FORBIDDEN_SEGMENTS = [
	'.git',
	'.github',
	'node_modules',
	'tests',
	'__tests__',
	'.claude',
	'.agents',
	'.specify',
	'.env',
	'wp-config.php',
	'debug.log',
	'.DS_Store',
];

/** Per-tree copy excludes (dev tooling, sources, state) — kept out of the production artifact. */
const DEV_EXCLUDES = [
	'node_modules',
	'tests',
	'__tests__',
	'.git',
	'.github',
	'.claude',
	'.agents',
	'package-lock.json',
	'phpunit.xml',
	'phpunit.xml.dist',
	'phpcs.xml',
	'phpcs.xml.dist',
	'.gitignore',
	'.editorconfig',
	'.eslintrc',
	'jest.config.js',
	'playwright.config.js',
	'composer.lock',
	'.DS_Store',
	'debug.log',
];

/**
 * What describes CoreX or a site to a developer and to nobody else: left out of every tree that is not
 * WordPress core. Each sat in a web root where anybody could fetch it, saying what is installed and at
 * which version, and nothing on a running site reads one. WordPress's own are WordPress's to ship.
 * `screenshot.fingerprint.json` says which colours the theme's preview was taken with, for a test
 * (spec 134, FR-026); the preview itself ships.
 */
const SOURCE_DESCRIPTIONS = [
	'README.md',
	'composer.json',
	'package.json',
	'screenshot.fingerprint.json',
];

/**
 * The PDF library's fonts a package keeps unless it is built with `--pdf-fonts=all`: DejaVu, which has Latin,
 * Greek, Cyrillic and Hebrew letters, and the two the library writes Arabic-script languages in.
 */
const LEAN_PDF_FONTS = [ /^DejaVu/i, /^XB Riyaz/i, /^Lateef/i ];

/** The version of what `corex-release.json` says. A site reads this one and refuses any other. */
const MANIFEST_SCHEMA = 2;

/** What `--pdf-fonts` may be: the few fonts above, or every font the library ships. */
const PDF_FONT_SETS = [ 'lean', 'all' ];

const isForbidden = ( path ) => {
	const parts = path.split( /[\\/]/ ).map( ( p ) => p.toLowerCase() );
	return FORBIDDEN_SEGMENTS.some( ( seg ) =>
		parts.includes( seg.toLowerCase() )
	);
};

/** What a site takes for the name of a plugin's or a theme's folder (`ReleaseManifest::OWNED`). */
const A_FOLDER_OF_A_RELEASE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

/**
 * Whether WordPress would see a plugin in a folder: a PHP file at its top names one.
 *
 * @param {string} folder The folder.
 * @return {boolean} Whether it holds a plugin.
 */
const holdsAPlugin = ( folder ) =>
	readdirSync( folder )
		.filter( ( entry ) => entry.endsWith( '.php' ) )
		.some( ( entry ) =>
			/^[ \t/*#@]*Plugin Name:/im.test(
				readFileSync( join( folder, entry ), 'utf8' )
			)
		);

/**
 * Refuse a folder that cannot travel in a package as a plugin (spec 107, plan D17).
 *
 * @param {string}   folder  The folder named to the builder.
 * @param {string}   name    The name it would have in `wp-content/plugins`.
 * @param {string[]} already The plugins the package holds without it.
 */
function refuseWhatIsNotAPluginToCarry( folder, name, already ) {
	if ( ! existsSync( folder ) || ! statSync( folder ).isDirectory() ) {
		throw new Error( `--with-plugin: ${ folder } is not a folder.` );
	}
	if ( ! A_FOLDER_OF_A_RELEASE.test( name ) ) {
		throw new Error(
			`--with-plugin: "${ name }" is not a name a site takes for a plugin's folder (letters, digits, dots, dashes and underscores).`
		);
	}
	if ( already.includes( name ) ) {
		throw new Error(
			`--with-plugin: the package already holds a plugin named ${ name }.`
		);
	}
	if ( ! holdsAPlugin( folder ) ) {
		throw new Error(
			`--with-plugin: no PHP file at the top of ${ name } has a "Plugin Name:" header, so WordPress would not see a plugin there.`
		);
	}
}

/**
 * Compute the build plan: the list of {from, to, kind} copy operations + the manifest. Pure — no filesystem writes.
 *
 * @param {{repoRoot:string, distDir:string, client?:string|null, version?:string, pdfFonts?:string, withPlugins?:string[]}} cfg The build inputs. `withPlugins` are folders of plugins that are neither CoreX's nor the site's own, absolute or relative to the repository.
 * @return {{copies:Array<{from:string,to:string,kind:string}>, autoload:Object, manifest:Object, warnings:string[]}} The plan.
 */
export function buildPlan( cfg ) {
	const {
		repoRoot,
		distDir,
		client = null,
		pdfFonts = 'lean',
		withPlugins = [],
	} = cfg;
	if ( ! PDF_FONT_SETS.includes( pdfFonts ) ) {
		throw new Error(
			`--pdf-fonts is ${ PDF_FONT_SETS.join( ' or ' ) }, not "${ pdfFonts }".`
		);
	}
	const copies = [];
	const warnings = [];
	const p = ( ...s ) => join( repoRoot, ...s );

	// 1. WordPress core (everything in wp/ that is core).
	if ( existsSync( p( 'wp' ) ) ) {
		for ( const entry of readdirSync( p( 'wp' ) ) ) {
			if ( NOT_CORE.includes( entry ) ) {
				continue;
			}
			copies.push( {
				from: p( 'wp', entry ),
				to: join( distDir, entry ),
				kind: 'core',
			} );
		}
	} else {
		warnings.push(
			'wp/ not found — the artifact will not include WordPress core; supply core on the target.'
		);
	}

	// 2. Framework plugins + add-ons → wp-content/plugins (real folders).
	const pluginNames = [];
	for ( const dir of [ 'plugins', 'addons' ] ) {
		if ( ! existsSync( p( dir ) ) ) {
			continue;
		}
		for ( const entry of readdirSync( p( dir ) ) ) {
			const src = p( dir, entry );
			if ( ! statSync( src ).isDirectory() ) {
				continue;
			}
			// A checkout that moved between versions keeps the build output of a plugin this one does not have.
			if ( ! holdsAPlugin( src ) && ! existsSync( join( src, 'src' ) ) ) {
				warnings.push(
					`${ dir }/${ entry } holds no plugin and no code of one, so it is left out: it looks like what another version's build left behind.`
				);
				continue;
			}
			copies.push( {
				from: src,
				to: join( distDir, 'wp-content', 'plugins', entry ),
				kind: 'plugin',
			} );
			pluginNames.push( entry );
		}
	}

	// 3. CoreX parent theme → wp-content/themes/corex.
	const themeNames = [];
	if ( existsSync( p( 'theme' ) ) ) {
		copies.push( {
			from: p( 'theme' ),
			to: join( distDir, 'wp-content', 'themes', 'corex' ),
			kind: 'theme',
		} );
		themeNames.push( 'corex' );
	}

	// 4. Client plugin + theme from sites/<client>/.
	if ( client ) {
		const siteRoot = p( 'sites', client );
		if ( ! existsSync( siteRoot ) ) {
			warnings.push(
				`sites/${ client }/ not found — no client source packaged.`
			);
		} else {
			// Support both the target layout (sites/<c>/<c>-site, <c>-theme) and the current generator layout
			// (sites/<c>/plugins/*, sites/<c>/themes/*).
			for ( const entry of readdirSync( siteRoot ) ) {
				const src = join( siteRoot, entry );
				if ( ! statSync( src ).isDirectory() ) {
					continue;
				}
				if ( entry === 'plugins' ) {
					for ( const pl of readdirSync( src ) ) {
						copies.push( {
							from: join( src, pl ),
							to: join( distDir, 'wp-content', 'plugins', pl ),
							kind: 'client-plugin',
						} );
						pluginNames.push( pl );
					}
				} else if ( entry === 'themes' ) {
					for ( const th of readdirSync( src ) ) {
						copies.push( {
							from: join( src, th ),
							to: join( distDir, 'wp-content', 'themes', th ),
							kind: 'client-theme',
						} );
						themeNames.push( th );
					}
				} else if ( entry.endsWith( '-site' ) ) {
					copies.push( {
						from: src,
						to: join( distDir, 'wp-content', 'plugins', entry ),
						kind: 'client-plugin',
					} );
					pluginNames.push( entry );
				} else if ( entry.endsWith( '-theme' ) ) {
					copies.push( {
						from: src,
						to: join( distDir, 'wp-content', 'themes', entry ),
						kind: 'client-theme',
					} );
					themeNames.push( entry );
				}
			}
		}
	}

	// 4b. Plugins that are neither CoreX's nor the site's own, named to the builder. Each becomes a folder
	// of the release: measured here, and checked and replaced whole on the site (spec 107, FR-028).
	const thirdPartyNames = [];
	for ( const given of withPlugins ) {
		const src = resolve( repoRoot, given );
		const name = basename( src );
		refuseWhatIsNotAPluginToCarry( src, name, pluginNames );
		copies.push( {
			from: src,
			to: join( distDir, 'wp-content', 'plugins', name ),
			kind: 'third-party-plugin',
		} );
		pluginNames.push( name );
		thirdPartyNames.push( name );
	}

	// 5. The CLI package, where its own idea of the project root is the package's.
	if ( existsSync( p( 'packages', 'cli' ) ) ) {
		copies.push( {
			from: p( 'packages', 'cli' ),
			to: join( distDir, PACKAGE_ROOT, 'packages', 'cli' ),
			kind: 'cli',
		} );
	}

	// 6. The autoloader: Composer's map, translated to where the plan above puts each directory.
	const autoload = planAutoload( repoRoot, distDir, copies );
	warnings.push( ...autoload.warnings );

	const manifest = {
		name: 'corex-shared-host-dist',
		schema: MANIFEST_SCHEMA,
		built_at: new Date().toISOString(),
		corex_version: cfg.version ?? readCorexVersion( repoRoot ),
		client: client ?? null,
		requires: readRequirements( repoRoot ),
		plugins: pluginNames.sort(),
		third_party_plugins: thirdPartyNames.sort(),
		themes: themeNames.sort(),
		release_paths: releasePaths( copies, distDir ),
		autoload: autoload.manifest,
		pdf_fonts: pdfFonts,
		excludes: DEV_EXCLUDES,
		forbidden_segments: FORBIDDEN_SEGMENTS,
	};

	return { copies, autoload, manifest, warnings };
}

/**
 * The folders a release owns, relative to the package: each plugin and theme it packages, the
 * command-line package, and the vendor/ Composer generates beside them. A site that installs the
 * package from its admin replaces these and nothing else (spec 107).
 *
 * @param {Array<{to:string,kind:string}>} copies  The copy plan.
 * @param {string}                         distDir Where the package is written.
 * @return {string[]} The paths, with forward slashes, sorted.
 */
function releasePaths( copies, distDir ) {
	const owned = copies
		.filter( ( op ) => op.kind !== 'core' )
		.map( ( op ) =>
			relative( distDir, op.to )
				.split( sep )
				.join( '/' )
				// The command-line package is one folder of `packages/`, and the release owns all of it.
				.replace( /^(wp-content\/packages)\/.*$/, '$1' )
		);

	return [ ...new Set( [ ...owned, `${ PACKAGE_ROOT }/vendor` ] ) ].sort();
}

/**
 * What the release needs to run, from the core plugin's header: the one place it is stated.
 *
 * @param {string} repoRoot The repository root to read the plugin from.
 * @return {{php:string|null, wordpress:string|null}} The lowest PHP and WordPress it runs on.
 */
function readRequirements( repoRoot ) {
	let header = '';
	try {
		header = readFileSync(
			join( repoRoot, 'plugins', 'corex-core', 'corex-core.php' ),
			'utf8'
		);
	} catch {
		// Stated as unknown below, and refused by a site: a package must say what it needs.
	}
	const stated = ( label ) =>
		header.match( new RegExp( `${ label }:\\s*([0-9.]+)` ) )?.[ 1 ] ?? null;

	return {
		php: stated( 'Requires PHP' ),
		wordpress: stated( 'Requires at least' ),
	};
}

/**
 * The WordPress a package was built with, when it holds one.
 *
 * @param {string} distDir The package.
 * @return {string|null} Its version, or null for a package with no WordPress core in it.
 */
function packagedWordPressVersion( distDir ) {
	try {
		return (
			readFileSync(
				join( distDir, 'wp-includes', 'version.php' ),
				'utf8'
			).match( /\$wp_version\s*=\s*'([^']+)'/ )?.[ 1 ] ?? null
		);
	} catch {
		return null;
	}
}

/**
 * What each folder of the release holds, measured in the package as it finally is.
 *
 * @param {string}   distDir The package.
 * @param {string[]} paths   The release's folders, relative to it.
 * @return {Object<string,{files:number,bytes:number,hash:string}>} Each folder's description.
 */
function measure( distDir, paths ) {
	return Object.fromEntries(
		paths.map( ( path ) => [
			path,
			describeFolder( join( distDir, path ) ),
		] )
	);
}

/**
 * Read COREX_CORE_VERSION from the core plugin header, for the manifest.
 *
 * @param {string} repoRoot The repository root to read the plugin from.
 * @return {string} The version, or 'unknown' when it cannot be read.
 */
function readCorexVersion( repoRoot ) {
	try {
		const src = readFileSync(
			join( repoRoot, 'plugins', 'corex-core', 'corex-core.php' ),
			'utf8'
		);
		const m = src.match( /COREX_CORE_VERSION',\s*'([^']+)'/ );
		return m ? m[ 1 ] : 'unknown';
	} catch {
		return 'unknown';
	}
}

/**
 * Filter for cpSync: skip dev-excluded names, any forbidden path, and, outside WordPress core, the
 * files that only describe the source.
 *
 * A third-party plugin is copied as its author shipped it, less the forbidden paths: a site refuses a
 * package that holds one, and what else the plugin reads of its own files is not the builder's to guess.
 *
 * What is above the copied tree is not looked at: a checkout may itself sit under a forbidden name, as a
 * worktree under `.claude` does.
 *
 * @param {string} kind What is being copied: `core`, `third-party-plugin`, or one of CoreX's or the site's trees.
 * @param {string} from The tree being copied.
 * @return {(src: string) => boolean} Whether a path cpSync is about to copy belongs in the bundle.
 */
export function copyFilter( kind, from ) {
	const above = join( from, '..' );
	const leftOutByKind = {
		core: DEV_EXCLUDES,
		'third-party-plugin': [],
	};
	const leftOut = leftOutByKind[ kind ] ?? [
		...DEV_EXCLUDES,
		...SOURCE_DESCRIPTIONS,
	];

	return ( src ) =>
		! leftOut.includes( basename( src ) ) &&
		! isForbidden( relative( above, src ) );
}

/**
 * Remove from the packaged vendor/ what the package may never hold.
 *
 * A copied tree is filtered as it is copied. Composer installs a package as its author shipped it, and
 * one may ship its own `.github` or `tests`: mPDF does, and the package was refused for it.
 *
 * @param {string} distDir The package being built.
 * @return {string[]} What was removed, relative to the package and written with forward slashes.
 */
export function prunePackagedVendor( distDir ) {
	const forbidden = FORBIDDEN_SEGMENTS.map( ( seg ) => seg.toLowerCase() );
	const removed = [];
	const prune = ( dir ) => {
		for ( const entry of readdirSync( dir ) ) {
			const abs = join( dir, entry );
			if ( forbidden.includes( entry.toLowerCase() ) ) {
				rmSync( abs, { recursive: true, force: true } );
				removed.push(
					relative( distDir, abs ).split( sep ).join( '/' )
				);
			} else if ( statSync( abs ).isDirectory() ) {
				prune( abs );
			}
		}
	};
	prune( join( distDir, PACKAGE_ROOT, 'vendor' ) );

	return removed;
}

/**
 * Leave the PDF library the fonts in {@link LEAN_PDF_FONTS}, and the licences beside them.
 *
 * Its fonts are 87MB, 54MB of that six fonts for Chinese, Korean and three ancient scripts, in a package
 * somebody uploads by hand. CoreX tells the library which fonts are installed, so a PDF is still written:
 * text in a script whose font is not here prints as empty boxes, and a workbook or a CSV holds it as it is.
 *
 * @param {string} distDir The package being built.
 * @return {string[]} The font files removed; none where the package has no PDF library.
 */
export function prunePdfFonts( distDir ) {
	const fonts = join(
		distDir,
		PACKAGE_ROOT,
		'vendor',
		'mpdf',
		'mpdf',
		'ttfonts'
	);
	if ( ! existsSync( fonts ) ) {
		return [];
	}
	const kept = ( file ) =>
		! /\.(ttf|otf|ttc)$/i.test( file ) ||
		LEAN_PDF_FONTS.some( ( family ) => family.test( file ) );
	const removed = readdirSync( fonts ).filter( ( file ) => ! kept( file ) );
	removed.forEach( ( file ) => rmSync( join( fonts, file ) ) );

	return removed;
}

/**
 * Execute the plan. Writes nothing when dryRun is true.
 *
 * @param {Object}  plan             The plan from `buildPlan`.
 * @param {string}  distDir          Where the bundle is written.
 * @param {Object}  [options]        Execution options.
 * @param {boolean} [options.dryRun] Report the work without doing it.
 */
export function runBuild( plan, distDir, options = {} ) {
	const { dryRun = false } = options;

	if ( ! dryRun ) {
		rmSync( distDir, { recursive: true, force: true } );
		mkdirSync( distDir, { recursive: true } );
	}
	for ( const op of plan.copies ) {
		if ( dryRun ) {
			continue;
		}
		mkdirSync( join( op.to, '..' ), { recursive: true } );
		cpSync( op.from, op.to, {
			recursive: true,
			filter: copyFilter( op.kind, op.from ),
			force: true,
		} );
	}
	if ( ! dryRun ) {
		installPackagedVendor( plan.autoload, distDir );
		prunePackagedVendor( distDir );
		if ( plan.manifest.pdf_fonts !== 'all' ) {
			prunePdfFonts( distDir );
		}
		// Last, when nothing more will change: what is written here is what a site checks against.
		plan.manifest.wordpress_version = packagedWordPressVersion( distDir );
		plan.manifest.contents = measure(
			distDir,
			plan.manifest.release_paths
		);
		writeFileSync(
			join( distDir, 'corex-release.json' ),
			JSON.stringify( plan.manifest, null, 2 ) + '\n'
		);
	}
	return plan;
}

/**
 * The zip library, loaded only when a zip is asked for: a plain build runs in a checkout where
 * `npm ci` has never been run, and has to go on doing so.
 *
 * @return {Promise<Object>} The `adm-zip` class.
 */
async function zipLibrary() {
	try {
		return ( await import( 'adm-zip' ) ).default;
	} catch ( error ) {
		if ( error.code !== 'ERR_MODULE_NOT_FOUND' ) {
			throw error;
		}
		throw new Error(
			'--zip needs the packages of the repository root: run `npm ci` there first. The package itself was built.'
		);
	}
}

/**
 * Make the one file a site is given: a zip of the package, with its description at the root.
 *
 * @param {string} distDir The built package.
 * @param {string} outDir  Where the zip is written.
 * @return {Promise<string>} The zip's path.
 */
export async function zipPackage( distDir, outDir ) {
	const AdmZip = await zipLibrary();
	const manifest = JSON.parse(
		readFileSync( join( distDir, 'corex-release.json' ), 'utf8' )
	);
	const built = manifest.built_at
		.replace( /[-:]/g, '' )
		.replace( 'T', '-' )
		.slice( 0, 15 );
	const zipFile = join(
		outDir,
		`corex-release-${ manifest.client ?? 'framework' }-${ manifest.corex_version }-${ built }.zip`
	);
	const zip = new AdmZip();

	zip.addLocalFolder( distDir );
	zip.writeZip( zipFile );

	return zipFile;
}

/**
 * A package must still be what its description measured: a site refuses one that is not.
 *
 * @param {string} distDir  The built package.
 * @param {Object} manifest Its parsed `corex-release.json`.
 * @return {string[]} One error per folder that differs; none for a manifest that measures nothing.
 */
function verifyDescribedContents( distDir, manifest ) {
	const errors = [];

	if ( manifest.schema !== MANIFEST_SCHEMA ) {
		return [
			`corex-release.json is schema ${ manifest.schema ?? 'none' }, not ${ MANIFEST_SCHEMA }: a site would refuse it`,
		];
	}
	for ( const path of manifest.release_paths ?? [] ) {
		const held = describeFolder( join( distDir, path ) );
		const said = manifest.contents?.[ path ];
		if ( ! said || said.hash !== held.hash || said.files !== held.files ) {
			errors.push(
				`${ path } is not what corex-release.json says it holds`
			);
		}
	}

	return errors;
}

/**
 * Verify a built dist tree. Reads only, and runs the probe in a PHP process of its own.
 *
 * Run from the repository root, like the build: that is where the probe is looked for.
 *
 * @param {string} distDir The built package.
 * @return {{ok:boolean, errors:string[], warnings:string[]}} Whether the package can be deployed, why not,
 *     and what it may lack without failing (a warning never changes `ok`).
 */
export function verifyDist( distDir ) {
	const probeScript = join(
		process.cwd(),
		'scripts',
		'shared-host-dist-probe.php'
	);
	const errors = [];
	const must = [
		'wp-content',
		join( 'wp-content', 'plugins' ),
		join( 'wp-content', 'themes' ),
		'corex-release.json',
	];
	for ( const rel of must ) {
		if ( ! existsSync( join( distDir, rel ) ) ) {
			errors.push( `missing required path: ${ rel }` );
		}
	}
	// Forbidden paths must be absent anywhere in the tree.
	if ( existsSync( distDir ) ) {
		for ( const abs of walk( distDir ) ) {
			const relPath = relative( distDir, abs );
			const parts = relPath.split( sep ).map( ( s ) => s.toLowerCase() );
			for ( const seg of FORBIDDEN_SEGMENTS ) {
				if ( parts.includes( seg.toLowerCase() ) ) {
					errors.push( `forbidden path present: ${ relPath }` );
					break;
				}
			}
		}
	}
	// An upload of the package must not replace the rewrite rules the host already has.
	if ( existsSync( join( distDir, '.htaccess' ) ) ) {
		errors.push(
			".htaccess is in the package root: uploading it would overwrite the host's own"
		);
	}
	// Manifest must be valid JSON with the expected shape.
	const manifestPath = join( distDir, 'corex-release.json' );
	if ( existsSync( manifestPath ) ) {
		try {
			const m = JSON.parse( readFileSync( manifestPath, 'utf8' ) );
			if ( ! Array.isArray( m.plugins ) || ! Array.isArray( m.themes ) ) {
				errors.push(
					'corex-release.json missing plugins/themes arrays'
				);
			}
			errors.push( ...verifyDescribedContents( distDir, m ) );
		} catch {
			errors.push( 'corex-release.json is not valid JSON' );
		}
	}

	// Client-asset completeness (spec 062): a theme that ships SCSS/JS sources must also ship the COMPILED
	// output — otherwise the deploy would serve a half-built client theme. Catches "packaged without building".
	errors.push( ...verifyClientAssets( distDir ) );

	// A site plugin that ships block sources ships them built, or its blocks are not there (spec 135, FR-038).
	// A warning, not a failure: a client that packages its site plugin unbuilt keeps deploying (DECISIONS #666).
	const warnings = verifyClientPluginBuilds( distDir );

	// A child theme with no parent in the package does not run (spec 135, FR-017).
	errors.push( ...verifyThemeParents( distDir ) );

	// The Arabic script translations are written by `npm run build` and ignored by git: a package
	// built without them has an Arabic catalogue and English admin scripts (spec 121, FR-019).
	const plugins = join( distDir, 'wp-content', 'plugins' );
	if ( existsSync( plugins ) ) {
		errors.push( ...missingScriptTranslations( plugins ) );
	}

	// Bootability: the packaged core plugin finds the packaged autoloader, and every namespace loads.
	errors.push( ...verifyPackagedAutoload( distDir, probeScript ) );

	return { ok: errors.length === 0, errors, warnings };
}

/**
 * For each theme under wp-content/themes, when it carries `assets/src/scss` (or `assets/src/js`) it must also
 * carry compiled `assets/css/*.css` (or `assets/js/*.js`). Themes with no asset sources are unaffected.
 *
 * @param {string} distDir The built bundle to check.
 * @return {string[]} One message per theme that ships sources without their compiled output.
 */
export function verifyClientAssets( distDir ) {
	const errors = [];
	const themesDir = join( distDir, 'wp-content', 'themes' );

	if ( ! existsSync( themesDir ) ) {
		return errors;
	}

	for ( const theme of readdirSync( themesDir ) ) {
		const themeDir = join( themesDir, theme );
		if ( ! statSync( themeDir ).isDirectory() ) {
			continue;
		}

		const checks = [
			{
				src: join( 'assets', 'src', 'scss' ),
				out: join( 'assets', 'css' ),
				ext: '.css',
				kind: 'SCSS',
			},
			{
				src: join( 'assets', 'src', 'js' ),
				out: join( 'assets', 'js' ),
				ext: '.js',
				kind: 'JS',
			},
		];

		for ( const { src, out, ext, kind } of checks ) {
			if ( ! existsSync( join( themeDir, src ) ) ) {
				continue;
			}
			const outDir = join( themeDir, out );
			const built =
				existsSync( outDir ) &&
				readdirSync( outDir ).some( ( f ) =>
					f.toLowerCase().endsWith( ext )
				);
			if ( ! built ) {
				errors.push(
					`client theme "${ theme }": ${ kind } source present but no compiled ${ out }/*${ ext } (run the theme's npm run build before packaging)`
				);
			}
		}
	}

	return errors;
}

// The block.json keys that name a file of the block's own (`file:./...`).
const BLOCK_ASSET_KEYS = [
	'editorScript',
	'script',
	'viewScript',
	'viewScriptModule',
	'editorStyle',
	'style',
	'viewStyle',
	'render',
];

/**
 * Whether a plugin folder's main file says `Requires Plugins:` corex-core.
 *
 * @param {string} folder The plugin's folder.
 * @return {boolean} True when one of its top-level PHP files names corex-core as a requirement.
 */
function requiresCorex( folder ) {
	return readdirSync( folder )
		.filter( ( entry ) => entry.endsWith( '.php' ) )
		.some( ( entry ) =>
			/^[ \t/*#@]*Requires Plugins:.*\bcorex-core\b/im.test(
				readFileSync( join( folder, entry ), 'utf8' )
			)
		);
}

/**
 * The first `file:./` asset a block's block.json names that is not beside it (a compiled
 * `style-index.css`, say). A block written by hand, whose files are all there, has none: a client
 * may ship such blocks unbuilt on purpose (Muva does).
 *
 * @param {string} blockDir The block's folder, holding its block.json.
 * @return {string|null} The missing file, relative to the block, or null when nothing is missing.
 */
function missingBlockAsset( blockDir ) {
	let metadata;
	try {
		metadata = JSON.parse(
			readFileSync( join( blockDir, 'block.json' ), 'utf8' )
		);
	} catch {
		return null;
	}

	return (
		BLOCK_ASSET_KEYS.flatMap( ( key ) => [ metadata?.[ key ] ].flat() )
			.filter(
				( value ) =>
					typeof value === 'string' && value.startsWith( 'file:./' )
			)
			.map( ( value ) => value.slice( 'file:./'.length ) )
			.find( ( file ) => ! existsSync( join( blockDir, file ) ) ) ?? null
	);
}

/**
 * The names of the blocks a plugin's build holds: the folders in `build/<blocks>/`, whatever the case
 * of `blocks` (`make:site` writes `build/blocks`, Perego builds into `build/Blocks`).
 *
 * @param {string} folder The plugin's folder.
 * @return {Set<string>} The built blocks' folder names; empty when there is no build.
 */
function builtBlockNames( folder ) {
	const build = join( folder, 'build' );

	if ( ! existsSync( build ) || ! statSync( build ).isDirectory() ) {
		return new Set();
	}

	return new Set(
		readdirSync( build, { withFileTypes: true } )
			.filter(
				( entry ) =>
					entry.isDirectory() && entry.name.toLowerCase() === 'blocks'
			)
			.flatMap( ( entry ) =>
				readdirSync( join( build, entry.name ), {
					withFileTypes: true,
				} )
					.filter( ( block ) => block.isDirectory() )
					.map( ( block ) => block.name )
			)
	);
}

/**
 * Whether a plugin is a client's site plugin: its folder ends in `-site`, as `make:site` names it, or
 * its main file says `Requires Plugins:` corex-core. CoreX's own plugins (`corex-*`) are not.
 *
 * @param {string} plugin Its folder name.
 * @param {string} folder Its folder.
 * @return {boolean} True for a client plugin.
 */
function isClientPlugin( plugin, folder ) {
	return (
		! plugin.startsWith( 'corex-' ) &&
		statSync( folder ).isDirectory() &&
		( plugin.endsWith( '-site' ) || requiresCorex( folder ) )
	);
}

/**
 * Every block of a client plugin under wp-content/plugins whose source (`src/Blocks/<block>/block.json`)
 * names a file its folder lacks, and that the plugin's build does not hold (spec 135, FR-038). A site
 * plugin registers its blocks from its build once built, and from sources that were never compiled
 * before: a package of those has blocks with no scripts.
 *
 * These are warnings, not failures (DECISIONS #666): a client whose pipeline packages its site plugin
 * without building it keeps deploying, and is told what is missing. A built block is a folder of the
 * same name in `build/blocks` (any case). CoreX's own plugins are built by the framework's build and
 * are not looked at, nor is a plugin that names no requirement on CoreX.
 *
 * @param {string} distDir The built bundle to check.
 * @return {string[]} One message per unbuilt block, naming the plugin, the block and the missing file.
 */
export function verifyClientPluginBuilds( distDir ) {
	const pluginsDir = join( distDir, 'wp-content', 'plugins' );

	if ( ! existsSync( pluginsDir ) ) {
		return [];
	}

	return readdirSync( pluginsDir )
		.sort()
		.flatMap( ( plugin ) => {
			const folder = join( pluginsDir, plugin );
			const sources = join( folder, 'src', 'Blocks' );

			if (
				! isClientPlugin( plugin, folder ) ||
				! existsSync( sources )
			) {
				return [];
			}

			const built = builtBlockNames( folder );

			return readdirSync( sources )
				.sort()
				.filter(
					( block ) =>
						! built.has( block ) &&
						existsSync( join( sources, block, 'block.json' ) )
				)
				.flatMap( ( block ) => {
					const asset = missingBlockAsset( join( sources, block ) );

					return asset === null
						? []
						: [
								`client plugin "${ plugin }": src/Blocks/${ block }/${ asset } is named in its ` +
									`block.json and does not exist, and there is no compiled build/blocks/${ block } ` +
									"(run the plugin's npm run build before packaging)",
							];
				} );
		} );
}

/**
 * Every theme under wp-content/themes whose `style.css` names a `Template:` that is not a folder beside
 * it (spec 135, FR-017). A client theme is a child of the CoreX theme, and WordPress will not run a
 * child whose parent is not installed. A theme that names no parent is left alone.
 *
 * @param {string} distDir The built bundle to check.
 * @return {string[]} One message per theme whose parent the package does not hold.
 */
export function verifyThemeParents( distDir ) {
	const themesDir = join( distDir, 'wp-content', 'themes' );

	if ( ! existsSync( themesDir ) ) {
		return [];
	}

	return readdirSync( themesDir )
		.sort()
		.flatMap( ( theme ) => {
			const style = join( themesDir, theme, 'style.css' );
			if ( ! existsSync( style ) ) {
				return [];
			}

			const parent = templateOf( readFileSync( style, 'utf8' ) );
			const held =
				parent !== null &&
				existsSync( join( themesDir, parent ) ) &&
				statSync( join( themesDir, parent ) ).isDirectory();

			return parent === null || held
				? []
				: [
						`theme "${ theme }" names Template: ${ parent }, and the package has no wp-content/themes/${ parent }: ` +
							'a child theme cannot run without its parent',
					];
		} );
}

function* walk( dir ) {
	for ( const entry of readdirSync( dir ) ) {
		const abs = join( dir, entry );
		yield abs;
		if ( statSync( abs ).isDirectory() ) {
			yield* walk( abs );
		}
	}
}

// CLI (run directly, not when require()'d by tests).
const isMain =
	basename( process.argv[ 1 ] ?? '' ) === 'build-shared-host-dist.mjs';
if ( isMain ) {
	const args = process.argv.slice( 2 );
	const dryRun = args.includes( '--dry-run' );
	const clientArg = args.find( ( a ) => a.startsWith( '--client=' ) );
	const client = clientArg ? clientArg.split( '=' )[ 1 ] : null;
	const fontsArg = args.find( ( a ) => a.startsWith( '--pdf-fonts=' ) );
	const pdfFonts = fontsArg ? fontsArg.split( '=' )[ 1 ] : undefined;
	const withPlugins = args
		.filter( ( a ) => a.startsWith( '--with-plugin=' ) )
		.map( ( a ) => a.slice( '--with-plugin='.length ) );
	const repoRoot = process.cwd();
	const distDir = join( repoRoot, 'dist' );

	let plan;
	try {
		plan = buildPlan( {
			repoRoot,
			distDir,
			client,
			pdfFonts,
			withPlugins,
		} );
	} catch ( error ) {
		console.error( 'build:dist cannot plan the package:', error.message );
		process.exit( 1 );
	}
	plan.warnings.forEach( ( w ) => console.warn( 'warning:', w ) );
	console.log(
		`${ dryRun ? '[dry-run] ' : '' }packaging ${
			plan.copies.length
		} tree(s) into dist/` +
			( client
				? ` (client: ${ client })`
				: ' (framework only — pass --client=<slug> to include a client site)' )
	);
	for ( const op of plan.copies ) {
		console.log(
			`  ${ op.kind.padEnd( 14 ) } ${ relative(
				repoRoot,
				op.from
			) } -> ${ relative( repoRoot, op.to ) }`
		);
	}
	console.log(
		`  ${ 'vendor'.padEnd( 14 ) } composer install --no-dev -> ${ join(
			'dist',
			PACKAGE_ROOT,
			'vendor'
		) } (${ Object.keys( plan.manifest.autoload.psr4 ).length } namespaces)`
	);
	try {
		runBuild( plan, distDir, { dryRun } );
	} catch ( error ) {
		console.error( 'build:dist failed:', error.message );
		process.exit( 1 );
	}
	if ( ! dryRun ) {
		const v = verifyDist( distDir );
		v.warnings.forEach( ( w ) => console.warn( 'WARN ' + w ) );
		console.log(
			v.ok
				? 'dist verified OK'
				: 'dist verification FAILED:\n  ' + v.errors.join( '\n  ' )
		);
		if ( ! v.ok || ! args.includes( '--zip' ) ) {
			process.exit( v.ok ? 0 : 1 );
		}
		zipPackage( distDir, repoRoot ).then(
			( zipFile ) =>
				console.log( `package: ${ relative( repoRoot, zipFile ) }` ),
			( error ) => {
				console.error( 'build:dist --zip failed:', error.message );
				process.exit( 1 );
			}
		);
	}
}
