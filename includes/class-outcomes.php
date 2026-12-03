<?php
/**
 * What happened after an attempt was allowed: paid or declined. Declines are counted per
 * identity, and too many of them create a block.
 *
 * @package Brickmoat
 */

namespace Brickmoat;

use Brickmoat\Engine\Limits;

defined( 'ABSPATH' ) || exit;

/**
 * Outcome listeners.
 */
final class Outcomes {

	/** An attempt with no success after this many seconds counts as declined. */
	const UNRESOLVED_AFTER = 600;

	/**
	 * Hooks the listeners in.
	 */
	public static function register() {
		add_action( 'woocommerce_order_status_failed', array( __CLASS__, 'on_failed' ), 5, 1 );
		add_action( 'woocommerce_payment_complete', array( __CLASS__, 'on_paid' ), 5, 1 );
		// Orders that succeed without a card being charged on the spot (cash on delivery, bank transfer).
		add_action( 'woocommerce_order_status_processing', array( __CLASS__, 'on_success_status' ), 5, 1 );
		add_action( 'woocommerce_order_status_on-hold', array( __CLASS__, 'on_success_status' ), 5, 1 );
		add_action( 'woocommerce_order_status_completed', array( __CLASS__, 'on_completed' ), 5, 1 );
		// Classic checkout: the order does not exist yet when the decision is made.
		add_action( 'woocommerce_checkout_order_processed', array( __CLASS__, 'on_order_created' ), 5, 1 );
		// "Add payment method": a saved card is the success.
		add_action( 'woocommerce_new_payment_token', array( __CLASS__, 'on_card_saved' ), 5, 0 );
	}

	/**
	 * Classic checkout created its order: remember which order this attempt belongs to.
	 *
	 * @param int $order_id Order id.
	 */
	public static function on_order_created( $order_id ) {
		$current = Decider::current();
		if ( $current && 0 === (int) $current['order_id'] && 'checkout_classic' === $current['route'] ) {
			Decider::update_current( array( 'order_id' => (int) $order_id ) );
		}
	}

	/**
	 * A card was saved on the "add payment method" page.
	 */
	public static function on_card_saved() {
		$current = Decider::current();
		if ( $current && 'add_payment_method' === $current['route'] && 'allow' === $current['decision'] ) {
			Decider::update_current( array( 'outcome' => 'paid' ) );
		}
	}

	/**
	 * An order failed: the card was declined.
	 *
	 * @param int $order_id Order id.
	 */
	public static function on_failed( $order_id ) {
		try {
			$order_id = (int) $order_id;
			$current  = Decider::current();
			if ( $current && 'allow' === $current['decision'] && ( 0 === (int) $current['order_id'] || (int) $current['order_id'] === $order_id ) ) {
				if ( 'declined' !== $current['outcome'] ) {
					$current['order_id'] = $order_id;
					$current['outcome']  = 'declined';
					Decider::update_current(
						array(
							'order_id' => $order_id,
							'outcome'  => 'declined',
						)
					);
					self::count_decline( $current );
					Decider::check_attack_later();
				}
				return;
			}
			// A later request (a gateway webhook, for example). Only counts when it follows one of our decisions.
			$row = Events::latest_for_order( $order_id );
			if ( $row && 'allow' === $row['decision'] && 'unknown' === $row['outcome'] && time() - (int) $row['ts'] < DAY_IN_SECONDS ) {
				self::mark_declined( $row );
				Decider::check_attack_later();
			}
		} catch ( \Throwable $error ) {
			Util::log_error( 'Recording a declined payment failed', $error );
		}
	}

	/**
	 * An order was paid.
	 *
	 * @param int $order_id Order id.
	 */
	public static function on_paid( $order_id ) {
		self::resolve_paid( (int) $order_id, true );
	}

	/**
	 * An order was completed.
	 *
	 * @param int $order_id Order id.
	 */
	public static function on_completed( $order_id ) {
		self::resolve_paid( (int) $order_id, true );
	}

