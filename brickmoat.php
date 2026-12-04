<?php
/**
 * Plugin Name:       Brickmoat – Stop Card Testing, Fake Orders & Fraud for WooCommerce
 * Plugin URI:        https://woo.brickmoat.com
 * Description:       Stops card testing attacks, fake orders and checkout fraud in WooCommerce, on your own server.
 * Version:           1.0.4
 * Requires at least: 6.6
 * Requires PHP:      7.4
 * Author:            Brickmoat
 * Author URI:        https://brickmoat.com
 * License:           GPL-2.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       brickmoat
 * WC requires at least: 8.5
 * WC tested up to:    11.3
 *
 * @package Brickmoat
 */

defined( 'ABSPATH' ) || exit;

define( 'BRICKMOAT_VERSION', '1.0.4' );
define( 'BRICKMOAT_FILE', __FILE__ );
define( 'BRICKMOAT_DIR', plugin_dir_path( __FILE__ ) );

require_once BRICKMOAT_DIR . 'includes/autoload.php';

// Tell WooCommerce this plugin works with its newer order storage (HPOS) and with the
// Cart and Checkout blocks, so merchants are not shown a compatibility warning.
add_action(
	'before_woocommerce_init',
	static function () {
		if ( class_exists( '\Automattic\WooCommerce\Utilities\FeaturesUtil' ) ) {
			\Automattic\WooCommerce\Utilities\FeaturesUtil::declare_compatibility( 'custom_order_tables', BRICKMOAT_FILE, true );
			\Automattic\WooCommerce\Utilities\FeaturesUtil::declare_compatibility( 'cart_checkout_blocks', BRICKMOAT_FILE, true );
		}
	}
);

register_activation_hook( __FILE__, array( '\\Brickmoat\\Plugin', 'activate' ) );
register_deactivation_hook( __FILE__, array( '\\Brickmoat\\Plugin', 'deactivate' ) );

add_action(
	'plugins_loaded',
	static function () {
		// Brickmoat protects a WooCommerce checkout. Without WooCommerce it activates cleanly, stays
		// idle, and says on the Plugins screen what to do next. (The "Requires Plugins" header is left
		// out on purpose: with it WordPress stops the activation with a bare error page, and does
		// not let the site owner remove WooCommerce while Brickmoat is installed.)
		if ( ! class_exists( 'WooCommerce' ) ) {
			add_action( 'admin_notices', 'brickmoat_woocommerce_missing_notice' );
			return;
		}
		\Brickmoat\Plugin::boot();
	}
);

/**
 * Explains, on the Plugins screen only, why Brickmoat is doing nothing: WooCommerce is not
 * installed or not active. It offers the one button that fixes it, to the people allowed to
 * press it. The notice goes away by itself once WooCommerce is running.
 */
function brickmoat_woocommerce_missing_notice() {
	$screen = function_exists( 'get_current_screen' ) ? get_current_screen() : null;
	if ( ! $screen || ! in_array( $screen->id, array( 'plugins', 'plugins-network' ), true ) || ! current_user_can( 'activate_plugins' ) ) {
		return;
	}
	$woocommerce = 'woocommerce/woocommerce.php';
	$installed   = file_exists( WP_PLUGIN_DIR . '/' . $woocommerce );
	$button      = '';
	$url         = '';
	if ( $installed ) {
		$message = __( 'Brickmoat is switched on, but WooCommerce is not active on this site, so there is no checkout to protect yet. Activate WooCommerce and Brickmoat starts working by itself.', 'brickmoat' );
		if ( current_user_can( 'activate_plugin', $woocommerce ) ) {
			$button = __( 'Activate WooCommerce', 'brickmoat' );
			$url    = wp_nonce_url( self_admin_url( 'plugins.php?action=activate&plugin=' . rawurlencode( $woocommerce ) ), 'activate-plugin_' . $woocommerce );
		}
	} else {
		$message = __( 'Brickmoat is switched on, but WooCommerce is not installed on this site, so there is no checkout to protect yet. Install and activate WooCommerce and Brickmoat starts working by itself.', 'brickmoat' );
		if ( current_user_can( 'install_plugins' ) ) {
			$button = __( 'Install WooCommerce', 'brickmoat' );
			$path   = 'update.php?action=install-plugin&plugin=woocommerce';
			$url    = wp_nonce_url( is_multisite() ? network_admin_url( $path ) : admin_url( $path ), 'install-plugin_woocommerce' );
		}
	}
	echo '<div class="notice notice-warning"><p><strong>' . esc_html__( 'Brickmoat needs WooCommerce.', 'brickmoat' ) . '</strong> ' . esc_html( $message ) . '</p>';
	if ( '' !== $url ) {
		echo '<p><a class="button button-primary" href="' . esc_url( $url ) . '">' . esc_html( $button ) . '</a></p>';
	}
	echo '</div>';
}

/**
 * Decides one payment attempt: allow, challenge or block. Every route that can create an
 * order or charge a card calls this before the payment gateway is contacted. It never
 * throws: if anything inside it fails, the attempt is allowed and the error is logged.
 *
 * @param array $context What is known about the attempt; see \Brickmoat\Context::build().
 *                       At least `route`: checkout_classic, checkout_block, order_pay,
 *                       add_payment_method or gateway_ajax.
 * @return array{decision:string,score:int,reasons:string[],signals:array,message:string,code:string,ms:float}
 */
function brickmoat_decide( $context = array() ) {
	return \Brickmoat\Decider::decide( $context );
}
