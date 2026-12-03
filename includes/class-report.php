<?php
/**
 * The attack report a merchant can download and send to their payment provider.
 *
 * It is written on this site, from the store's own event log. Nothing is sent anywhere to make
 * it and no licence is involved. Stores connected to the Brickmoat service also get a copy
 * hosted by the service, which is a separate thing (see Attacks::detail(), reportUrl).
 *
 * @package Brickmoat
 */

namespace Brickmoat;

defined( 'ABSPATH' ) || exit;

/**
 * Attack report as a self-contained HTML file.
 */
final class Report {

	/**
	 * The name the downloaded file gets.
	 *
	 * @param array $attack Attack row.
	 * @return string
	 */
	public static function filename( array $attack ) {
		return 'brickmoat-attack-report-' . gmdate( 'Y-m-d', (int) $attack['started'] ) . '.html';
	}

	/**
	 * A whole number of minutes, in words.
	 *
	 * @param int $seconds Length in seconds.
	 * @return string
	 */
	private static function minutes( $seconds ) {
		$minutes = max( 1, (int) round( (int) $seconds / 60 ) );
		/* translators: %s: number of minutes. */
		return sprintf( _n( '%s minute', '%s minutes', $minutes, 'brickmoat' ), number_format_i18n( $minutes ) );
	}

