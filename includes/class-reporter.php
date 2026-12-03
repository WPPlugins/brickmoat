<?php
/**
 * Pro: tells the Brickmoat service about attackers, so other stores are protected from them.
 * Only blocks, declines and failed challenges are reported, never ordinary shoppers, and
 * always after the shopper's response has been sent.
 *
 * @package Brickmoat
 */

namespace Brickmoat;

defined( 'ABSPATH' ) || exit;

/**
 * Reports to the shared network.
 */
final class Reporter {

	const BATCH = 200;

	/**
	 * Sends the events waiting to be reported, up to 200 per call.
	 */
	public static function flush() {
		global $wpdb;
		if ( ! Licence::service_on() ) {
			return;
		}
		$table    = Schema::table( 'events' );
		$currency = function_exists( 'get_woocommerce_currency' ) ? get_woocommerce_currency() : null;
		for ( $round = 0; $round < 5; $round++ ) {
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery -- The plugin's own table.
			$rows = $wpdb->get_results( $wpdb->prepare( 'SELECT id, ts, route, reasons, ip, ip_prefix, device_hash, gateway, total, items, report_type, report_email FROM %i WHERE report_state = 1 ORDER BY id ASC LIMIT %d', $table, self::BATCH ), ARRAY_A );
			if ( empty( $rows ) ) {
				return;
			}
			$events = array();
			$ids    = array();
			foreach ( $rows as $row ) {
				$ids[] = (int) $row['id'];
				if ( '' === $row['ip'] || ! in_array( $row['report_type'], array( 'block', 'decline', 'challenge_failed', 'paid', 'cleared' ), true ) ) {
					continue;
				}
				$event = array(
					'type'        => $row['report_type'],
					'at'          => Util::iso( (int) $row['ts'] ),
					'ip'          => $row['ip'],
					'ipPrefix'    => $row['ip_prefix'],
					'asn'         => null,
					'deviceHash'  => '' !== $row['device_hash'] ? $row['device_hash'] : null,
					'email'       => is_string( $row['report_email'] ) && '' !== $row['report_email'] ? $row['report_email'] : null,
					'gateway'     => '' !== $row['gateway'] ? $row['gateway'] : null,
					'route'       => $row['route'],
					'basketTotal' => null === $row['total'] ? null : (float) $row['total'],
					'currency'    => $currency,
					'itemCount'   => (int) $row['items'] > 0 ? (int) $row['items'] : null,
				);
				if ( 'block' === $row['report_type'] ) {
					$event['reasons'] = array_values( array_filter( explode( ',', (string) $row['reasons'] ) ) );
				}
				$events[] = $event;
			}
			if ( ! empty( $events ) ) {
				$answer = Api_Client::request( 'POST', '/events', array( 'events' => $events ), 8 );
				if ( ! $answer['ok'] ) {
					// A bad batch must not block the queue for ever; anything else is retried next time.
					if ( 400 !== $answer['status'] ) {
						return;
					}
				}
			}
			$places = implode( ',', array_fill( 0, count( $ids ), '%d' ) );
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery, WordPress.DB.PreparedSQL.InterpolatedNotPrepared, WordPress.DB.PreparedSQLPlaceholders.UnfinishedPrepare, WordPress.DB.PreparedSQLPlaceholders.ReplacementsWrongNumber -- One placeholder per id is built above.
			$wpdb->query( $wpdb->prepare( "UPDATE %i SET report_state = 2, report_email = NULL WHERE id IN ({$places})", array_merge( array( $table ), $ids ) ) );
			if ( count( $rows ) < self::BATCH ) {
				return;
			}
		}
	}

	/**
	 * A paid order is reported only when this visitor was reported before, so that good
	 * behaviour can clear them. Ordinary shoppers are never reported.
	 *
	 * @param int   $event_id The paid event.
	 * @param array $row      Event row or attempt: ip, device_hash, email_hash.
	 */
	public static function maybe_report_paid( $event_id, array $row ) {
		global $wpdb;
		$table = Schema::table( 'events' );
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery -- The plugin's own table.
		$before = $wpdb->get_var(
			$wpdb->prepare(
				"SELECT id FROM %i WHERE report_state > 0 AND report_type IN ('block','decline','challenge_failed') AND id <> %d AND (ip = %s OR (device_hash <> '' AND device_hash = %s) OR (email_hash <> '' AND email_hash = %s)) LIMIT 1",
				$table,
				(int) $event_id,
				(string) $row['ip'],
				(string) $row['device_hash'],
				(string) $row['email_hash']
			)
		);
		if ( $before ) {
			Events::update(
				(int) $event_id,
				array(
					'report_state' => 1,
					'report_type'  => 'paid',
				)
			);
		}
	}

	/**
	 * The merchant marked a visitor as a real customer: tell the network.
	 *
	 * @param array $row Event row.
	 */
	public static function report_cleared( array $row ) {
		if ( Licence::service_on() ) {
			Events::update(
				(int) $row['id'],
				array(
					'report_state' => 1,
					'report_type'  => 'cleared',
				)
			);
		}
	}

	/**
	 * An attack started or ended: report it soon.
	 *
	 * @param array $attack Attack row.
	 */
	public static function attack( array $attack ) {
		unset( $attack );
		if ( Licence::service_on() ) {
			Scheduler::report_attacks_soon();
		}
	}

