/**
 * Three bundles, built with @wordpress/scripts:
 *   admin            the Brickmoat screens in the WordPress admin (React, TypeScript)
 *   storefront       the small script on shop pages that earns the real-browser token
 *   checkout-blocks  attaches the token to the block checkout's requests
 * Each gets build/<name>.js, build/<name>.asset.php and, when it has styles, build/<name>.css.
 */
const path = require( 'path' );
const defaultConfig = require( '@wordpress/scripts/config/webpack.config' );

module.exports = {
	...defaultConfig,
	output: {
		...defaultConfig.output,
		path: path.resolve( __dirname, '../build' ),
	},
	entry: {
		admin: path.resolve( __dirname, 'admin/index.tsx' ),
		storefront: path.resolve( __dirname, 'storefront/index.js' ),
		'checkout-blocks': path.resolve( __dirname, 'storefront/checkout-blocks.js' ),
	},
};
