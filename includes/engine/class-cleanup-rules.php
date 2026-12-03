<?php
/**
 * Which orders count as junk left by an attack. No WordPress dependency.
 *
 * @package Brickmoat
 */

namespace Brickmoat\Engine;

defined( 'ABSPATH' ) || exit;

/**
 * Cleanup selection rules.
 */
final class Cleanup_Rules {

	/** A pending order must be at least this old, in seconds. */
	const PENDING_AGE = 3600;
	/** A manual sweep looks back this far, in seconds. */
	const MANUAL_WINDOW = 604800;

	/**
	 * Whether one order is junk. Every condition must hold; any protection wins.
	 *
	 * @param array $order Facts about the order:
	 *                     status (failed, pending, …), created (unix time), paid (bool: any payment
	 *                     captured), flagged (bool: the event log marked the attempt declined or blocked),
	 *                     email_has_completed (bool: its email has a completed order),
	 *                     staff_note (bool: a staff member added a note).
	 * @param int   $from  Start of the window (unix time).
	 * @param int   $to    End of the window (unix time).
	 * @param int   $now   Unix time.
	 * @return array{0:bool,1:string} Whether it is junk, and why or why not:
	 *         junk: 'declined' (failed) or 'stopped' (stuck pending);
	 *         kept: 'outside_window', 'status', 'too_recent', 'paid', 'not_flagged', 'returning_customer', 'staff_note'.
	 */
	public static function classify( array $order, $from, $to, $now ) {
		$status  = isset( $order['status'] ) ? (string) $order['status'] : '';
		$created = isset( $order['created'] ) ? (int) $order['created'] : 0;

		if ( $created < (int) $from || $created > (int) $to ) {
			return array( false, 'outside_window' );
		}
		if ( 'failed' !== $status && 'pending' !== $status ) {
			return array( false, 'status' );
		}
		if ( ! empty( $order['paid'] ) ) {
			return array( false, 'paid' );
		}
		if ( 'pending' === $status && (int) $now - $created <= self::PENDING_AGE ) {
			return array( false, 'too_recent' );
		}
		if ( ! empty( $order['email_has_completed'] ) ) {
			return array( false, 'returning_customer' );
		}
		if ( ! empty( $order['staff_note'] ) ) {
			return array( false, 'staff_note' );
		}
		if ( empty( $order['flagged'] ) ) {
			return array( false, 'not_flagged' );
		}
		return array( true, 'failed' === $status ? 'declined' : 'stopped' );
	}

	/**
	 * The time window a cleanup covers.
	 *
	 * @param array|null $attack The attack (keys started, ended; ended 0 while running), or null for a manual sweep.
	 * @param int        $now    Unix time.
	 * @return array{0:int,1:int} From, to.
	 */
	public static function window( $attack, $now ) {
		if ( is_array( $attack ) && ! empty( $attack['started'] ) ) {
			$to = ! empty( $attack['ended'] ) ? (int) $attack['ended'] : (int) $now;
			return array( (int) $attack['started'], $to );
		}
		return array( (int) $now - self::MANUAL_WINDOW, (int) $now );
	}
}
