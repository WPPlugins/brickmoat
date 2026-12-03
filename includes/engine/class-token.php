<?php
/**
 * The real-browser token, the "I'm human" pass and the small puzzle behind the pass.
 * Pure functions: everything they need is passed in. No WordPress dependency.
 *
 * Token   = sid . issued_at . HMAC-SHA256( secret, sid | ip_prefix | ua_hash | issued_at ) . device . device_mac
 * The first signature is exactly the one in the feature spec. The device fingerprint rides
 * along with its own short signature so that it cannot be swapped after the token was issued.
 *
 * @package Brickmoat
 */

namespace Brickmoat\Engine;

defined( 'ABSPATH' ) || exit;

/**
 * Token, pass and puzzle.
 */
final class Token {

	/** Youngest a token may be at checkout, in seconds. */
	const MIN_AGE = 5;
	/** Oldest a token may be at checkout, in seconds. */
	const MAX_AGE = 7200;
	/** A token used this many times or more is no longer accepted. */
	const MAX_USES = 10;
	/** Submitting sooner than this after the token was issued is "faster than a human". */
	const FAST_SUBMIT = 3;
	/** How long an "I'm human" pass lasts, in seconds. */
	const PASS_TTL = 1800;
	/** How many checkouts one pass covers. */
	const PASS_MAX_USES = 8;
	/** How long a puzzle may take, in seconds. */
	const POW_TTL = 300;

	/**
	 * A short fingerprint of a user agent string.
	 *
	 * @param string $user_agent User agent.
	 * @return string 16 hex characters.
	 */
	public static function ua_hash( $user_agent ) {
		return substr( hash( 'sha256', (string) $user_agent ), 0, 16 );
	}

	/**
	 * The device fingerprint: user agent, screen size, time zone and language.
	 *
	 * @param string $user_agent User agent.
	 * @param string $screen     Screen size as sent by the script, e.g. "1440x900x24".
	 * @param string $timezone   Time zone name.
	 * @param string $language   Browser language.
	 * @return string 64 hex characters (SHA-256).
	 */
	public static function device_hash( $user_agent, $screen, $timezone, $language ) {
		return hash( 'sha256', implode( '|', array( (string) $user_agent, (string) $screen, (string) $timezone, (string) $language ) ) );
	}

	/**
	 * The signature from the spec.
	 *
	 * @param string $secret    Site secret.
	 * @param string $sid       Session id.
	 * @param string $ip_prefix /24 or /48 of the visitor.
	 * @param string $ua_hash   User agent fingerprint.
	 * @param int    $issued_at Unix time.
	 * @return string 64 hex characters.
	 */
	public static function sign( $secret, $sid, $ip_prefix, $ua_hash, $issued_at ) {
		return hash_hmac( 'sha256', $sid . '|' . $ip_prefix . '|' . $ua_hash . '|' . (int) $issued_at, (string) $secret );
	}

	/**
	 * Builds a token.
	 *
	 * @param string $secret    Site secret.
	 * @param string $sid       Session id (hex).
	 * @param string $ip_prefix /24 or /48 of the visitor.
	 * @param string $ua_hash   User agent fingerprint.
	 * @param int    $issued_at Unix time.
	 * @param string $device    Device fingerprint (hex), or ''.
	 * @return string
	 */
	public static function build( $secret, $sid, $ip_prefix, $ua_hash, $issued_at, $device = '' ) {
		$device = '' === $device ? '0' : $device;
		$sig    = self::sign( $secret, $sid, $ip_prefix, $ua_hash, $issued_at );
		return implode( '.', array( $sid, (int) $issued_at, $sig, $device, self::device_mac( $secret, $sig, $device ) ) );
	}

	/**
	 * Ties the device fingerprint to a token signature.
	 *
	 * @param string $secret Site secret.
	 * @param string $sig    Token signature.
	 * @param string $device Device fingerprint.
	 * @return string 16 hex characters.
	 */
	private static function device_mac( $secret, $sig, $device ) {
		return substr( hash_hmac( 'sha256', 'device|' . $sig . '|' . $device, (string) $secret ), 0, 16 );
	}

