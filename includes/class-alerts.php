<?php
/**
 * Alerts: one when an attack starts, one when it ends, and an optional daily digest. Never one
 * per blocked attempt. They go out by email and, when the merchant pasted a webhook address in
 * Settings, to their own Slack channel. Both are sent from this site; no licence is involved.
 *
 * @package Brickmoat
 */

namespace Brickmoat;

defined( 'ABSPATH' ) || exit;

/**
 * Alerts by email and Slack.
 */
final class Alerts {

	/**
	 * Plain-text version of the email being sent, picked up by PHPMailer.
	 *
	 * @var string
	 */
	private static $alt_body = '';

	/**
	 * An attack started.
	 *
	 * @param array $attack Attack row.
	 */
	public static function attack_started( array $attack ) {
		if ( ! Settings::value( 'alertOnStart' ) ) {
			return;
		}
		$locked = (int) $attack['lockdown_at'] > 0;
		$site   = wp_specialchars_decode( get_bloginfo( 'name' ), ENT_QUOTES );
		$when   = Util::local_time( (int) $attack['started'] );
		$lines  = array(
			/* translators: %s: date and time. */
			sprintf( __( 'Bots started testing stolen card numbers on your checkout at %s.', 'brickmoat' ), $when ),
		);
		if ( $locked ) {
			$lines[] = __( 'Brickmoat has switched lockdown on, so they are being stopped before any card is charged. Guest shoppers are asked a quick “I’m human” question; real customers can still buy.', 'brickmoat' );
			$lines[] = __( 'You don’t need to do anything. Lockdown turns off by itself after an hour of calm, and we’ll email you a summary then.', 'brickmoat' );
		} else {
			$lines[] = __( 'Automatic lockdown is switched off in your settings, so Brickmoat is using its normal checks. You can start lockdown yourself from the Brickmoat page.', 'brickmoat' );
		}
		self::send(
			/* translators: %s: store name. */
			sprintf( __( '[%s] Card-testing attack in progress', 'brickmoat' ), $site ),
			__( 'Card-testing attack in progress', 'brickmoat' ),
			$lines,
			array(),
			__( 'View the attack', 'brickmoat' ),
			admin_url( 'admin.php?page=brickmoat' )
		);
	}

	/**
	 * Other stores are being attacked in a way that could reach this one. This only tells the
	 * administrator; nothing on the store is changed.
	 *
	 * @param string $gateway Name of the payment method the attack is aimed at, or '' for any.
	 */
	public static function network_warning( $gateway ) {
		if ( ! Settings::value( 'alertOnStart' ) ) {
			return;
		}
		$site  = wp_specialchars_decode( get_bloginfo( 'name' ), ENT_QUOTES );
		$lines = array(
			'' !== $gateway
				/* translators: %s: name of a payment method, e.g. "Credit / Debit Card". */
				? sprintf( __( 'Other stores that use Brickmoat are being attacked by bots testing stolen cards on %s, and the same attack may reach your store.', 'brickmoat' ), $gateway )
				: __( 'Other stores that use Brickmoat are being attacked by bots testing stolen cards, and the same attack may reach your store.', 'brickmoat' ),
			__( 'Nothing on your store has been changed. Brickmoat keeps checking every payment attempt as usual, and locks down by itself if the attack arrives and automatic lockdown is on.', 'brickmoat' ),
			__( 'If you would rather not wait, open Brickmoat and press “Start lockdown”.', 'brickmoat' ),
		);
		self::send(
			/* translators: %s: store name. */
			sprintf( __( '[%s] Card-testing attack on other stores', 'brickmoat' ), $site ),
			__( 'Card-testing attack on other stores', 'brickmoat' ),
			$lines,
			array(),
			__( 'Open Brickmoat', 'brickmoat' ),
			admin_url( 'admin.php?page=brickmoat' )
		);
	}

