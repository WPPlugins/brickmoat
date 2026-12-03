<?php
/**
 * Finds the visitor's internet address, trusting a proxy header only when the merchant's
 * setting says so.
 *
 * @package Brickmoat
 */

namespace Brickmoat;

use Brickmoat\Engine\Ip;

defined( 'ABSPATH' ) || exit;

/**
 * Visitor address.
 */
final class Client_Ip {

	/**
	 * Address found this request.
	 *
	 * @var string|null
	 */
	private static $cache = null;

	/**
	 * The visitor's address for this request.
	 *
	 * @return string '' when it cannot be determined (WP-CLI, cron).
	 */
	public static function get() {
		if ( null !== self::$cache ) {
			return self::$cache;
		}
		$remote = Ip::clean( self::server( 'REMOTE_ADDR' ) );
		$proxy  = (string) Settings::value( 'proxy' );
		$ip     = self::resolve( $remote, $proxy, self::server( 'HTTP_CF_CONNECTING_IP' ), self::server( 'HTTP_X_FORWARDED_FOR' ), self::server( 'HTTP_X_REAL_IP' ) );

		/**
		 * Filters the visitor address Brickmoat uses.
		 *
		 * @param string $ip     Address Brickmoat worked out.
		 * @param string $remote Address of the direct connection.
		 * @param string $proxy  The merchant's proxy setting: auto, direct, cloudflare or forwarded.
		 */
		$filtered    = apply_filters( 'brickmoat_client_ip', $ip, $remote, $proxy );
		$filtered    = is_string( $filtered ) ? Ip::clean( $filtered ) : '';
		self::$cache = '' !== $filtered ? $filtered : $ip;
		return self::$cache;
	}

	/**
	 * Whether this request really came through Cloudflare.
	 *
	 * @return bool
	 */
	public static function via_cloudflare() {
		$proxy = (string) Settings::value( 'proxy' );
		if ( 'auto' !== $proxy && 'cloudflare' !== $proxy ) {
			return false;
		}
		$remote = Ip::clean( self::server( 'REMOTE_ADDR' ) );
		return '' !== $remote && '' !== self::server( 'HTTP_CF_CONNECTING_IP' ) && Ip_Data::is_cloudflare( $remote );
	}

	/**
	 * Works the address out. Split from get() so it can be tested with plain values.
	 *
	 * @param string $remote    Address of the direct connection.
	 * @param string $proxy     auto, direct, cloudflare or forwarded.
	 * @param string $cf_header CF-Connecting-IP header.
	 * @param string $forwarded X-Forwarded-For header.
	 * @param string $real_ip   X-Real-IP header.
	 * @return string
	 */
	public static function resolve( $remote, $proxy, $cf_header, $forwarded, $real_ip ) {
		if ( 'forwarded' === $proxy ) {
			// The proxy closest to the server appends the address it saw, so read from the right
			// and take the first one that is not a private (proxy) address.
			$candidates = array_reverse( array_map( 'trim', explode( ',', (string) $forwarded ) ) );
			$fallback   = '';
			foreach ( $candidates as $candidate ) {
				$candidate = Ip::clean( $candidate );
				if ( '' === $candidate ) {
					continue;
				}
				if ( false !== filter_var( $candidate, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE ) ) {
					return $candidate;
				}
				$fallback = $candidate;
			}
			$real = Ip::clean( $real_ip );
			if ( '' !== $real ) {
				return $real;
			}
			return '' !== $fallback ? $fallback : $remote;
		}

		if ( 'auto' === $proxy || 'cloudflare' === $proxy ) {
			// Only believe Cloudflare's header when the connection really comes from Cloudflare.
			$cf = Ip::clean( $cf_header );
			if ( '' !== $cf && '' !== $remote && Ip_Data::is_cloudflare( $remote ) ) {
				return $cf;
			}
		}
		return $remote;
	}

	/**
	 * Reads a server variable as a string.
	 *
	 * @param string $key Key in $_SERVER.
	 * @return string
	 */
	public static function server( $key ) {
		// phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Sanitised on the next line.
		$value = isset( $_SERVER[ $key ] ) ? wp_unslash( $_SERVER[ $key ] ) : '';
		return is_string( $value ) ? trim( sanitize_text_field( $value ) ) : '';
	}

	/**
	 * Forgets the address found this request (tests, WP-CLI).
	 */
	public static function flush() {
		self::$cache = null;
	}
}
