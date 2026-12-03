<?php
/**
 * The bundled data files: hosting companies' address ranges, throwaway email domains and
 * Cloudflare's proxy ranges. Built by scripts/update-plugin-data.mjs from published lists.
 *
 * @package Brickmoat
 */

namespace Brickmoat;

use Brickmoat\Engine\Email;
use Brickmoat\Engine\Ip;

defined( 'ABSPATH' ) || exit;

/**
 * Lookups in the bundled data.
 */
final class Ip_Data {

	/**
	 * Data files loaded this request.
	 *
	 * @var array<string,array>
	 */
	private static $loaded = array();

	/**
	 * Loads one data file.
	 *
	 * @param string $name File name without ".php".
	 * @return array
	 */
	private static function load( $name ) {
		if ( ! isset( self::$loaded[ $name ] ) ) {
			$file                  = dirname( __DIR__ ) . '/data/' . $name . '.php';
			$data                  = is_readable( $file ) ? require $file : array();
			self::$loaded[ $name ] = is_array( $data ) ? $data : array();
		}
		return self::$loaded[ $name ];
	}

	/**
	 * The hosting company an address belongs to.
	 *
	 * @param string $ip Address.
	 * @return string Company name, or '' for an ordinary home, office or phone connection.
	 */
	public static function hosting( $ip ) {
		if ( ! Ip::is_valid( $ip ) ) {
			return '';
		}
		$data  = self::load( 'hosting-ranges' );
		$owner = Ip::find_range( $ip, $data );
		if ( null === $owner ) {
			return '';
		}
		return isset( $data['providers'][ $owner ] ) ? (string) $data['providers'][ $owner ] : 'Hosting company';
	}

	/**
	 * Whether an email address is on a throwaway-mailbox domain.
	 *
	 * @param string $email Address.
	 * @return bool
	 */
	public static function is_disposable( $email ) {
		$data = self::load( 'disposable-domains' );
		return isset( $data['domains'] ) && Email::is_disposable( $email, $data['domains'] );
	}

	/**
	 * Whether an address is one of Cloudflare's proxy servers.
	 *
	 * @param string $ip Address.
	 * @return bool
	 */
	public static function is_cloudflare( $ip ) {
		$data = self::load( 'cloudflare-ips' );
		$list = Ip::is_v6( $ip ) ? ( isset( $data['v6'] ) ? $data['v6'] : array() ) : ( isset( $data['v4'] ) ? $data['v4'] : array() );
		return Ip::in_list( $ip, $list );
	}
}