	/**
	 * Checks a token. (How often it was used is counted by the caller.)
	 *
	 * @param string $token     Token as received.
	 * @param string $secret    Site secret.
	 * @param string $ip_prefix /24 or /48 of the visitor now.
	 * @param string $ua_hash   User agent fingerprint now.
	 * @param int    $now       Unix time.
	 * @return array{ok:bool,reason:string,sid:string,issued_at:int,age:int,device:string,signed:bool}
	 *         reason is '', 'missing', 'malformed', 'signature', 'young' or 'expired'. `signed` is true
	 *         when the signature is right for this visitor, whatever the age.
	 */
	public static function verify( $token, $secret, $ip_prefix, $ua_hash, $now ) {
		$result = array(
			'ok'        => false,
			'reason'    => 'missing',
			'sid'       => '',
			'issued_at' => 0,
			'age'       => 0,
			'device'    => '',
			'signed'    => false,
		);
		$token  = (string) $token;
		if ( '' === $token ) {
			return $result;
		}
		$result['reason'] = 'malformed';
		if ( strlen( $token ) > 260 ) {
			return $result;
		}
		$parts = explode( '.', $token );
		if ( 5 !== count( $parts ) ) {
			return $result;
		}
		list( $sid, $issued_at, $sig, $device, $mac ) = $parts;
		if ( ! ctype_xdigit( $sid ) || strlen( $sid ) < 16 || ! ctype_digit( $issued_at ) || ! ctype_xdigit( $sig ) || ! ctype_xdigit( $device ) || ! ctype_xdigit( $mac ) ) {
			return $result;
		}
		$issued_at        = (int) $issued_at;
		$result['reason'] = 'signature';
		if ( ! hash_equals( self::sign( $secret, $sid, $ip_prefix, $ua_hash, $issued_at ), $sig ) ) {
			return $result;
		}
		if ( ! hash_equals( self::device_mac( $secret, $sig, $device ), $mac ) ) {
			return $result;
		}
		$age                 = (int) $now - $issued_at;
		$result['signed']    = true;
		$result['sid']       = $sid;
		$result['issued_at'] = $issued_at;
		$result['age']       = $age;
		$result['device']    = '0' === $device ? '' : $device;
		if ( $age < self::MIN_AGE ) {
			$result['reason'] = 'young';
			return $result;
		}
		if ( $age > self::MAX_AGE ) {
			$result['reason'] = 'expired';
			return $result;
		}
		$result['ok']     = true;
		$result['reason'] = '';
		return $result;
	}

	/**
	 * Issues an "I'm human" pass, tied to one token and one visitor.
	 *
	 * @param string $secret    Site secret.
	 * @param string $sid       The token's session id.
	 * @param string $ip_prefix /24 or /48 of the visitor.
	 * @param string $ua_hash   User agent fingerprint.
	 * @param int    $now       Unix time.
	 * @return string
	 */
	public static function build_pass( $secret, $sid, $ip_prefix, $ua_hash, $now ) {
		return (int) $now . '.' . self::pass_sig( $secret, $sid, $ip_prefix, $ua_hash, (int) $now );
	}

	/**
	 * Checks a pass.
	 *
	 * @param string $pass      Pass as received.
	 * @param string $secret    Site secret.
	 * @param string $sid       The session id of the token it came with.
	 * @param string $ip_prefix /24 or /48 of the visitor now.
	 * @param string $ua_hash   User agent fingerprint now.
	 * @param int    $now       Unix time.
	 * @return bool
	 */
	public static function verify_pass( $pass, $secret, $sid, $ip_prefix, $ua_hash, $now ) {
		$parts = explode( '.', (string) $pass );
		if ( 2 !== count( $parts ) || ! ctype_digit( $parts[0] ) || '' === $sid ) {
			return false;
		}
		$issued = (int) $parts[0];
		if ( $issued > (int) $now + 60 || (int) $now - $issued > self::PASS_TTL ) {
			return false;
		}
		return hash_equals( self::pass_sig( $secret, $sid, $ip_prefix, $ua_hash, $issued ), $parts[1] );
	}

