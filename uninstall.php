<?php
/**
 * Removes everything Brickmoat stored when the plugin is deleted: its tables, options,
 * transients and scheduled jobs. Orders, customers and WooCommerce's own data are not touched.
 *
 * @package Brickmoat
 */

defined( 'WP_UNINSTALL_PLUGIN' ) || exit;

global $wpdb;

// Scheduled jobs (Action Scheduler is part of WooCommerce, which may already be gone).
if ( function_exists( 'as_unschedule_all_actions' ) ) {
	foreach ( array( 'brickmoat_minute', 'brickmoat_sync', 'brickmoat_baseline', 'brickmoat_hourly', 'brickmoat_daily', 'brickmoat_sweep', 'brickmoat_report_attacks', 'brickmoat_cleanup_batch' ) as $brickmoat_hook ) {
		as_unschedule_all_actions( $brickmoat_hook, null, 'brickmoat' );
	}
}

// Tables.
foreach ( array( 'events', 'counters', 'blocks', 'attacks', 'network' ) as $brickmoat_table ) {
	// phpcs:ignore WordPress.DB.DirectDatabaseQuery, WordPress.DB.DirectDatabaseQuery.SchemaChange -- Removes the plugin's own tables on uninstall.
	$wpdb->query( $wpdb->prepare( 'DROP TABLE IF EXISTS %i', $wpdb->prefix . 'brickmoat_' . $brickmoat_table ) );
}

// Options and transients, all prefixed "brickmoat_".
// phpcs:ignore WordPress.DB.DirectDatabaseQuery -- Removes this plugin's own options by prefix.
$wpdb->query( $wpdb->prepare( "DELETE FROM {$wpdb->options} WHERE option_name LIKE %s OR option_name LIKE %s OR option_name LIKE %s", $wpdb->esc_like( 'brickmoat_' ) . '%', $wpdb->esc_like( '_transient_brickmoat_' ) . '%', $wpdb->esc_like( '_transient_timeout_brickmoat_' ) . '%' ) );

// The "has a completed order" note kept on customers.
delete_metadata( 'user', 0, '_brickmoat_completed', '', true );

wp_cache_flush();