	/**
	 * An attack ended. Also the one summary that replaces the failed-order emails held during it.
	 *
	 * @param array $attack Attack row (closed).
	 */
	public static function attack_ended( array $attack ) {
		$held = (int) $attack['emails_held'];
		// A manual lockdown with nothing to report needs no email; held emails are always accounted for.
		if ( ! Settings::value( 'alertOnEnd' ) && 0 === $held ) {
			return;
		}
		if ( 'manual' === $attack['trigger_name'] && 0 === $held && 0 === (int) $attack['blocked'] && 0 === (int) $attack['declined'] ) {
			return;
		}
		$site    = wp_specialchars_decode( get_bloginfo( 'name' ), ENT_QUOTES );
		$stopped = (int) $attack['blocked'] + (int) $attack['challenged'];
		$lines   = array(
			sprintf(
				/* translators: 1: start date and time, 2: end date and time. */
				__( 'The attack on your checkout lasted from %1$s to %2$s. Brickmoat is back in normal mode.', 'brickmoat' ),
				Util::local_time( (int) $attack['started'] ),
				Util::local_time( (int) $attack['ended'] )
			),
		);
		$facts   = array(
			__( 'Payment attempts', 'brickmoat' )         => number_format_i18n( (int) $attack['attempts'] ),
			__( 'Stopped by Brickmoat', 'brickmoat' )     => number_format_i18n( $stopped ),
			__( 'Cards declined', 'brickmoat' )           => number_format_i18n( (int) $attack['declined'] ),
			__( 'Different addresses used', 'brickmoat' ) => number_format_i18n( (int) $attack['unique_ips'] ),
		);
		if ( (int) $attack['junk_orders'] > 0 ) {
			$facts[ __( 'Junk orders to clean up', 'brickmoat' ) ] = number_format_i18n( (int) $attack['junk_orders'] );
			$lines[] = __( 'The failed orders the bots left behind can be moved to Trash in one click. Real orders are never touched.', 'brickmoat' );
		}
		if ( $held > 0 ) {
			$lines[] = sprintf(
				/* translators: %s: number of emails. */
				_n( 'During the attack we held back %s failed-order email. This message replaces it.', 'During the attack we held back %s failed-order emails. This message replaces them.', $held, 'brickmoat' ),
				number_format_i18n( $held )
			);
		}
		self::send(
			/* translators: %s: store name. */
			sprintf( __( '[%s] The attack is over', 'brickmoat' ), $site ),
			__( 'The attack is over', 'brickmoat' ),
			$lines,
			$facts,
			(int) $attack['junk_orders'] > 0 ? __( 'Review and clean up', 'brickmoat' ) : __( 'View the summary', 'brickmoat' ),
			admin_url( (int) $attack['junk_orders'] > 0 ? 'admin.php?page=brickmoat-cleanup' : 'admin.php?page=brickmoat' )
		);
	}

	/**
	 * Yesterday's numbers, when the merchant asked for a daily email.
	 */
	public static function daily_digest() {
		if ( ! Settings::value( 'dailyDigest' ) ) {
			return;
		}
		$zone  = wp_timezone();
		$today = new \DateTimeImmutable( 'today', $zone );
		$from  = $today->modify( '-1 day' )->getTimestamp();
		$to    = $today->getTimestamp() - 1;
		$t     = Events::totals( $from, $to );
		$site  = wp_specialchars_decode( get_bloginfo( 'name' ), ENT_QUOTES );
		$lines = array(
			0 === $t['attempts']
				? __( 'Nobody tried to pay on your store yesterday, so there is nothing to report.', 'brickmoat' )
				: ( 0 === $t['blocked']
					? __( 'A quiet day: no bots were blocked yesterday.', 'brickmoat' )
					/* translators: %s: number of blocked attempts. */
					: sprintf( _n( 'Brickmoat blocked %s bot attempt yesterday, before any card was charged.', 'Brickmoat blocked %s bot attempts yesterday, before any card was charged.', $t['blocked'], 'brickmoat' ), number_format_i18n( $t['blocked'] ) ) ),
		);
		$facts = array(
			__( 'Checkout attempts', 'brickmoat' ) => number_format_i18n( $t['attempts'] ),
			__( 'Bots blocked', 'brickmoat' )      => number_format_i18n( $t['blocked'] ),
			__( 'Asked to prove they’re human', 'brickmoat' ) => number_format_i18n( $t['challenged'] ),
			__( 'Cards declined', 'brickmoat' )    => number_format_i18n( $t['declined'] ),
		);
		self::send(
			/* translators: %s: store name. */
			sprintf( __( '[%s] Yesterday on your checkout', 'brickmoat' ), $site ),
			__( 'Yesterday on your checkout', 'brickmoat' ),
			$lines,
			$facts,
			__( 'Open Brickmoat', 'brickmoat' ),
			admin_url( 'admin.php?page=brickmoat' )
		);
	}

