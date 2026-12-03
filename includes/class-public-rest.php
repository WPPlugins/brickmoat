<?php
/**
 * The three public endpoints the storefront script calls: the real-browser token, and the
 * "I'm human" check (get a puzzle, hand in the answer). They are fetched by script, so
 * full-page caching does not break them.
 *
 * @package Brickmoat
 */

namespace Brickmoat;

use Brickmoat\Engine\Ip;
use Brickmoat\Engine\Token;

defined( 'ABSPATH' ) || exit;

/**
 * Public REST routes under /wp-json/brickmoat/v1.
 */
final class Public_Rest {

	/**
	 * Registers the routes.
	 */
	public static function routes() {
		$text = array(
			'type'              => 'string',
			'default'           => '',
			'sanitize_callback' => 'sanitize_text_field',
		);
		register_rest_route(
			Rest::ROUTE_NAMESPACE,
			'/token',
			array(
				'methods'             => 'POST',
				'callback'            => array( __CLASS__, 'token' ),
				// Public on purpose: shoppers are not logged in and shop pages are cached, so a nonce cannot be used. Rate-limited per address; the answer is a signed token tied to the caller.
				'permission_callback' => '__return_true',
				'args'                => array(
					'screen'   => $text,
					'timezone' => $text,
					'language' => $text,
				),
			)
		);
		register_rest_route(
			Rest::ROUTE_NAMESPACE,
			'/challenge',
			array(
				'methods'             => 'POST',
				'callback'            => array( __CLASS__, 'challenge' ),
				// Public on purpose: a logged-out shopper asks for the "I'm human" puzzle. Rate-limited per address; the puzzle is signed and tied to the caller.
				'permission_callback' => '__return_true',
			)
		);
		register_rest_route(
			Rest::ROUTE_NAMESPACE,
			'/challenge/verify',
			array(
				'methods'             => 'POST',
				'callback'            => array( __CLASS__, 'verify' ),
				// Public on purpose: the same shopper hands in the answer. Rate-limited; only a signed puzzle issued to this caller is accepted.
				'permission_callback' => '__return_true',
				'args'                => array(
					'puzzle'    => $text,
					'solution'  => $text,
					'turnstile' => $text,
				),
			)
		);
	}

	/**
	 * Who is calling.
	 *
	 * @return array{ip:string,prefix:string,ua:string,ua_hash:string,bind:string}
	 */
	private static function visitor() {
		$ip     = Client_Ip::get();
		$ua     = Client_Ip::server( 'HTTP_USER_AGENT' );
		$prefix = Ip::prefix( $ip );
		$hash   = Token::ua_hash( $ua );
		return array(
			'ip'      => $ip,
			'prefix'  => $prefix,
			'ua'      => $ua,
			'ua_hash' => $hash,
			'bind'    => $prefix . '|' . $hash,
		);
	}

	/**
	 * Counts a call and says whether this address is calling too often.
	 *
	 * @param string $name  Counter name.
	 * @param string $ip    Address.
	 * @param int    $limit Calls allowed in 10 minutes.
	 * @return bool True when over the limit.
	 */
	private static function too_many( $name, $ip, $limit ) {
		$key = Counters::key( 'r:' . $name, $ip );
		Counters::hit( array( $key ) );
		return Counters::sum( $key, 600 ) > $limit;
	}

	/**
	 * An answer that must never be cached.
	 *
	 * @param array $data   Body.
	 * @param int   $status HTTP status.
	 * @return \WP_REST_Response
	 */
	private static function answer( array $data, $status = 200 ) {
		$response = new \WP_REST_Response( $data, $status );
		$response->header( 'Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0, private' );
		$response->header( 'X-Robots-Tag', 'noindex' );
		return $response;
	}

	/**
	 * The friendly failure the script shows.
	 *
	 * @param int $status HTTP status.
	 * @return \WP_REST_Response
	 */
	private static function failed( $status = 400 ) {
		return self::answer(
			array(
				'code'    => 'brickmoat_check_failed',
				'message' => __( 'That did not work. Please try again.', 'brickmoat' ),
				'data'    => array( 'status' => $status ),
			),
			$status
		);
	}

