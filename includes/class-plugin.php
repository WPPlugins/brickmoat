<?php
/**
 * Wires the plugin together.
 *
 * @package Brickmoat
 */

namespace Brickmoat;

defined( 'ABSPATH' ) || exit;

/**
 * Plugin bootstrap.
 */
final class Plugin {

	/**
	 * Starts everything. Runs on plugins_loaded, only when WooCommerce is active.
	 */
	public static function boot() {
		// Creates or upgrades the tables after an update (activation does it too).
		Schema::maybe_install();

		Rest::register();
		Guard::register();
		Outcomes::register();
		Storefront::register();
		Emails::register();
		Scheduler::register();
		Privacy::register();

		if ( is_admin() ) {
			Admin::register();
		}
		if ( defined( 'WP_CLI' ) && WP_CLI && class_exists( '\WP_CLI' ) ) {
			\WP_CLI::add_command( 'brickmoat', '\Brickmoat\Cli' );
		}
	}

	/**
	 * On activation: creates the tables and the site secret.
	 */
	public static function activate() {
		Schema::install();
		Settings::secret();
		delete_option( 'brickmoat_jobs_checked' );
	}

	/**
	 * On deactivation: removes the scheduled jobs. Data is kept until the plugin is deleted.
	 */
	public static function deactivate() {
		Scheduler::clear();
	}
}