	/**
	 * An order went to processing or on hold.
	 *
	 * @param int $order_id Order id.
	 */
	public static function on_success_status( $order_id ) {
		self::resolve_paid( (int) $order_id, false );
	}

	/**
	 * Marks the attempt behind an order as successful.
	 *
	 * @param int  $order_id Order id.
	 * @param bool $trust    Whether to remember the device as one that has paid here.
	 */
	private static function resolve_paid( $order_id, $trust ) {
		try {
			$current = Decider::current();
			if ( $current && 'allow' === $current['decision'] && ( 0 === (int) $current['order_id'] || (int) $current['order_id'] === $order_id ) ) {
				Decider::update_current(
					array(
						'order_id' => $order_id,
						'outcome'  => 'paid',
					)
				);
				if ( $trust && '' !== $current['device_hash'] ) {
					Blocks::mark( 'trust', 'device', $current['device_hash'] );
				}
				return;
			}
			$row = Events::latest_for_order( $order_id );
			if ( ! $row || 'allow' !== $row['decision'] ) {
				return;
			}
			if ( 'paid' !== $row['outcome'] ) {
				Events::update( (int) $row['id'], array( 'outcome' => 'paid' ) );
				if ( Licence::service_on() ) {
					Reporter::maybe_report_paid( (int) $row['id'], $row );
				}
			}
			if ( $trust && '' !== $row['device_hash'] ) {
				Blocks::mark( 'trust', 'device', $row['device_hash'] );
			}
		} catch ( \Throwable $error ) {
			Util::log_error( 'Recording a paid order failed', $error );
		}
	}

	/**
	 * How an order ended, read from the order itself.
	 *
	 * @param int $order_id Order id.
	 * @return string paid, declined or unknown.
	 */
	public static function outcome_from_order( $order_id ) {
		$order = wc_get_order( (int) $order_id );
		if ( ! $order ) {
			return 'unknown';
		}
		if ( $order->has_status( array( 'processing', 'completed', 'on-hold', 'refunded' ) ) ) {
			return 'paid';
		}
		return $order->has_status( 'failed' ) ? 'declined' : 'unknown';
	}

	/**
	 * Marks a logged event as declined and counts the decline.
	 *
	 * @param array $row Event row.
	 */
	private static function mark_declined( array $row ) {
		$fields = array( 'outcome' => 'declined' );
		if ( Licence::service_on() && 0 === (int) $row['report_state'] ) {
			$fields['report_state'] = 1;
			$fields['report_type']  = 'decline';
		}
		Events::update( (int) $row['id'], $fields );
		self::count_decline( $row );
	}

	/**
	 * Counts a decline against every identity of an attempt, and blocks the ones over their limit.
	 *
	 * @param array $attempt Attempt or event row: ip, ip_prefix, email_hash, device_hash, order_id.
	 */
	public static function count_decline( array $attempt ) {
		if ( isset( $attempt['trusted'] ) && in_array( $attempt['trusted'], array( 'staff', 'allowlist' ), true ) ) {
			return;
		}
		$values = array(
			'ip'     => isset( $attempt['ip'] ) ? (string) $attempt['ip'] : '',
			'prefix' => isset( $attempt['ip_prefix'] ) ? (string) $attempt['ip_prefix'] : '',
			'email'  => isset( $attempt['email_hash'] ) ? (string) $attempt['email_hash'] : '',
			'device' => isset( $attempt['device_hash'] ) ? (string) $attempt['device_hash'] : '',
			'order'  => ! empty( $attempt['order_id'] ) ? (string) (int) $attempt['order_id'] : '',
		);
		$short  = array(
			'ip'     => 'ip',
			'prefix' => 'px',
			'email'  => 'em',
			'device' => 'dv',
			'order'  => 'or',
		);
		$keys   = array();
		foreach ( $values as $type => $value ) {
			$keys[ $type ] = '' !== $value ? 'd:' . Counters::key( $short[ $type ], $value ) : '';
		}
		Counters::hit( array_merge( array( 'g:d' ), array_values( $keys ) ) );

		$limits = Decider::limits();
		$counts = Counters::sums(
			array(
				'ip_declines'     => array( $keys['ip'], (int) $limits['ip_declines']['window'] ),
				'prefix_declines' => array( $keys['prefix'], (int) $limits['prefix_declines']['window'] ),
				'email_declines'  => array( $keys['email'], (int) $limits['email_declines']['window'] ),
				'device_declines' => array( $keys['device'], (int) $limits['device_declines']['window'] ),
				'order_retries'   => array( $keys['order'], (int) $limits['order_retries']['window'] ),
			)
		);
		foreach ( Limits::evaluate( $counts, $limits ) as $rule ) {
			if ( 'block' === $rule['action'] && '' !== $values[ $rule['ktype'] ] ) {
				Blocks::add( $rule['ktype'], $values[ $rule['ktype'] ], $rule['base'], $rule['rule'] );
			}
		}
	}