	/**
	 * Sends one email as HTML with a plain-text alternative.
	 *
	 * @param string               $subject Subject line.
	 * @param string               $heading Heading inside the email.
	 * @param string[]             $lines   Paragraphs.
	 * @param array<string,string> $facts   Label => value rows.
	 * @param string               $button  Link text.
	 * @param string               $url     Link address.
	 */
	private static function send( $subject, $heading, array $lines, array $facts, $button, $url ) {
		self::slack( $heading, $lines, $facts, $button, $url );
		$to = Settings::alert_recipients();
		if ( empty( $to ) ) {
			return;
		}
		$html  = '<div style="font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.55;color:#1b1b18;max-width:560px;margin:0 auto;padding:24px 16px;">';
		$html .= '<h1 style="font-size:20px;line-height:1.3;margin:0 0 16px;">' . esc_html( $heading ) . '</h1>';
		$text  = $heading . "\n\n";
		foreach ( $lines as $line ) {
			$html .= '<p style="margin:0 0 12px;">' . esc_html( $line ) . '</p>';
			$text .= $line . "\n\n";
		}
		if ( ! empty( $facts ) ) {
			$html .= '<table role="presentation" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:8px 0 16px;width:100%;">';
			foreach ( $facts as $label => $value ) {
				$html .= '<tr><td style="padding:6px 0;border-bottom:1px solid #e5e3dd;color:#5e5d58;">' . esc_html( $label ) . '</td><td style="padding:6px 0;border-bottom:1px solid #e5e3dd;text-align:right;font-weight:600;">' . esc_html( $value ) . '</td></tr>';
				$text .= $label . ': ' . $value . "\n";
			}
			$html .= '</table>';
			$text .= "\n";
		}
		$html .= '<p style="margin:16px 0;"><a href="' . esc_url( $url ) . '" style="display:inline-block;background:#1e4e79;color:#ffffff;text-decoration:none;padding:10px 16px;border-radius:6px;font-weight:600;">' . esc_html( $button ) . '</a></p>';
		$html .= '<p style="margin:24px 0 0;font-size:13px;color:#5e5d58;">' . esc_html__( 'Sent by Brickmoat, the plugin protecting your checkout. You can change these emails under Brickmoat > Settings > Alerts.', 'brickmoat' ) . '</p></div>';
		$text .= $button . ': ' . $url . "\n\n" . __( 'Sent by Brickmoat, the plugin protecting your checkout. You can change these emails under Brickmoat > Settings > Alerts.', 'brickmoat' ) . "\n";

		self::$alt_body = $text;
		add_action( 'phpmailer_init', array( __CLASS__, 'add_plain_text' ), 99 );
		try {
			wp_mail( $to, $subject, $html, array( 'Content-Type: text/html; charset=UTF-8' ) );
		} catch ( \Throwable $error ) {
			Util::log_error( 'Sending an alert email failed', $error );
		}
		remove_action( 'phpmailer_init', array( __CLASS__, 'add_plain_text' ), 99 );
		self::$alt_body = '';
	}

