<?php
/**
 * The plain-English wording for everything Brickmoat notices about an attempt.
 * Merchants read these, so no technical terms.
 *
 * @package Brickmoat
 */

namespace Brickmoat;

defined( 'ABSPATH' ) || exit;

/**
 * Signal labels and strengths.
 */
final class Signals {

	/**
	 * How much a sign counts: certain, strong, sign, weak, normal or trusted.
	 *
	 * @param string $code Signal code.
	 * @return string
	 */
	public static function strength( $code ) {
		static $map = array(
			'honeypot'                 => 'certain',
			'manual_block'             => 'certain',
			'no_token'                 => 'strong',
			'token_reused'             => 'strong',
			'network_listed'           => 'strong',
			'headless'                 => 'strong',
			'unknown_origin'           => 'strong',
			'velocity_ip_declines'     => 'strong',
			'velocity_prefix_declines' => 'strong',
			'velocity_email_declines'  => 'strong',
			'velocity_device_declines' => 'strong',
			'order_locked'             => 'strong',
			'many_emails'              => 'sign',
			'fast_submit'              => 'sign',
			'hosting'                  => 'sign',
			'small_basket'             => 'sign',
			'disposable_email'         => 'sign',
			'velocity_ip_attempts'     => 'sign',
			'lockdown_min_total'       => 'sign',
			'recent_decline'           => 'weak',
			'country_mismatch'         => 'weak',
			'lockdown_guest'           => 'normal',
			'strict_guest'             => 'normal',
			'browsed'                  => 'normal',
			'guest'                    => 'normal',
			'same_country'             => 'normal',
			'normal_basket'            => 'normal',
			'normal_shopper'           => 'normal',
			'human_check_passed'       => 'trusted',
			'account_age'              => 'trusted',
			'paid_device'              => 'trusted',
			'trusted_staff'            => 'trusted',
			'trusted_customer'         => 'trusted',
			'trusted_allowlist'        => 'trusted',
		);
		return isset( $map[ $code ] ) ? $map[ $code ] : 'sign';
	}

	/**
	 * The wording for one sign.
	 *
	 * @param string $code Signal code.
	 * @param array  $args Details recorded with it (n, total, days, standing).
	 * @return string
	 */
	public static function label( $code, array $args = array() ) {
		$n        = isset( $args['n'] ) ? (int) $args['n'] : 0;
		$standing = ! empty( $args['standing'] );

		switch ( $code ) {
			case 'honeypot':
				return __( 'Fell for a hidden bot trap', 'brickmoat' );
			case 'manual_block':
				return __( 'You chose to always block this visitor', 'brickmoat' );
			case 'no_token':
				return __( 'Skipped your shop and went straight to payment', 'brickmoat' );
			case 'token_reused':
				return __( 'Tried to pay too many times in one visit', 'brickmoat' );
			case 'network_listed':
				return __( 'Caught attacking other stores', 'brickmoat' );
			case 'headless':
				return __( 'Automated software, not a person', 'brickmoat' );
			case 'unknown_origin':
				return __( 'Came from an unknown source', 'brickmoat' );
			case 'many_emails':
				if ( $n > 0 ) {
					/* translators: %d: number of different email addresses. */
					return sprintf( __( 'Same person tried %d different emails', 'brickmoat' ), $n );
				}
				return __( 'Same person tried several different emails', 'brickmoat' );
			case 'fast_submit':
				/* translators: %d: number of seconds. */
				return sprintf( _n( 'Filled in checkout in %d second', 'Filled in checkout in %d seconds', max( 1, $n ), 'brickmoat' ), max( 1, $n ) );
			case 'hosting':
				return __( 'Sent from a rented server or hidden location', 'brickmoat' );
			case 'small_basket':
				if ( ! empty( $args['total'] ) ) {
					/* translators: %s: a price, e.g. "$1.50". */
					return sprintf( __( 'Only bought one %s item', 'brickmoat' ), $args['total'] );
				}
				return __( 'Only bought one very cheap item', 'brickmoat' );
			case 'recent_decline':
				return __( 'A card failed for this shopper in the last day', 'brickmoat' );
			case 'disposable_email':
				return __( 'Throwaway email address', 'brickmoat' );
			case 'country_mismatch':
				return __( 'Abroad, billing address at home', 'brickmoat' );
			case 'velocity_ip_attempts':
				if ( $n > 0 ) {
					/* translators: %d: number of payment attempts. */
					return sprintf( __( 'Tried to pay %d times in 10 minutes', 'brickmoat' ), $n );
				}
				return __( 'Tried to pay many times in a few minutes', 'brickmoat' );
			case 'velocity_ip_declines':
				if ( $n > 0 && ! $standing ) {
					/* translators: %d: number of cards. */
					return sprintf( __( '%d cards failed in 10 minutes', 'brickmoat' ), $n );
				}
				return __( 'Too many failed cards', 'brickmoat' );
			case 'velocity_prefix_declines':
				return __( 'Too many failed cards from nearby addresses', 'brickmoat' );
			case 'velocity_email_declines':
				return __( 'Too many failed cards for this email', 'brickmoat' );
			case 'velocity_device_declines':
				return __( 'Too many failed cards from this device', 'brickmoat' );
			case 'order_locked':
				return __( 'Too many failed payments on one order', 'brickmoat' );
			case 'lockdown_min_total':
				return __( 'Order was below your minimum for guests during an attack', 'brickmoat' );
			case 'lockdown_guest':
				return __( 'Guests are asked a quick question during an attack', 'brickmoat' );
			case 'strict_guest':
				return __( 'New guests are asked a quick question (Strict level)', 'brickmoat' );
			case 'human_check_passed':
				return __( 'Passed the “I’m human” check', 'brickmoat' );
			case 'browsed':
				return __( 'Browsed your shop normally', 'brickmoat' );
			case 'guest':
				return __( 'Checking out as a guest', 'brickmoat' );
			case 'same_country':
				return __( 'Lives in the billing country', 'brickmoat' );
			case 'normal_basket':
				return __( 'Normal basket', 'brickmoat' );
			case 'normal_shopper':
				return __( 'Normal shopper', 'brickmoat' );
			case 'account_age':
				if ( ! empty( $args['days'] ) ) {
					/* translators: %s: a length of time, e.g. "2 years". */
					return sprintf( __( 'Account is %s old', 'brickmoat' ), human_time_diff( time() - (int) $args['days'] * DAY_IN_SECONDS, time() ) );
				}
				return __( 'Has had an account for a while', 'brickmoat' );
			case 'paid_device':
				return __( 'Has bought from you before', 'brickmoat' );
			case 'trusted_staff':
				return __( 'You or your staff, logged in', 'brickmoat' );
			case 'trusted_customer':
				return __( 'Returning customer with past orders', 'brickmoat' );
			case 'trusted_allowlist':
				return __( 'On your always-allow list', 'brickmoat' );
		}
		return __( 'Looked unusual', 'brickmoat' );
	}