	/**
	 * Sends attack reports that are due: one when an attack starts, one when it ends.
	 */
	public static function send_attacks() {
		global $wpdb;
		if ( ! Licence::service_on() ) {
			return;
		}
		$table = Schema::table( 'attacks' );
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery -- The plugin's own table.
		$rows = $wpdb->get_results( $wpdb->prepare( 'SELECT * FROM %i WHERE started > %d AND ((ended = 0 AND shared = 0) OR (ended > 0 AND shared < 2)) ORDER BY id ASC LIMIT 10', $table, time() - WEEK_IN_SECONDS ), ARRAY_A );
		foreach ( (array) $rows as $attack ) {
			$answer = Api_Client::request( 'POST', '/attacks', self::attack_report( $attack ), 8 );
			if ( ! $answer['ok'] ) {
				if ( 0 === $answer['status'] || $answer['status'] >= 500 ) {
					return; // Service down: try again on the next run.
				}
				continue;
			}
			$fields = array( 'shared' => (int) $attack['ended'] > 0 ? 2 : 1 );
			if ( isset( $answer['data']['reportUrl'] ) && is_string( $answer['data']['reportUrl'] ) ) {
				$url = esc_url_raw( $answer['data']['reportUrl'] );
				if ( '' !== $url ) {
					$fields['report_url'] = substr( $url, 0, 255 );
				}
			}
			Attacks::update( (int) $attack['id'], $fields );
		}
	}

	/**
	 * The numbers of one attack, as the service expects them.
	 *
	 * @param array $attack Attack row.
	 * @return array AttackReport.
	 */
	public static function attack_report( array $attack ) {
		global $wpdb;
		$summary   = Attacks::summary( $attack );
		$detail    = Attacks::detail( $attack );
		$end       = (int) $attack['ended'] > 0 ? (int) $attack['ended'] : time();
		$countries = array();
		foreach ( $detail['sources'] as $source ) {
			$code               = (string) $source['countryCode'];
			$countries[ $code ] = ( isset( $countries[ $code ] ) ? $countries[ $code ] : 0 ) + (int) $source['attempts'];
		}
		arsort( $countries );
		$top_countries = array();
		foreach ( array_slice( $countries, 0, 5, true ) as $code => $attempts ) {
			$top_countries[] = array(
				'countryCode' => (string) $code,
				'attempts'    => (int) $attempts,
			);
		}
		$top_networks = array();
		foreach ( Events::networks( (int) $attack['started'], $end ) as $network ) {
			$top_networks[] = array(
				'asn'      => null,
				'name'     => '' !== $network['hosting'] ? (string) $network['hosting'] : 'Home or phone connections',
				'attempts' => (int) $network['n'],
			);
		}
		$protections = array();
		foreach ( $detail['protections'] as $protection ) {
			if ( $protection['on'] ) {
				$protections[] = $protection['label'];
			}
		}
		$events = Schema::table( 'events' );
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery -- The plugin's own table.
		$gateway = $wpdb->get_var( $wpdb->prepare( "SELECT gateway FROM %i WHERE ts >= %d AND ts <= %d AND gateway <> '' AND (decision <> 'allow' OR outcome = 'declined') GROUP BY gateway ORDER BY COUNT(*) DESC LIMIT 1", $events, (int) $attack['started'], $end ) );

		return array(
			'localId'           => (int) $attack['id'],
			'startedAt'         => $summary['startedAt'],
			'endedAt'           => $summary['endedAt'],
			'trigger'           => $summary['trigger'],
			'detectedInSeconds' => $summary['detectedInSeconds'],
			'lockdownInSeconds' => (int) $attack['lockdown_at'] > 0 ? max( 0, (int) $attack['lockdown_at'] - (int) $attack['detected'] ) : null,
			'attempts'          => $summary['attempts'],
			'declined'          => $summary['declined'],
			'blocked'           => $summary['blocked'],
			'challenged'        => $summary['challenged'],
			'uniqueIps'         => $summary['uniqueIps'],
			'uniqueDevices'     => $summary['uniqueDevices'],
			'topCountries'      => $top_countries,
			'topNetworks'       => $top_networks,
			'protections'       => $protections,
			'junkOrders'        => $summary['junkOrders'],
			'junkCleaned'       => $summary['junkCleaned'],
			'gateway'           => is_string( $gateway ) && '' !== $gateway ? $gateway : null,
			'currency'          => function_exists( 'get_woocommerce_currency' ) ? get_woocommerce_currency() : null,
		);
	}

	/**
	 * Gives up on reports that could not be sent for a day, and forgets their email addresses.
	 */
	public static function forget_stale() {
		global $wpdb;
		$table = Schema::table( 'events' );
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery -- The plugin's own table.
		$wpdb->query( $wpdb->prepare( 'UPDATE %i SET report_state = 0, report_email = NULL WHERE report_state = 1 AND ts < %d', $table, time() - DAY_IN_SECONDS ) );
	}

	/**
	 * Drops everything waiting to be reported (licence removed or ended).
	 */
	public static function forget_all() {
		global $wpdb;
		$table = Schema::table( 'events' );
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery -- The plugin's own table.
		$wpdb->query( $wpdb->prepare( 'UPDATE %i SET report_state = 0, report_email = NULL WHERE report_state = 1 OR report_email IS NOT NULL', $table ) );
	}
}
