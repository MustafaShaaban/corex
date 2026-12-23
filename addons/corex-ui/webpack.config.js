/**
 * The `@wordpress/scripts` build of the blocks, and one script more: `build/count-up.js` (spec 149), which is no
 * block's own. `corex/stat` and a site's blocks load it by its handle, `corex-count-up` (`CountUp.php`).
 */
const { resolve } = require( 'path' );
// The root's devDependencies provide it to every workspace, as they do the build itself.
// eslint-disable-next-line import/no-extraneous-dependencies
const defaultConfig = require( '@wordpress/scripts/config/webpack.config' );

/**
 * @param {Object} config The build of the blocks, whose output is `build/blocks`.
 * @return {Object} The same build with the count-up script beside that folder.
 */
const withCountUp = ( config ) => ( {
	...config,
	entry: () => ( {
		...config.entry(),
		'../count-up': resolve( __dirname, 'src/Blocks/shared/count-up.js' ),
	} ),
} );

module.exports = Array.isArray( defaultConfig )
	? defaultConfig.map( withCountUp )
	: withCountUp( defaultConfig );