	/**
	 * Settles attempts that never reported back: an allowed attempt with no success after
	 * 10 minutes counts as declined, and a challenge nobody answered counts as failed.
	 */
	public static function sweep() {
		global $wpdb;
		$table  = Schema::table( 'events' );
		$before = time() - self::UNRESOLVED_AFTER;
		$pro    = Licence::service_on();
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery -- The plugin's own table.
		$rows = $wpdb->get_results( $wpdb->prepare( "SELECT * FROM %i WHERE outcome = 'unknown' AND ts < %d AND ts > %d ORDER BY id ASC LIMIT 300", $table, $before, $before - DAY_IN_SECONDS ), ARRAY_A );
		$any  = false;
		foreach ( (array) $rows as $row ) {
			if ( 'challenge' === $row['decision'] ) {
				$fields = array( 'outcome' => 'challenge_failed' );
				// A guest who was only asked because of the "ask every guest" policy and walked away is not reported.
				if ( $pro && 0 === (int) $row['policy'] ) {
					$fields['report_state'] = 1;
					$fields['report_type']  = 'challenge_failed';
				}
				Events::update( (int) $row['id'], $fields );
				continue;
			}
			if ( 'allow' !== $row['decision'] ) {
				Events::update( (int) $row['id'], array( 'outcome' => 'blocked' ) );
				continue;
			}
			$outcome = (int) $row['order_id'] > 0 ? self::outcome_from_order( (int) $row['order_id'] ) : 'unknown';
			if ( 'unknown' === $outcome && 0 === (int) $row['order_id'] ) {
				// No order of its own: it is fine if the same visitor paid right around then.
				// phpcs:ignore WordPress.DB.DirectDatabaseQuery -- The plugin's own table.
				$paid = $wpdb->get_var( $wpdb->prepare( "SELECT id FROM %i WHERE ip = %s AND outcome = 'paid' AND ts BETWEEN %d AND %d LIMIT 1", $table, $row['ip'], (int) $row['ts'] - 60, (int) $row['ts'] + self::UNRESOLVED_AFTER ) );
				if ( $paid ) {
					$outcome = 'paid';
				}
			}
			if ( 'paid' === $outcome ) {
				Events::update( (int) $row['id'], array( 'outcome' => 'paid' ) );
				continue;
			}
			// Staff and allowlisted visitors are logged with a "trusted" reason; their attempts are not counted as declines.
			if ( false !== strpos( (string) $row['reasons'], ',trusted_staff,' ) || false !== strpos( (string) $row['reasons'], ',trusted_allowlist,' ) ) {
				Events::update( (int) $row['id'], array( 'outcome' => 'declined' ) );
				continue;
			}
			self::mark_declined( $row );
			$any = true;
		}
		if ( $any ) {
			Lockdown::evaluate();
		}
		// More waiting? Come back for them.
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery -- The plugin's own table.
		if ( $wpdb->get_var( $wpdb->prepare( "SELECT id FROM %i WHERE outcome = 'unknown' AND ts > %d LIMIT 1", $table, time() - DAY_IN_SECONDS ) ) ) {
			Scheduler::ensure_sweep( true );
		}
	}
}
