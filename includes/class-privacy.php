<?php
/**
 * Privacy: suggested policy text, and WordPress's export and erase tools for the data
 * Brickmoat holds about a person (found by their email, which is stored only as a keyed hash).
 *
 * @package Brickmoat
 */

namespace Brickmoat;

defined( 'ABSPATH' ) || exit;

/**
 * Privacy tools.
 */
final class Privacy {

	const PAGE_SIZE = 200;

	/**
	 * Hooks the privacy tools in.
	 */
	public static function register() {
		add_action( 'admin_init', array( __CLASS__, 'policy_content' ) );
		add_filter( 'wp_privacy_personal_data_exporters', array( __CLASS__, 'exporters' ) );
		add_filter( 'wp_privacy_personal_data_erasers', array( __CLASS__, 'erasers' ) );
	}

	/**
	 * Adds suggested text to the privacy policy guide.
	 */
	public static function policy_content() {
		if ( function_exists( 'wp_add_privacy_policy_content' ) ) {
			wp_add_privacy_policy_content( __( 'Brickmoat for WooCommerce', 'brickmoat' ), wp_kses_post( wpautop( esc_html( Settings::privacy_text() ) ) ) );
		}
	}

	/**
	 * Registers the exporter.
	 *
	 * @param array $exporters Exporters.
	 * @return array
	 */
	public static function exporters( $exporters ) {
		$exporters['brickmoat'] = array(
			'exporter_friendly_name' => __( 'Brickmoat checkout protection', 'brickmoat' ),
			'callback'               => array( __CLASS__, 'export' ),
		);
		return $exporters;
	}

	/**
	 * Registers the eraser.
	 *
	 * @param array $erasers Erasers.
	 * @return array
	 */
	public static function erasers( $erasers ) {
		$erasers['brickmoat'] = array(
			'eraser_friendly_name' => __( 'Brickmoat checkout protection', 'brickmoat' ),
			'callback'             => array( __CLASS__, 'erase' ),
		);
		return $erasers;
	}

	/**
	 * Exports what the event log holds about an email address.
	 *
	 * @param string $email Email address.
	 * @param int    $page  Page from 1.
	 * @return array{data:array,done:bool}
	 */
	public static function export( $email, $page = 1 ) {
		global $wpdb;
		$hash = Settings::email_hash( $email );
		$data = array();
		if ( '' === $hash ) {
			return array(
				'data' => $data,
				'done' => true,
			);
		}
		$table = Schema::table( 'events' );
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery -- The plugin's own table.
		$rows  = $wpdb->get_results( $wpdb->prepare( 'SELECT * FROM %i WHERE email_hash = %s ORDER BY id ASC LIMIT %d OFFSET %d', $table, $hash, self::PAGE_SIZE, ( max( 1, (int) $page ) - 1 ) * self::PAGE_SIZE ), ARRAY_A );
		$words = array(
			'allow'     => __( 'Allowed', 'brickmoat' ),
			'challenge' => __( 'Asked to confirm they are a person', 'brickmoat' ),
			'block'     => __( 'Blocked', 'brickmoat' ),
		);
		foreach ( (array) $rows as $row ) {
			$data[] = array(
				'group_id'          => 'brickmoat-events',
				'group_label'       => __( 'Checkout protection checks', 'brickmoat' ),
				'group_description' => __( 'Checks Brickmoat made when this person tried to pay.', 'brickmoat' ),
				'item_id'           => 'brickmoat-event-' . (int) $row['id'],
				'data'              => array(
					array(
						'name'  => __( 'Date', 'brickmoat' ),
						'value' => gmdate( 'Y-m-d H:i:s', (int) $row['ts'] ) . ' UTC',
					),
					array(
						'name'  => __( 'Result', 'brickmoat' ),
						'value' => isset( $words[ $row['decision'] ] ) ? $words[ $row['decision'] ] : $row['decision'],
					),
					array(
						'name'  => __( 'Main reason', 'brickmoat' ),
						'value' => Events::reason_label( $row ),
					),
					array(
						'name'  => __( 'Internet address', 'brickmoat' ),
						'value' => $row['ip'],
					),
					array(
						'name'  => __( 'Country', 'brickmoat' ),
						'value' => Geo::name( (string) $row['country'] ),
					),
					array(
						'name'  => __( 'Page', 'brickmoat' ),
						'value' => Signals::route_label( (string) $row['route'] ),
					),
				),
			);
		}
		return array(
			'data' => $data,
			'done' => count( (array) $rows ) < self::PAGE_SIZE,
		);
	}

	/**
	 * Erases what Brickmoat holds about an email address.
	 *
	 * @param string $email Email address.
	 * @param int    $page  Page from 1.
	 * @return array{items_removed:bool,items_retained:bool,messages:array,done:bool}
	 */
	public static function erase( $email, $page = 1 ) {
		global $wpdb;
		unset( $page );
		$hash    = Settings::email_hash( $email );
		$removed = 0;
		if ( '' !== $hash ) {
			$events = Schema::table( 'events' );
			$blocks = Schema::table( 'blocks' );
			// phpcs:disable WordPress.DB.DirectDatabaseQuery -- The plugin's own tables.
			$removed += (int) $wpdb->query( $wpdb->prepare( 'DELETE FROM %i WHERE email_hash = %s LIMIT 5000', $events, $hash ) );
			$removed += (int) $wpdb->query( $wpdb->prepare( "DELETE FROM %i WHERE ktype = 'email' AND kval = %s", $blocks, $hash ) );
			$left     = (int) $wpdb->get_var( $wpdb->prepare( 'SELECT COUNT(*) FROM %i WHERE email_hash = %s', $events, $hash ) );
			// phpcs:enable
		} else {
			$left = 0;
		}
		return array(
			'items_removed'  => $removed > 0,
			'items_retained' => false,
			'messages'       => array(),
			'done'           => 0 === $left,
		);
	}
}
