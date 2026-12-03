<?php
/**
 * Which country a visitor is in, using what the store already has: Cloudflare's country
 * header (when the request really came through Cloudflare) or WooCommerce's geolocation.
 *
 * @package Brickmoat
 */

namespace Brickmoat;

defined( 'ABSPATH' ) || exit;

/**
 * Country lookup.
 */
final class Geo {

	/**
	 * Two-letter country code for an address, or '' when unknown.
	 *
	 * @param string $ip Address.
	 * @return string
	 */
	public static function country( $ip ) {
		$code = '';
		try {
			if ( Client_Ip::via_cloudflare() ) {
				$code = strtoupper( Client_Ip::server( 'HTTP_CF_IPCOUNTRY' ) );
			}
			if ( ! self::is_code( $code ) && '' !== $ip ) {
				// WooCommerce's MaxMind integration answers through this filter; no outside call is made.
				$geo  = apply_filters(
					'woocommerce_get_geolocation', // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedHooknameFound -- WooCommerce's own filter, read here, not a hook of this plugin.
					array(
						'country'  => '',
						'state'    => '',
						'city'     => '',
						'postcode' => '',
					),
					$ip
				);
				$code = is_array( $geo ) && isset( $geo['country'] ) ? strtoupper( (string) $geo['country'] ) : '';
			}
		} catch ( \Throwable $e ) {
			$code = '';
		}

		/**
		 * Filters the country Brickmoat found for a visitor address.
		 *
		 * @param string $code Two-letter country code, or '' when unknown.
		 * @param string $ip   Visitor address.
		 */
		$code = (string) apply_filters( 'brickmoat_geo_country', $code, $ip );
		$code = strtoupper( $code );
		return self::is_code( $code ) ? $code : '';
	}

	/**
	 * Whether a value looks like a real country code (Cloudflare uses XX and T1 for unknown and Tor).
	 *
	 * @param string $code Value.
	 * @return bool
	 */
	private static function is_code( $code ) {
		return 2 === strlen( $code ) && ctype_alpha( $code ) && 'XX' !== $code;
	}

	/**
	 * Country name for a code, in the site's language.
	 *
	 * @param string $code Two-letter code.
	 * @return string '' when unknown.
	 */
	public static function name( $code ) {
		if ( '' === $code || ! function_exists( 'WC' ) || ! WC()->countries ) {
			return '';
		}
		$countries = WC()->countries->get_countries();
		return isset( $countries[ $code ] ) ? html_entity_decode( (string) $countries[ $code ], ENT_QUOTES, 'UTF-8' ) : '';
	}
}
