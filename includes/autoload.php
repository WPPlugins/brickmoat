<?php
/**
 * Class autoloader: Brickmoat\Foo_Bar lives in includes/class-foo-bar.php and
 * Brickmoat\Engine\Foo_Bar in includes/engine/class-foo-bar.php.
 *
 * @package Brickmoat
 */

defined( 'ABSPATH' ) || exit;

spl_autoload_register(
	static function ( $class_name ) {
		if ( 0 !== strpos( $class_name, 'Brickmoat\\' ) ) {
			return;
		}
		$parts = explode( '\\', substr( $class_name, 10 ) );
		$class = array_pop( $parts );
		$path  = __DIR__ . '/';
		foreach ( $parts as $part ) {
			$path .= strtolower( $part ) . '/';
		}
		$path .= 'class-' . strtolower( str_replace( '_', '-', $class ) ) . '.php';
		if ( is_readable( $path ) ) {
			require_once $path;
		}
	}
);
