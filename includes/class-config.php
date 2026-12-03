<?php
/**
 * Plugin configuration.
 *
 * @package Brickmoat
 */

namespace Brickmoat;

defined( 'ABSPATH' ) || exit;

/**
 * Where the plugin finds the Brickmoat API.
 */
final class Config {

	/**
	 * The API every real store talks to.
	 */
	const PRODUCTION_API_BASE = 'https://woo.brickmoat.com/api/v1';

	/**
	 * Brickmoat's support chat, a page hosted by Crisp. It is only ever a link the
	 * administrator can follow: the plugin loads nothing from it and sends nothing to it.
	 */
	const SUPPORT_CHAT_URL = 'https://go.crisp.chat/chat/embed/?website_id=d95a4503-95df-4269-bd8e-abdce9051df5';

	/**
	 * Base URL of the Brickmoat API, without a trailing slash.
	 *
	 * Production unless BRICKMOAT_API_BASE is defined in wp-config.php, which is how a
	 * development store is pointed at a local API. It is deliberately not a setting in
	 * the database: nothing a visitor or another plugin can change may redirect where
	 * a store sends its data.
	 *
	 * @return string
	 */
	public static function api_base() {
		$base = self::PRODUCTION_API_BASE;
		if ( defined( 'BRICKMOAT_API_BASE' ) ) {
			$override = constant( 'BRICKMOAT_API_BASE' );
			if ( is_string( $override ) && '' !== trim( $override ) && self::is_http_url( $override ) ) {
				$base = trim( $override );
			}
		}
		return rtrim( $base, '/' );
	}

	/**
	 * Whether the plugin is talking to something other than the production API.
	 *
	 * @return bool
	 */
	public static function is_development() {
		return self::api_base() !== self::PRODUCTION_API_BASE;
	}

	/**
	 * Whether a value is an absolute http(s) URL with a host.
	 *
	 * @param string $url Value to check.
	 * @return bool
	 */
	private static function is_http_url( $url ) {
		// phpcs:ignore WordPress.WP.AlternativeFunctions.parse_url_parse_url -- No WordPress dependency, so this class is unit-testable on its own.
		$parts = parse_url( trim( $url ) );
		return is_array( $parts )
			&& isset( $parts['scheme'], $parts['host'] )
			&& in_array( strtolower( $parts['scheme'] ), array( 'http', 'https' ), true )
			&& '' !== $parts['host'];
	}
}
