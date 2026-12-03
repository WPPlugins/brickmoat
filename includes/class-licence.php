<?php
/**
 * The optional licence key for the hosted Brickmoat service. The plugin works fully without
 * one and nothing in it is switched off or limited by this class: the key is what the service
 * asks for, and the flag kept here only says whether the plugin should talk to the service.
 *
 * @package Brickmoat
 */

namespace Brickmoat;

defined( 'ABSPATH' ) || exit;

/**
 * Licence state.
 */
final class Licence {

	const OPTION      = 'brickmoat_licence';
	const FLAG_OPTION = 'brickmoat_pro';
	/** How long the store stays connected when the service cannot be reached. */
	const GRACE_SECONDS = 86400;

	/**
	 * The stored licence.
	 *
	 * @return array
	 */
	public static function stored() {
		$stored = get_option( self::OPTION, array() );
		$stored = is_array( $stored ) ? $stored : array();
		return array_merge(
			array(
				'key'       => '',
				'plan'      => 'free',
				'status'    => 'none',
				'proActive' => false,
				'renewsAt'  => null,
				'expiredAt' => null,
				'checkedAt' => 0,
				'lastOkAt'  => 0,
				'message'   => '',
			),
			$stored
		);
	}

	/**
	 * Saves the licence, and the small flag every checkout reads.
	 *
	 * @param array $licence Licence.
	 */
	private static function save( array $licence ) {
		$was_on = self::service_on();
		update_option( self::OPTION, $licence, false );
		update_option( self::FLAG_OPTION, ! empty( $licence['proActive'] ) ? '1' : '0', true );
		if ( $was_on && empty( $licence['proActive'] ) ) {
			// The service ended the connection: nothing more is shared, so drop what was waiting to be
			// sent, and hand back the service's list of bots seen on other stores.
			Reporter::forget_all();
			Network::clear();
		}
	}

	/**
	 * The saved key, or ''.
	 *
	 * @return string
	 */
	public static function key() {
		$stored = self::stored();
		return is_string( $stored['key'] ) ? $stored['key'] : '';
	}

	/**
	 * Whether this store is connected to the Brickmoat service: a key is saved and the service
	 * accepted it. Used only to decide whether to call the service (report attackers, download
	 * the shared list, ask about an email). No feature of the plugin itself depends on it.
	 *
	 * @return bool
	 */
	public static function service_on() {
		return '1' === get_option( self::FLAG_OPTION, '0' );
	}

	/**
	 * The key with its second half hidden: "BM-7F3K-····-····".
	 *
	 * @param string $key Key.
	 * @return string
	 */
	public static function mask( $key ) {
		$key = (string) $key;
		if ( '' === $key ) {
			return '';
		}
		$parts = explode( '-', $key );
		if ( count( $parts ) < 3 ) {
			return substr( $key, 0, 4 ) . '····';
		}
		$out = array();
		foreach ( $parts as $index => $part ) {
			$out[] = $index < 2 ? $part : '····';
		}
		return implode( '-', $out );
	}

	/**
	 * The licence as the admin screens read it. The full key never leaves the server.
	 *
	 * @return array LicenceState.
	 */
	public static function to_rest() {
		$l = self::stored();
		return array(
			'plan'      => in_array( $l['plan'], array( 'pro', 'agency' ), true ) ? $l['plan'] : 'free',
			'status'    => in_array( $l['status'], array( 'none', 'active', 'trialing', 'expired', 'invalid', 'unreachable' ), true ) ? $l['status'] : 'none',
			'proActive' => self::service_on(),
			'keyMasked' => self::mask( $l['key'] ),
			'renewsAt'  => is_string( $l['renewsAt'] ) && '' !== $l['renewsAt'] ? $l['renewsAt'] : null,
			'expiredAt' => is_string( $l['expiredAt'] ) && '' !== $l['expiredAt'] ? $l['expiredAt'] : null,
			'checkedAt' => Util::iso( (int) $l['checkedAt'] ),
			'message'   => (string) $l['message'],
		);
	}

	/**
	 * Saves a key and activates it for this site.
	 *
	 * @param string $key Licence key as typed.
	 * @return true|\WP_Error
	 */
	public static function activate( $key ) {
		$key = trim( (string) $key );
		// Keys come from the checkout provider and may contain symbols such as % + ; ^, so any
		// printable character is allowed; the Brickmoat service applies the same rule.
		if ( ! preg_match( '/^[\x21-\x7e]{8,128}$/', $key ) ) {
			return new \WP_Error( 'brickmoat_invalid_key', __( 'That does not look like a Brickmoat licence key. Copy the whole key from your purchase email and paste it here.', 'brickmoat' ), array( 'status' => 400 ) );
		}
		$licence = self::stored();
		if ( $licence['key'] !== $key ) {
			// A different key: nothing known about the old one applies to it.
			$licence = array_merge(
				$licence,
				array(
					'key'       => $key,
					'plan'      => 'free',
					'status'    => 'none',
					'proActive' => false,
					'renewsAt'  => null,
					'expiredAt' => null,
					'lastOkAt'  => 0,
					'message'   => '',
				)
			);
		}
		self::apply( Api_Client::request( 'POST', '/licence/activate', null, 8, $key ), $licence, true );
		return true;
	}