	/**
	 * Posts one message to the merchant's own Slack channel. Does nothing unless they pasted an
	 * "Incoming Webhook" address in Settings. The message goes from this site straight to Slack and
	 * holds only what the alert email holds: the store's name, the attack's times and its totals.
	 *
	 * @param string               $heading First line, shown in bold.
	 * @param string[]             $lines   Paragraphs.
	 * @param array<string,string> $facts   Label => value rows.
	 * @param string               $button  Link text, or ''.
	 * @param string               $url     Link address, or ''.
	 * @return bool Whether Slack accepted the message.
	 */
	public static function slack( $heading, array $lines, array $facts = array(), $button = '', $url = '' ) {
		$webhook = (string) Settings::value( 'slackWebhook' );
		if ( '' === $webhook || ! preg_match( Settings::SLACK_PATTERN, $webhook ) ) {
			return false;
		}
		// Slack reads &, < and > as markup, so they are sent as entities.
		$plain = static function ( $text ) {
			return str_replace( array( '&', '<', '>' ), array( '&amp;', '&lt;', '&gt;' ), (string) $text );
		};
		$site  = wp_specialchars_decode( get_bloginfo( 'name' ), ENT_QUOTES );
		$text  = '*' . $plain( $heading ) . '*' . ( '' !== $site ? ' · ' . $plain( $site ) : '' ) . "\n";
		foreach ( $lines as $line ) {
			$text .= $plain( $line ) . "\n";
		}
		foreach ( $facts as $label => $value ) {
			$text .= '• ' . $plain( $label ) . ': *' . $plain( $value ) . "*\n";
		}
		if ( '' !== (string) $button && '' !== (string) $url ) {
			$text .= '<' . $plain( esc_url_raw( $url ) ) . '|' . $plain( $button ) . '>';
		}
		try {
			$response = wp_safe_remote_post(
				$webhook,
				array(
					'timeout'     => 5,
					'redirection' => 0,
					'headers'     => array( 'Content-Type' => 'application/json; charset=utf-8' ),
					'body'        => wp_json_encode( array( 'text' => trim( $text ) ) ),
				)
			);
			if ( is_wp_error( $response ) ) {
				Util::log( 'A Slack alert could not be sent: ' . $response->get_error_message(), 'warning' );
				return false;
			}
			$code = (int) wp_remote_retrieve_response_code( $response );
			if ( $code < 200 || $code >= 300 ) {
				Util::log( 'Slack did not accept an alert (HTTP ' . $code . '). Check the webhook address under Brickmoat > Settings > Alerts.', 'warning' );
				return false;
			}
			return true;
		} catch ( \Throwable $error ) {
			Util::log_error( 'Sending a Slack alert failed', $error );
			return false;
		}
	}

	/**
	 * The one message sent when a Slack address is first saved, so the merchant sees it arrive.
	 *
	 * @return bool Whether Slack accepted it.
	 */
	public static function slack_connected_message() {
		return self::slack(
			__( 'Brickmoat is connected', 'brickmoat' ),
			array( __( 'Alerts about card-testing attacks on this store will be posted in this channel.', 'brickmoat' ) ),
			array(),
			__( 'Open Brickmoat', 'brickmoat' ),
			admin_url( 'admin.php?page=brickmoat' )
		);
	}

	/**
	 * Adds the plain-text version, for mail programs that do not show HTML.
	 *
	 * @param \PHPMailer\PHPMailer\PHPMailer $phpmailer Mailer.
	 */
	public static function add_plain_text( $phpmailer ) {
		if ( '' !== self::$alt_body ) {
			// phpcs:ignore WordPress.NamingConventions.ValidVariableName.UsedPropertyNotSnakeCase -- PHPMailer's property name.
			$phpmailer->AltBody = self::$alt_body;
		}
	}
}
