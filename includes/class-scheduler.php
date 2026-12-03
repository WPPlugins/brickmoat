<?php
/**
 * Recurring work, run by Action Scheduler (bundled with WooCommerce), group "brickmoat".
 *
 * @package Brickmoat
 */

namespace Brickmoat;

defined( 'ABSPATH' ) || exit;

/**
 * Scheduled jobs.
 */
final class Scheduler {

	const GROUP = 'brickmoat';

	/** Every minute, only while an attack is open. */
	const MINUTE = 'brickmoat_minute';
	/** Every 5 minutes: Pro sync, reports, unresolved attempts. */
	const SYNC = 'brickmoat_sync';
	/** Every 15 minutes: baseline and attack check. */
	const BASELINE = 'brickmoat_baseline';
	/** Hourly: prune counters, blocks and the shared list. */
	const HOURLY = 'brickmoat_hourly';
	/** Daily: retention and the digest email. */
	const DAILY = 'brickmoat_daily';
	/** On demand: settle attempts that never reported back. */
	const SWEEP = 'brickmoat_sweep';
	/** On demand: tell the service about attacks. */
	const REPORT_ATTACKS = 'brickmoat_report_attacks';

	/**
	 * Hooks the jobs in.
	 */
	public static function register() {
		add_action( 'init', array( __CLASS__, 'ensure' ), 20 );
		add_action( self::MINUTE, array( __CLASS__, 'run_minute' ) );
		add_action( self::SYNC, array( __CLASS__, 'run_sync' ) );
		add_action( self::BASELINE, array( __CLASS__, 'run_baseline' ) );
		add_action( self::HOURLY, array( __CLASS__, 'run_hourly' ) );
		add_action( self::DAILY, array( __CLASS__, 'run_daily' ) );
		add_action( self::SWEEP, array( __CLASS__, 'run_sweep' ) );
		add_action( self::REPORT_ATTACKS, array( '\Brickmoat\Reporter', 'send_attacks' ) );
		add_action( Cleanup::BATCH_HOOK, array( '\Brickmoat\Cleanup', 'process_batch' ), 10, 1 );
	}

	/**
	 * Makes sure the recurring jobs exist. Checked at most once an hour.
	 *
	 * @param bool $force Check now, whatever the last check said.
	 */
	public static function ensure( $force = false ) {
		if ( ! function_exists( 'as_has_scheduled_action' ) || ! function_exists( 'as_schedule_recurring_action' ) ) {
			return;
		}
		// An autoloaded option, so this check costs no database query on ordinary page loads.
		if ( true !== $force && time() - (int) get_option( 'brickmoat_jobs_checked', 0 ) < HOUR_IN_SECONDS ) {
			return;
		}
		update_option( 'brickmoat_jobs_checked', time(), true );
		$jobs = array(
			self::SYNC     => 5 * MINUTE_IN_SECONDS,
			self::BASELINE => 15 * MINUTE_IN_SECONDS,
			self::HOURLY   => HOUR_IN_SECONDS,
			self::DAILY    => DAY_IN_SECONDS,
		);
		foreach ( $jobs as $hook => $interval ) {
			if ( ! as_has_scheduled_action( $hook, null, self::GROUP ) ) {
				$first = time() + min( $interval, 5 * MINUTE_IN_SECONDS );
				if ( self::DAILY === $hook ) {
					// The digest is a morning email: 07:00 in the site's time zone.
					$morning = new \DateTimeImmutable( 'today 07:00', wp_timezone() );
					$first   = $morning->getTimestamp() > time() ? $morning->getTimestamp() : $morning->modify( '+1 day' )->getTimestamp();
				}
				as_schedule_recurring_action( $first, $interval, $hook, array(), self::GROUP, true );
			}
		}
	}

	/**
	 * Starts the one-minute job (when an attack opens).
	 */
	public static function start_minute() {
		if ( function_exists( 'as_has_scheduled_action' ) && ! as_has_scheduled_action( self::MINUTE, null, self::GROUP ) ) {
			as_schedule_recurring_action( time() + MINUTE_IN_SECONDS, MINUTE_IN_SECONDS, self::MINUTE, array(), self::GROUP, true );
		}
	}

	/**
	 * Stops the one-minute job (when the attack closes).
	 */
	public static function stop_minute() {
		if ( function_exists( 'as_unschedule_all_actions' ) ) {
			as_unschedule_all_actions( self::MINUTE, array(), self::GROUP );
		}
	}