	/**
	 * Frees this site's seat and forgets the key.
	 */
	public static function deactivate() {
		if ( '' !== self::key() ) {
			Api_Client::request( 'POST', '/licence/deactivate', null, 5 );
		}
		delete_option( self::OPTION );
		update_option( self::FLAG_OPTION, '0', true );
		Network::clear();
		Reporter::forget_all();
	}

	/**
	 * Checks the licence with the service again.
	 *
	 * @param bool $by_person Whether a person asked (shows "could not reach" problems).
	 */
	public static function refresh( $by_person = true ) {
		$licence = self::stored();
		if ( '' === $licence['key'] ) {
			return;
		}
		self::apply( Api_Client::request( 'GET', '/licence', null, $by_person ? 8 : 5 ), $licence, $by_person );
	}

	/**
	 * Applies a licence that came back with another answer (the 5-minute check-in).
	 *
	 * @param array $info LicenceInfo from the service.
	 */
	public static function apply_info( array $info ) {
		self::save( self::from_info( $info, self::stored() ) );
	}

	/**
	 * Turns the service's licence into the stored shape.
	 *
	 * @param array $info    LicenceInfo.
	 * @param array $licence Stored licence to update.
	 * @return array
	 */
	private static function from_info( array $info, array $licence ) {
		$server = isset( $info['status'] ) ? (string) $info['status'] : '';
		$status = in_array( $server, array( 'active', 'trialing' ), true ) ? $server : 'expired';
		$now    = time();
		return array_merge(
			$licence,
			array(
				'plan'      => isset( $info['plan'] ) && 'agency' === $info['plan'] ? 'agency' : 'pro',
				'status'    => $status,
				'proActive' => 'expired' !== $status && ! empty( $info['proActive'] ),
				'renewsAt'  => isset( $info['renewsAt'] ) && is_string( $info['renewsAt'] ) ? sanitize_text_field( $info['renewsAt'] ) : null,
				'expiredAt' => isset( $info['endedAt'] ) && is_string( $info['endedAt'] ) ? sanitize_text_field( $info['endedAt'] ) : null,
				'checkedAt' => $now,
				'lastOkAt'  => $now,
				'message'   => 'expired' === $status ? __( 'Your Pro plan has ended, so protection from other stores is off. Free protection is still on. Renew to switch it back on.', 'brickmoat' ) : '',
			)
		);
	}

	/**
	 * Applies an answer from /licence or /licence/activate.
	 *
	 * @param array $answer    Answer from Api_Client::request().
	 * @param array $licence   Stored licence (with the key to save).
	 * @param bool  $by_person Whether a person asked.
	 */
	public static function apply( array $answer, array $licence, $by_person ) {
		$now = time();
		if ( $answer['ok'] && isset( $answer['data']['licence'] ) && is_array( $answer['data']['licence'] ) ) {
			self::save( self::from_info( $answer['data']['licence'], $licence ) );
			return;
		}

		$licence['checkedAt'] = $now;
		$status               = (int) $answer['status'];
		if ( 401 === $status ) {
			$licence = array_merge(
				$licence,
				array(
					'plan'      => 'free',
					'status'    => 'invalid',
					'proActive' => false,
					'message'   => __( 'That licence key was not recognised. Check it and try again.', 'brickmoat' ),
				)
			);
		} elseif ( 402 === $status ) {
			// The service says when the plan ended and which plan it was.
			$info    = isset( $answer['data']['licence'] ) && is_array( $answer['data']['licence'] ) ? $answer['data']['licence'] : array();
			$plan    = isset( $info['plan'] ) && in_array( $info['plan'], array( 'pro', 'agency' ), true ) ? $info['plan'] : ( in_array( $licence['plan'], array( 'pro', 'agency' ), true ) ? $licence['plan'] : 'pro' );
			$licence = array_merge(
				$licence,
				array(
					'plan'      => $plan,
					'status'    => 'expired',
					'proActive' => false,
					'renewsAt'  => null,
					'expiredAt' => isset( $info['endedAt'] ) && is_string( $info['endedAt'] ) ? sanitize_text_field( $info['endedAt'] ) : $licence['expiredAt'],
					'message'   => __( 'Your Pro plan has ended, so protection from other stores is off. Free protection is still on. Renew to switch it back on.', 'brickmoat' ),
				)
			);
		} elseif ( 403 === $status ) {
			$licence = array_merge(
				$licence,
				array(
					'plan'      => 'free',
					'status'    => 'invalid',
					'proActive' => false,
					'message'   => 'site_limit_reached' === $answer['code']
						? __( 'This licence is already in use on as many stores as it allows. Remove it from another store, or upgrade your plan.', 'brickmoat' )
						: __( 'This licence key belongs to a different store.', 'brickmoat' ),
				)
			);
		} else {
			// The service is down or slow. Pro stays on for a day; the free protection never depends on it.
			$was_on = ! empty( $licence['proActive'] ) && $now - (int) $licence['lastOkAt'] < self::GRACE_SECONDS;
			if ( $was_on ) {
				$licence['message'] = $by_person ? __( 'We could not reach Brickmoat just now. Your Pro features are still on; we will check again in a few minutes.', 'brickmoat' ) : (string) $licence['message'];
			} else {
				$licence = array_merge(
					$licence,
					array(
						'status'    => 'unreachable',
						'proActive' => false,
						'message'   => __( 'We could not reach Brickmoat to check your licence. Your checkout is still protected; we will try again in a few minutes.', 'brickmoat' ),
					)
				);
			}
		}
		self::save( $licence );
	}
}