	/**
	 * POST /token: issues the real-browser token (or returns the one the visitor already has).
	 *
	 * @param \WP_REST_Request $request Request.
	 * @return \WP_REST_Response
	 */
	public static function token( $request ) {
		try {
			$v      = self::visitor();
			$now    = time();
			$secret = Settings::secret();
			if ( '' === $v['ip'] || self::too_many( 'tk', $v['ip'], 120 ) ) {
				return self::failed( 429 );
			}
			$token = Context::input( 'HTTP_X_BM_TOKEN', '', 'bm_t' );
			$check = Token::verify( $token, $secret, $v['prefix'], $v['ua_hash'], $now );
			// Keep a token that is still good for a while; otherwise issue a fresh one.
			if ( ! $check['signed'] || $check['age'] > HOUR_IN_SECONDS ) {
				$device = Token::device_hash(
					$v['ua'],
					substr( (string) $request->get_param( 'screen' ), 0, 40 ),
					substr( (string) $request->get_param( 'timezone' ), 0, 64 ),
					substr( (string) $request->get_param( 'language' ), 0, 35 )
				);
				$token  = Token::build( $secret, bin2hex( random_bytes( 12 ) ), $v['prefix'], $v['ua_hash'], $now, $device );
				$check  = Token::verify( $token, $secret, $v['prefix'], $v['ua_hash'], $now );
			}
			Storefront::set_cookie( 'bm_t', $token, $check['issued_at'] + Token::MAX_AGE );

			$pass     = Context::input( 'HTTP_X_BM_PASS', '', 'bm_p' );
			$has_pass = '' !== $pass && Token::verify_pass( $pass, $secret, $check['sid'], $v['prefix'], $v['ua_hash'], $now );
			// Guests are asked up front while the store is under attack (or on the Strict level),
			// so they meet the check before pressing "Place order", not after.
			$ask = ! $has_pass && ( ( Lockdown::is_on() && Settings::value( 'challengeGuestsInLockdown' ) ) || 'strict' === Settings::value( 'level' ) );

			return self::answer(
				array(
					'token'     => $token,
					'ttl'       => max( 0, $check['issued_at'] + Token::MAX_AGE - $now ),
					'pass'      => $has_pass,
					'challenge' => (bool) $ask,
				)
			);
		} catch ( \Throwable $error ) {
			Util::log_error( 'Issuing a token failed', $error );
			return self::failed( 500 );
		}
	}

	/**
	 * POST /challenge: hands out the small puzzle behind the "I'm human" box.
	 *
	 * @return \WP_REST_Response
	 */
	public static function challenge() {
		try {
			$v = self::visitor();
			if ( '' === $v['ip'] || self::too_many( 'ch', $v['ip'], 40 ) ) {
				return self::failed( 429 );
			}
			/**
			 * Filters how hard the puzzle is, in leading zero bits (each extra bit doubles the work).
			 *
			 * @param int  $bits     Default 15, or 17 during lockdown.
			 * @param bool $lockdown Whether the store is in lockdown.
			 */
			$bits = (int) apply_filters( 'brickmoat_puzzle_bits', Lockdown::is_on() ? 17 : 15, Lockdown::is_on() );
			$bits = max( 8, min( 22, $bits ) );
			return self::answer(
				array(
					'puzzle' => Token::build_puzzle( Settings::secret(), bin2hex( random_bytes( 12 ) ), $bits, $v['bind'], time() ),
					'bits'   => $bits,
				)
			);
		} catch ( \Throwable $error ) {
			Util::log_error( 'Issuing a puzzle failed', $error );
			return self::failed( 500 );
		}
	}