	/**
	 * Signature of a pass.
	 *
	 * @param string $secret    Site secret.
	 * @param string $sid       Session id.
	 * @param string $ip_prefix Visitor prefix.
	 * @param string $ua_hash   User agent fingerprint.
	 * @param int    $issued    Unix time.
	 * @return string
	 */
	private static function pass_sig( $secret, $sid, $ip_prefix, $ua_hash, $issued ) {
		return hash_hmac( 'sha256', 'pass|' . $sid . '|' . $ip_prefix . '|' . $ua_hash . '|' . $issued, (string) $secret );
	}

	/**
	 * Issues a puzzle: find a number so that sha256( nonce : number ) starts with `bits` zero bits.
	 *
	 * @param string $secret Site secret.
	 * @param string $nonce  Random hex string.
	 * @param int    $bits   Difficulty.
	 * @param string $bind   What the puzzle is tied to (the visitor).
	 * @param int    $now    Unix time.
	 * @return string
	 */
	public static function build_puzzle( $secret, $nonce, $bits, $bind, $now ) {
		$expires = (int) $now + self::POW_TTL;
		$bits    = (int) $bits;
		return implode( '.', array( $nonce, $bits, $expires, self::puzzle_sig( $secret, $nonce, $bits, $expires, $bind ) ) );
	}

	/**
	 * Checks a solved puzzle.
	 *
	 * @param string $puzzle   Puzzle as issued.
	 * @param string $solution The number the browser found.
	 * @param string $secret   Site secret.
	 * @param string $bind     What the puzzle is tied to now.
	 * @param int    $now      Unix time.
	 * @return string|false The puzzle's nonce when solved correctly, false otherwise.
	 */
	public static function verify_puzzle( $puzzle, $solution, $secret, $bind, $now ) {
		$parts    = explode( '.', (string) $puzzle );
		$solution = (string) $solution;
		if ( 4 !== count( $parts ) || ! ctype_xdigit( $parts[0] ) || ! ctype_digit( $parts[1] ) || ! ctype_digit( $parts[2] ) ) {
			return false;
		}
		if ( '' === $solution || strlen( $solution ) > 12 || ! ctype_digit( $solution ) ) {
			return false;
		}
		list( $nonce, $bits, $expires, $sig ) = $parts;
		$bits                                 = (int) $bits;
		if ( (int) $expires < (int) $now || $bits < 1 || $bits > 30 ) {
			return false;
		}
		if ( ! hash_equals( self::puzzle_sig( $secret, $nonce, $bits, (int) $expires, $bind ), $sig ) ) {
			return false;
		}
		return self::leading_zero_bits( hash( 'sha256', $nonce . ':' . $solution, true ) ) >= $bits ? $nonce : false;
	}

	/**
	 * Signature of a puzzle.
	 *
	 * @param string $secret  Site secret.
	 * @param string $nonce   Nonce.
	 * @param int    $bits    Difficulty.
	 * @param int    $expires Unix time.
	 * @param string $bind    Visitor binding.
	 * @return string
	 */
	private static function puzzle_sig( $secret, $nonce, $bits, $expires, $bind ) {
		return substr( hash_hmac( 'sha256', 'pow|' . $nonce . '|' . $bits . '|' . $expires . '|' . $bind, (string) $secret ), 0, 32 );
	}

	/**
	 * Counts the zero bits at the start of a binary string.
	 *
	 * @param string $binary Raw bytes.
	 * @return int
	 */
	public static function leading_zero_bits( $binary ) {
		$bits   = 0;
		$length = strlen( $binary );
		for ( $i = 0; $i < $length; $i++ ) {
			$byte = ord( $binary[ $i ] );
			if ( 0 === $byte ) {
				$bits += 8;
				continue;
			}
			for ( $mask = 0x80; $mask > 0 && 0 === ( $byte & $mask ); $mask >>= 1 ) {
				++$bits;
			}
			break;
		}
		return $bits;
	}
}
