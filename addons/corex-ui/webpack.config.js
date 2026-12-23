/**
 * The `@wordpress/scripts` build of the blocks, and beside its folder what is no block's own (spec 149):
 * - `build/count-up.js`, which `corex/stat` and a site's blocks load by its handle, `corex-count-up` (`CountUp.php`);
 * - `build/reveal.js` and `build/reveal.css`, for any block with the "Reveal" setting, and `build/reveal-editor.js`, the
 *   setting itself (`RevealAssets.php`).
 */
const { resolve } = require( 'path' );
// The root's devDependencies provide it to every workspace, as they do the build itself.
// eslint-disable-next-line import/no-extraneous-dependencies
const defaultConfig = require( '@wordpress/scripts/config/webpack.config' );

const SHARED = [ 'count-up', 'reveal', 'reveal-editor' ];

/**
 * @param {Object} config The build of the blocks, whose output is `build/blocks`.
 * @return {Object} The same build with the shared scripts beside that folder.
 */
const withShared = ( config ) => ( {
	...config,
	entry: () => ( {
		...config.entry(),
		...Object.fromEntries(
			SHARED.map( ( name ) => [
				`../${ name }`,
				resolve( __dirname, `src/Blocks/shared/${ name }.js` ),
			] )
		),
	} ),
} );

module.exports = Array.isArray( defaultConfig )
	? defaultConfig.map( withShared )
	: withShared( defaultConfig );