	/**
	 * POST /challenge/verify: checks the answer and issues the pass.
	 *
	 * @param \WP_REST_Request $request Request.
	 * @return \WP_REST_Response
	 */
	public static function verify( $request ) {
		global $wpdb;
		try {
			$v      = self::visitor();
			$now    = time();
			$secret = Settings::secret();
			if ( '' === $v['ip'] || self::too_many( 'vf', $v['ip'], 40 ) ) {
				return self::failed( 429 );
			}
			// The pass belongs to a token, so the visitor needs one (any age).
			$token = Token::verify( Context::input( 'HTTP_X_BM_TOKEN', '', 'bm_t' ), $secret, $v['prefix'], $v['ua_hash'], $now );
			if ( ! $token['signed'] || $token['age'] > Token::MAX_AGE ) {
				return self::failed( 400 );
			}
			$nonce = Token::verify_puzzle( (string) $request->get_param( 'puzzle' ), (string) $request->get_param( 'solution' ), $secret, $v['bind'], $now );
			if ( false === $nonce ) {
				return self::failed( 400 );
			}
			// Each puzzle works once.
			$used = Counters::key( 'pw', $nonce );
			if ( Counters::sum( $used, Token::POW_TTL + 60 ) > 0 ) {
				return self::failed( 400 );
			}
			Counters::hit( array( $used ) );

			$site_key = (string) Settings::value( 'turnstileSiteKey' );
			$ts_key   = (string) Settings::value( 'turnstileSecret' );
			if ( '' !== $site_key && '' !== $ts_key && ! self::turnstile_ok( $ts_key, (string) $request->get_param( 'turnstile' ), $v['ip'] ) ) {
				return self::failed( 400 );
			}

			$pass = Token::build_pass( $secret, $token['sid'], $v['prefix'], $v['ua_hash'], $now );
			Storefront::set_cookie( 'bm_p', $pass, $now + Token::PASS_TTL );
			Storefront::set_cookie( 'bm_need', '', 0 );

			// The challenges this visitor was just given are answered.
			$table = Schema::table( 'events' );
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery -- The plugin's own table.
			$wpdb->query( $wpdb->prepare( "UPDATE %i SET outcome = 'challenge_passed' WHERE decision = 'challenge' AND outcome = 'unknown' AND ts > %d AND (sid = %s OR ip = %s)", $table, $now - Token::PASS_TTL, substr( $token['sid'], 0, 40 ), $v['ip'] ) );

			return self::answer(
				array(
					'pass' => $pass,
					'ttl'  => Token::PASS_TTL,
				)
			);
		} catch ( \Throwable $error ) {
			Util::log_error( 'Checking the human check failed', $error );
			return self::failed( 500 );
		}
	}

	/**
	 * Asks Cloudflare whether a Turnstile answer is genuine. If Cloudflare cannot be reached the
	 * shopper is let through on the puzzle alone, so an outage there never blocks a sale.
	 *
	 * @param string $secret   The merchant's Turnstile secret.
	 * @param string $response The answer from the widget.
	 * @param string $ip       Visitor address.
	 * @return bool
	 */
	private static function turnstile_ok( $secret, $response, $ip ) {
		if ( '' === $response ) {
			return false;
		}
		$answer = wp_remote_post(
			// Cloudflare Turnstile's verification API: a service call made only when the merchant has added Turnstile keys (see readme.txt, External services). No assets are loaded from it here.
			'https://challenges.cloudflare.com/turnstile/v0/siteverify', // phpcs:ignore PluginCheck.CodeAnalysis.Offloading.OffloadedContent
			array(
				'timeout' => 5,
				'body'    => array(
					'secret'   => $secret,
					'response' => $response,
					'remoteip' => $ip,
				),
			)
		);
		if ( is_wp_error( $answer ) || 200 !== (int) wp_remote_retrieve_response_code( $answer ) ) {
			return true;
		}
		$data = json_decode( (string) wp_remote_retrieve_body( $answer ), true );
		return is_array( $data ) && ! empty( $data['success'] );
	}
}
