<?php
/**
 * Email addresses: normalising, hashing and masking. No WordPress dependency.
 *
 * @package Brickmoat
 */

namespace Brickmoat\Engine;

defined( 'ABSPATH' ) || exit;

/**
 * Email helpers.
 */
final class Email {

	/**
	 * Normalises an address so that one mailbox always counts as one identity:
	 * lowercase, "+tag" removed, and dots removed for Gmail (which ignores them).
	 *
	 * @param string $email Raw address.
	 * @return string Normalised address, or '' when it is not an address.
	 */
	public static function normalise( $email ) {
		$email = strtolower( trim( (string) $email ) );
		$at    = strrpos( $email, '@' );
		if ( false === $at || 0 === $at || strlen( $email ) - 1 === $at ) {
			return '';
		}
		$local  = substr( $email, 0, $at );
		$domain = rtrim( substr( $email, $at + 1 ), '.' );

		$plus = strpos( $local, '+' );
		if ( false !== $plus ) {
			$local = substr( $local, 0, $plus );
		}
		if ( 'googlemail.com' === $domain ) {
			$domain = 'gmail.com';
		}
		if ( 'gmail.com' === $domain ) {
			$local = str_replace( '.', '', $local );
		}
		if ( '' === $local || '' === $domain ) {
			return '';
		}
		return $local . '@' . $domain;
	}

	/**
	 * The domain part of an address, lowercase.
	 *
	 * @param string $email Address.
	 * @return string
	 */
	public static function domain( $email ) {
		$email = strtolower( trim( (string) $email ) );
		$at    = strrpos( $email, '@' );
		return false === $at ? '' : rtrim( substr( $email, $at + 1 ), '.' );
	}

	/**
	 * Whether the address is on a throwaway-mailbox domain (or a subdomain of one).
	 *
	 * @param string $email   Address.
	 * @param array  $domains Known throwaway domains as array keys.
	 * @return bool
	 */
	public static function is_disposable( $email, array $domains ) {
		$domain = self::domain( $email );
		while ( '' !== $domain && false !== strpos( $domain, '.' ) ) {
			if ( isset( $domains[ $domain ] ) ) {
				return true;
			}
			$domain = substr( $domain, strpos( $domain, '.' ) + 1 );
		}
		return false;
	}

	/**
	 * The keyed hash stored instead of the address itself.
	 *
	 * @param string $email  Address (normalised here).
	 * @param string $secret This site's secret.
	 * @return string 64 hex characters, or '' for no address.
	 */
	public static function hash( $email, $secret ) {
		$normal = self::normalise( $email );
		return '' === $normal ? '' : hash_hmac( 'sha256', 'email|' . $normal, (string) $secret );
	}

	/**
	 * An address safe to show on screen: "j···@example.com".
	 *
	 * @param string $email Address.
	 * @return string
	 */
	public static function mask( $email ) {
		$email = trim( (string) $email );
		$at    = strrpos( $email, '@' );
		if ( false === $at || 0 === $at ) {
			return '';
		}
		return substr( $email, 0, 1 ) . '···' . substr( $email, $at );
	}
}