	/**
	 * Queues a look at attempts that never reported back, 10 minutes from now.
	 *
	 * @param bool $again Called by the sweep itself, which is still marked as pending.
	 */
	public static function ensure_sweep( $again = false ) {
		if ( ! function_exists( 'as_schedule_single_action' ) ) {
			return;
		}
		if ( ! $again && get_transient( 'brickmoat_sweep_queued' ) ) {
			return;
		}
		set_transient( 'brickmoat_sweep_queued', 1, Outcomes::UNRESOLVED_AFTER );
		as_schedule_single_action( time() + Outcomes::UNRESOLVED_AFTER + 5, self::SWEEP, array(), self::GROUP, true );
	}

	/**
	 * Asks for attacks to be reported to the service right away (Pro).
	 */
	public static function report_attacks_soon() {
		if ( function_exists( 'as_enqueue_async_action' ) ) {
			as_enqueue_async_action( self::REPORT_ATTACKS, array(), self::GROUP, true );
		}
	}

	/**
	 * Runs a job, logging instead of failing.
	 *
	 * @param string   $name Job name for the log.
	 * @param callable $job  The work.
	 */
	private static function guarded( $name, $job ) {
		try {
			call_user_func( $job );
		} catch ( \Throwable $error ) {
			Util::log_error( 'Job "' . $name . '" failed', $error );
		}
	}

	/**
	 * Every minute during an attack.
	 */
	public static function run_minute() {
		self::guarded( 'attack check', array( '\Brickmoat\Lockdown', 'evaluate' ) );
		self::guarded( 'sweep', array( '\Brickmoat\Outcomes', 'sweep' ) );
		self::guarded( 'reports', array( '\Brickmoat\Reporter', 'flush' ) );
		// Nothing open any more: this job is not needed.
		if ( 0 === Lockdown::attack_id() && ! Lockdown::is_on() ) {
			self::stop_minute();
		}
	}

	/**
	 * Every 5 minutes.
	 */
	public static function run_sync() {
		self::guarded( 'sweep', array( '\Brickmoat\Outcomes', 'sweep' ) );
		self::guarded( 'attack check', array( '\Brickmoat\Lockdown', 'evaluate' ) );
		self::guarded( 'pro sync', array( '\Brickmoat\Pro_Sync', 'run' ) );
		self::guarded( 'reports', array( '\Brickmoat\Reporter', 'flush' ) );
		self::guarded( 'attack reports', array( '\Brickmoat\Reporter', 'send_attacks' ) );
	}

	/**
	 * Every 15 minutes.
	 */
	public static function run_baseline() {
		self::guarded( 'baseline', array( '\Brickmoat\Lockdown', 'record_baseline' ) );
		self::guarded( 'attack check', array( '\Brickmoat\Lockdown', 'evaluate' ) );
	}

	/**
	 * Every hour.
	 */
	public static function run_hourly() {
		self::guarded( 'prune counters', array( '\Brickmoat\Counters', 'prune' ) );
		self::guarded( 'prune blocks', array( '\Brickmoat\Blocks', 'prune' ) );
		self::guarded( 'prune shared list', array( '\Brickmoat\Network', 'prune' ) );
	}

	/**
	 * Every day.
	 */
	public static function run_daily() {
		self::guarded(
			'retention',
			static function () {
				Events::prune( time() - Settings::history_days() * DAY_IN_SECONDS );
				Attacks::prune();
				Reporter::forget_stale();
			}
		);
		self::guarded( 'daily digest', array( '\Brickmoat\Alerts', 'daily_digest' ) );
	}

	/**
	 * On demand, 10 minutes after an attempt was allowed.
	 */
	public static function run_sweep() {
		delete_transient( 'brickmoat_sweep_queued' );
		self::guarded( 'sweep', array( '\Brickmoat\Outcomes', 'sweep' ) );
	}

	/**
	 * Removes every job (deactivation and uninstall).
	 */
	public static function clear() {
		if ( ! function_exists( 'as_unschedule_all_actions' ) ) {
			return;
		}
		foreach ( array( self::MINUTE, self::SYNC, self::BASELINE, self::HOURLY, self::DAILY, self::SWEEP, self::REPORT_ATTACKS, Cleanup::BATCH_HOOK ) as $hook ) {
			as_unschedule_all_actions( $hook, null, self::GROUP );
		}
		delete_option( 'brickmoat_jobs_checked' );
		delete_transient( 'brickmoat_sweep_queued' );
	}
}