	/**
	 * The report as one HTML document. Every value is escaped here.
	 *
	 * @param array $attack Attack row.
	 * @return string
	 */
	public static function html( array $attack ) {
		$summary = Attacks::summary( $attack );
		$detail  = Attacks::detail( $attack );
		$started = (int) $attack['started'];
		$ended   = (int) $attack['ended'];
		$running = 0 === $ended;
		$site    = wp_specialchars_decode( get_bloginfo( 'name' ), ENT_QUOTES );
		$stopped = (int) $summary['blocked'] + (int) $summary['challenged'];

		$facts = array(
			__( 'Store', 'brickmoat' )   => $site . ' (' . home_url( '/' ) . ')',
			__( 'Started', 'brickmoat' ) => Util::local_time( $started ),
			__( 'Ended', 'brickmoat' )   => $running ? __( 'Still in progress when this report was made', 'brickmoat' ) : Util::local_time( $ended ),
		);
		if ( ! $running ) {
			$facts[ __( 'Lasted', 'brickmoat' ) ] = self::minutes( $ended - $started );
		}
		if ( null !== $summary['detectedInSeconds'] ) {
			/* translators: %s: number of seconds. */
			$facts[ __( 'Noticed after', 'brickmoat' ) ] = sprintf( _n( '%s second', '%s seconds', (int) $summary['detectedInSeconds'], 'brickmoat' ), number_format_i18n( (int) $summary['detectedInSeconds'] ) );
		}

		$numbers = array(
			__( 'Payment attempts during the attack', 'brickmoat' ) => (int) $summary['attempts'],
			__( 'Stopped before the payment provider was contacted', 'brickmoat' ) => $stopped,
			__( 'Cards declined by the payment provider', 'brickmoat' ) => (int) $summary['declined'],
			__( 'Different internet addresses used', 'brickmoat' ) => (int) $summary['uniqueIps'],
			__( 'Different browsers or devices used', 'brickmoat' ) => (int) $summary['uniqueDevices'],
			__( 'Failed orders left behind', 'brickmoat' ) => (int) $summary['junkOrders'],
		);

		$css  = 'body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.55;color:#1b1b18;max-width:720px;margin:0 auto;padding:32px 20px}';
		$css .= 'h1{font-size:24px;line-height:1.25;margin:0 0 6px}h2{font-size:17px;margin:28px 0 8px}p{margin:0 0 12px}';
		$css .= 'table{border-collapse:collapse;width:100%;margin:0 0 8px}th,td{text-align:left;padding:7px 0;border-bottom:1px solid #e5e3dd;vertical-align:top}';
		$css .= 'td.n,th.n{text-align:right;font-variant-numeric:tabular-nums}td.k{color:#5e5d58;width:46%}.muted{color:#5e5d58;font-size:13px}';
		$css .= '@media print{body{padding:0}}';

		$html  = '<!doctype html><html lang="' . esc_attr( get_bloginfo( 'language' ) ) . '"><head><meta charset="utf-8">';
		$html .= '<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">';
		/* translators: %s: store name. */
		$html .= '<title>' . esc_html( sprintf( __( 'Card-testing attack report: %s', 'brickmoat' ), $site ) ) . '</title>';
		$html .= '<style>' . $css . '</style></head><body>';
		$html .= '<h1>' . esc_html__( 'Card-testing attack report', 'brickmoat' ) . '</h1>';
		$html .= '<p class="muted">' . esc_html(
			sprintf(
				/* translators: %s: date and time. */
				__( 'Made on %s from this store’s own checkout records.', 'brickmoat' ),
				Util::local_time( time() )
			)
		) . '</p>';

		$html .= '<h2>' . esc_html__( 'What happened', 'brickmoat' ) . '</h2>';
		$html .= '<p>' . esc_html__( 'Automated software used this store’s checkout to try many payment cards in a short time, a pattern known as card testing. These attempts were not made by the store’s customers. The store was running Brickmoat, which stopped most attempts before any payment was requested.', 'brickmoat' ) . '</p>';
		$html .= '<table>';
		foreach ( $facts as $label => $value ) {
			$html .= '<tr><td class="k">' . esc_html( $label ) . '</td><td>' . esc_html( $value ) . '</td></tr>';
		}
		$html .= '</table>';

		$html .= '<h2>' . esc_html__( 'The numbers', 'brickmoat' ) . '</h2><table>';
		foreach ( $numbers as $label => $value ) {
			$html .= '<tr><td>' . esc_html( $label ) . '</td><td class="n">' . esc_html( number_format_i18n( $value ) ) . '</td></tr>';
		}
		$html .= '</table>';

		if ( ! empty( $detail['sources'] ) ) {
			$html .= '<h2>' . esc_html__( 'Where the attempts came from', 'brickmoat' ) . '</h2><table>';
			$html .= '<tr><th>' . esc_html__( 'Country', 'brickmoat' ) . '</th><th>' . esc_html__( 'Kind of connection', 'brickmoat' ) . '</th><th class="n">' . esc_html__( 'Attempts', 'brickmoat' ) . '</th><th class="n">' . esc_html__( 'Share', 'brickmoat' ) . '</th></tr>';
			foreach ( array_slice( (array) $detail['sources'], 0, 15 ) as $source ) {
				$html .= '<tr><td>' . esc_html( (string) $source['country'] ) . '</td><td>' . esc_html( (string) $source['kind'] ) . '</td>';
				$html .= '<td class="n">' . esc_html( number_format_i18n( (int) $source['attempts'] ) ) . '</td>';
				$html .= '<td class="n">' . esc_html( number_format_i18n( 100 * (float) $source['share'], 1 ) ) . '%</td></tr>';
			}
			$html .= '</table>';
		}

		$on = array();
		foreach ( (array) $detail['protections'] as $protection ) {
			if ( ! empty( $protection['on'] ) ) {
				$on[] = (string) $protection['label'];
			}
		}
		if ( ! empty( $on ) ) {
			$html .= '<h2>' . esc_html__( 'What the store did about it', 'brickmoat' ) . '</h2><ul>';
			foreach ( $on as $label ) {
				$html .= '<li>' . esc_html( $label ) . '</li>';
			}
			$html .= '</ul>';
		}

		$html .= '<p class="muted">' . esc_html__( 'Card numbers are handled by the payment provider only. Brickmoat never sees or stores them, so none appear in this report.', 'brickmoat' ) . '</p>';
		$html .= '</body></html>';
		return $html;
	}
}