	/**
	 * The general wording for a sign, without the numbers of one attempt. Used where
	 * many attempts are added up ("Why we stopped them").
	 *
	 * @param string $code Signal code.
	 * @return string
	 */
	public static function general_label( $code ) {
		if ( 0 === strpos( $code, 'velocity_' ) && 'velocity_ip_attempts' !== $code ) {
			return __( 'Too many failed cards', 'brickmoat' );
		}
		if ( 'fast_submit' === $code ) {
			return __( 'Filled in checkout faster than a person can', 'brickmoat' );
		}
		return self::label( $code, array( 'standing' => 1 ) );
	}

	/**
	 * Groups codes that mean the same to a merchant, for the "why we stopped them" list.
	 *
	 * @param string $code Signal code.
	 * @return string
	 */
	public static function group( $code ) {
		if ( 0 === strpos( $code, 'velocity_' ) && 'velocity_ip_attempts' !== $code ) {
			return 'velocity_declines';
		}
		return 'token_reused' === $code ? 'no_token' : $code;
	}

	/**
	 * Turns stored signals into the shape the admin screens read.
	 *
	 * @param array $stored List of array( code, points, args ) or array( 'c' =>, 'p' =>, 'a' => ).
	 * @return array<int,array{code:string,label:string,strength:string,points:int}>
	 */
	public static function to_rest( array $stored ) {
		$out = array();
		foreach ( $stored as $signal ) {
			$code = isset( $signal['c'] ) ? $signal['c'] : ( isset( $signal['code'] ) ? $signal['code'] : '' );
			if ( '' === $code ) {
				continue;
			}
			$args   = isset( $signal['a'] ) ? $signal['a'] : ( isset( $signal['args'] ) ? $signal['args'] : array() );
			$points = isset( $signal['p'] ) ? $signal['p'] : ( isset( $signal['points'] ) ? $signal['points'] : 0 );
			$out[]  = array(
				'code'     => (string) $code,
				'label'    => self::label( $code, (array) $args ),
				'strength' => self::strength( $code ),
				'points'   => (int) $points,
			);
		}
		return $out;
	}

	/**
	 * Plain label for a payment route.
	 *
	 * @param string $route Route id.
	 * @return string
	 */
	public static function route_label( $route ) {
		switch ( $route ) {
			case 'order_pay':
				return __( 'Pay-by-link page', 'brickmoat' );
			case 'add_payment_method':
				return __( 'Saved cards page', 'brickmoat' );
			case 'gateway_ajax':
				return __( 'PayPal button', 'brickmoat' );
		}
		return __( 'Checkout page', 'brickmoat' );
	}
}
