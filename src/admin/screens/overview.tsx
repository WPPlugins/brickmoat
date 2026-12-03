import type { DateRange, Overview, PluginState } from '@brickmoat/shared';
import { Banner, Button, ConfirmDialog, ErrorState, InfoCard, NetworkCard, OverviewView, Select, Skeleton, TextLink, formatDay, formatNumber, type NetworkCardCopy, type OverviewCopy } from '@brickmoat/ui';
import { __, _n, sprintf } from '@wordpress/i18n';
import { useState } from 'react';
import { api, useLoad, type ApiFailure } from '../api';
import { Shell, useApp } from '../app';

const RANGES: DateRange[] = [ '24h', '7d', '30d' ];

function rangeLabel( range: DateRange ): string {
	if ( range === '24h' ) {
		return __( 'Last 24 hours', 'brickmoat' );
	}
	return range === '7d' ? __( 'Last 7 days', 'brickmoat' ) : __( 'Last 30 days', 'brickmoat' );
}

/** The Overview's text, translated. Sentences with numbers are built here. */
export function overviewText(): Partial< OverviewCopy > {
	return {
		kpiAttempts: __( 'Checkout attempts', 'brickmoat' ),
		kpiBlocked: __( 'Bots blocked', 'brickmoat' ),
		kpiChallenged: __( 'Asked to prove they’re human', 'brickmoat' ),
		kpiFees: __( 'Card fees avoided', 'brickmoat' ),
		vsPrevious: ( change, range ) => {
			if ( range === '24h' ) {
				/* translators: %s: a change such as "+38%". */
				return sprintf( __( '%s vs. yesterday', 'brickmoat' ), change );
			}
			return range === '7d'
				? /* translators: %s: a change such as "+38%". */
				  sprintf( __( '%s vs. the week before', 'brickmoat' ), change )
				: /* translators: %s: a change such as "+38%". */
				  sprintf( __( '%s vs. the month before', 'brickmoat' ), change );
		},
		noComparison: __( 'Nothing earlier to compare with yet', 'brickmoat' ),
		blockedNote: __( 'Before any card was charged', 'brickmoat' ),
		/* translators: %s: number of shoppers. */
		challengedNote: ( passed ) => sprintf( __( '%s passed and paid', 'brickmoat' ), passed ),
		/* translators: %s: an amount of money, such as "$0.30". */
		feesNote: ( fee ) => sprintf( __( 'Estimated at %s each', 'brickmoat' ), fee ),
		chartTitle: __( 'Checkout attempts', 'brickmoat' ),
		chartSubtitle: ( range ) => {
			if ( range === '24h' ) {
				return __( 'Hourly, last 24 hours', 'brickmoat' );
			}
			return range === '7d' ? __( 'Daily, last 7 days', 'brickmoat' ) : __( 'Daily, last 30 days', 'brickmoat' );
		},
		legendAllowed: __( 'Allowed', 'brickmoat' ),
		legendChecked: __( 'Checked', 'brickmoat' ),
		legendBlocked: __( 'Blocked', 'brickmoat' ),
		attackLabel: __( 'Attack', 'brickmoat' ),
		chartSummary: ( data: Overview ) =>
			sprintf(
				/* translators: 1: period such as "Last 24 hours", 2: total attempts, 3: blocked attempts, 4: checked attempts. */
				__( 'Checkout attempts, %1$s: %2$s in total, %3$s blocked and %4$s checked.', 'brickmoat' ),
				rangeLabel( data.range ),
				formatNumber( data.kpis.attempts ),
				formatNumber( data.kpis.blocked ),
				formatNumber( data.kpis.challenged )
			),
		attackSentence: ( attack, when ) => {
			const stopped = formatNumber( attack.blocked );
			if ( ! attack.endedAt ) {
				/* translators: 1: time, 2: date, 3: number of payments. */
				return sprintf( __( 'Bots have been attacking your store since %1$s on %2$s. %3$s fake payments have been stopped so far.', 'brickmoat' ), when.start, when.day, stopped );
			}
			if ( when.detected ) {
				return sprintf(
					/* translators: 1: date, 2: start time, 3: end time, 4: a duration such as "46 s", 5: number of payments. */
					__( 'Bots attacked your store on %1$s between %2$s and %3$s. We spotted it in %4$s and stopped %5$s fake payments before any card was charged.', 'brickmoat' ),
					when.day,
					when.start,
					when.end ?? '',
					when.detected,
					stopped
				);
			}
			/* translators: 1: date, 2: start time, 3: end time, 4: number of payments. */
			return sprintf( __( 'Bots attacked your store on %1$s between %2$s and %3$s. We stopped %4$s fake payments before any card was charged.', 'brickmoat' ), when.day, when.start, when.end ?? '', stopped );
		},
		quietSentence: __( 'No attacks in this period.', 'brickmoat' ),
		emptyChartTitle: __( 'Nothing to show yet', 'brickmoat' ),
		emptyChartBody: __( 'Your first results appear here after your next few checkouts. Most stores see data within a day.', 'brickmoat' ),
		recentTitle: __( 'Recent decisions', 'brickmoat' ),
		viewAll: __( 'View all', 'brickmoat' ),
		recentEmpty: __( 'Decisions appear here as shoppers check out.', 'brickmoat' ),
		recentColumns: { time: __( 'Time', 'brickmoat' ), decision: __( 'Decision', 'brickmoat' ), reason: __( 'Main reason', 'brickmoat' ) },
		decision: { allow: __( 'Allowed', 'brickmoat' ), challenge: __( 'Checked', 'brickmoat' ), block: __( 'Blocked', 'brickmoat' ) },
		reasonsTitle: __( 'Why we stopped them', 'brickmoat' ),
		reasonsNote: __( 'Most bots show more than one of these signs.', 'brickmoat' ),
		reasonsEmpty: __( 'Nothing has needed stopping in this period.', 'brickmoat' ),
	};
}

export function networkText(): Partial< NetworkCardCopy > {
	return {
		title: __( 'Protection from other stores', 'brickmoat' ),
		on: __( 'On', 'brickmoat' ),
		pro: __( 'Pro', 'brickmoat' ),
		off: __( 'Off', 'brickmoat' ),
		offExpired: __( 'Off · Pro expired', 'brickmoat' ),
		problem: __( 'Not updating', 'brickmoat' ),
		/* translators: %s: how long ago, such as "2 minutes ago". */
		onBody: ( updated ) => sprintf( __( 'Bots caught on other Brickmoat stores are blocked here automatically. Updated %s.', 'brickmoat' ), updated ),
		onBodyNeverSynced: __( 'Bots caught on other Brickmoat stores are blocked here automatically. The first update arrives within 5 minutes.', 'brickmoat' ),
		blockedToday: __( 'Blocked this way today', 'brickmoat' ),
		freeBody: __( 'With the Pro service, a bot caught on any Brickmoat store is blocked here before it tries a single card.', 'brickmoat' ),
		upgrade: __( 'Upgrade', 'brickmoat' ),
		trialNote: __( '14 days free', 'brickmoat' ),
		expiredBody: ( date ) =>
			date
				? /* translators: %s: a date such as "Nov 12". */
				  sprintf( __( 'Your Pro plan ended on %s, so bots caught on other stores are no longer blocked here. Your free protection is still on.', 'brickmoat' ), date )
				: __( 'Your Pro plan has ended, so bots caught on other stores are no longer blocked here. Your free protection is still on.', 'brickmoat' ),
		renew: __( 'Renew Pro', 'brickmoat' ),
		enterKey: __( 'Enter a new licence key', 'brickmoat' ),
		errorBody: __( 'Your Pro plan is active, but the list of bots from other stores has not updated recently. Brickmoat keeps trying; your own store’s protection is not affected.', 'brickmoat' ),
	};
}

/** "Start lockdown" / "End lockdown", with a confirmation that says what will happen. */
export function LockdownButton() {
	const { state, setState } = useApp();
	const [ open, setOpen ] = useState( false );
	const [ busy, setBusy ] = useState( false );
	const [ error, setError ] = useState( '' );
	const on = state.lockdown.on;

	const confirm = async () => {
		setBusy( true );
		setError( '' );
		try {
			setState( await api.post< PluginState >( '/lockdown', { on: ! on } ) );
			setOpen( false );
		} catch ( failure ) {
			setError( ( failure as ApiFailure ).message );
		} finally {
			setBusy( false );
		}
	};

	return (
		<>
			<Button onClick={ () => setOpen( true ) }>{ on ? __( 'End lockdown', 'brickmoat' ) : __( 'Start lockdown', 'brickmoat' ) }</Button>
			<ConfirmDialog
				open={ open }
				onOpenChange={ setOpen }
				busy={ busy }
				onConfirm={ confirm }
				cancelLabel={ __( 'Cancel', 'brickmoat' ) }
				title={ on ? __( 'End lockdown?', 'brickmoat' ) : __( 'Start lockdown now?', 'brickmoat' ) }
				confirmLabel={ on ? __( 'End lockdown', 'brickmoat' ) : __( 'Start lockdown', 'brickmoat' ) }
				description={
					on
						? __( 'Checkout goes back to normal checks. If cards are still failing in large numbers, Brickmoat will turn lockdown on again by itself.', 'brickmoat' )
						: __( 'Use this if you are being attacked right now. For the next 24 hours guest shoppers answer a quick “I’m human” question, anything suspicious is stopped, and failed-order emails are paused. Real customers can still buy.', 'brickmoat' )
				}
			>
				{ error ? (
					<p role="alert" className="text-13 text-blocked">
						{ error }
					</p>
				) : null }
			</ConfirmDialog>
		</>
	);
}

/**
 * Other stores are under an attack that could reach this one. The notice only informs: starting
 * lockdown is the administrator's decision, made with the button above. It goes away when
 * dismissed, when lockdown starts, or after a day.
 */
function NetworkWarningNotice() {
	const { state, setState } = useApp();
	const [ busy, setBusy ] = useState( false );
	const warning = state.network.warning;
	if ( ! warning || state.lockdown.on ) {
		return null;
	}
	const dismiss = async () => {
		setBusy( true );
		try {
			setState( await api.post< PluginState >( '/network/warning/dismiss' ) );
		} catch {
			// The notice stays; pressing Dismiss again retries.
		} finally {
			setBusy( false );
		}
	};
	return (
		<Banner
			action={
				<Button variant="ghost" size="sm" busy={ busy } onClick={ dismiss }>
					{ __( 'Dismiss', 'brickmoat' ) }
				</Button>
			}
		>
			<strong>{ __( 'Other stores are being attacked.', 'brickmoat' ) }</strong>{ ' ' }
			{ warning.gateway
				? sprintf(
						/* translators: %s: name of a payment method, e.g. "Credit / Debit Card". */
						__( 'Bots are testing stolen cards on stores that take payments with %s, as yours does. Nothing on your store has been changed. If you would rather not wait for the attack to arrive, press “Start lockdown”.', 'brickmoat' ),
						warning.gateway
				  )
				: __( 'Bots are testing stolen cards on stores with a checkout like yours. Nothing on your store has been changed. If you would rather not wait for the attack to arrive, press “Start lockdown”.', 'brickmoat' ) }
		</Banner>
	);
}

export function OverviewScreen() {
	const { state, link } = useApp();
	const [ range, setRange ] = useState< DateRange >( '24h' );
	const overview = useLoad< Overview >( '/overview', { range }, 60_000 );

	return (
		<Shell
			actions={
				<>
					<label htmlFor="bm-range" className="sr-only">
						{ __( 'Date range', 'brickmoat' ) }
					</label>
					<Select id="bm-range" value={ range } onChange={ ( event ) => setRange( event.target.value as DateRange ) }>
						{ RANGES.map( ( value ) => (
							<option key={ value } value={ value }>
								{ rangeLabel( value ) }
							</option>
						) ) }
					</Select>
					<LockdownButton />
				</>
			}
		>
			<NetworkWarningNotice />
			{ overview.error && ! overview.data ? (
				<ErrorState title={ __( 'The numbers could not load', 'brickmoat' ) } action={ <Button onClick={ overview.reload }>{ __( 'Try again', 'brickmoat' ) }</Button> }>
					{ overview.error.message }
				</ErrorState>
			) : null }
			{ overview.loading ? (
				<>
					<div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr))]">
						{ [ 0, 1, 2, 3 ].map( ( index ) => (
							<Skeleton key={ index } className="h-[118px]" />
						) ) }
					</div>
					<Skeleton className="h-[340px]" />
				</>
			) : null }
			{ overview.data ? (
				<OverviewView
					data={ overview.data }
					currency={ state.currency.code }
					timeZone={ state.timezone }
					eventsHref={ link( 'events' ).href }
					onEventsClick={ link( 'events' ).onClick }
					copy={ overviewText() }
					footerCards={
						<>
							<NetworkCard
								state={ state.network.state }
								updatedAt={ state.network.updatedAt }
								blockedToday={ state.network.blockedToday }
								expiredAt={ state.licence.expiredAt }
								upgradeHref={ link( 'plans' ).href }
								onUpgradeClick={ link( 'plans' ).onClick }
								settingsHref={ link( 'settings', { section: 'licence' } ).href }
								onSettingsClick={ link( 'settings', { section: 'licence' } ).onClick }
								timeZone={ state.timezone }
								copy={ networkText() }
							/>
							<InfoCard title={ __( 'Every way to pay is protected', 'brickmoat' ) }>{ state.protectedRoutes.join( ', ' ) }.</InfoCard>
							{ state.cleanupPending > 0 ? (
								<InfoCard
									title={ sprintf(
										/* translators: %s: number of orders. */
										_n( '%s junk order to review', '%s junk orders to review', state.cleanupPending, 'brickmoat' ),
										formatNumber( state.cleanupPending )
									) }
								>
									{ overview.data.lastAttack
										? sprintf(
												/* translators: %s: a date such as "Jan 21". */
												__( 'Left behind by the attack on %s.', 'brickmoat' ),
												formatDay( overview.data.lastAttack.startedAt, state.timezone )
										  )
										: __( 'Failed and unpaid orders left behind by bots.', 'brickmoat' ) }{ ' ' }
									<TextLink { ...link( 'cleanup' ) }>{ __( 'Review and clean up', 'brickmoat' ) }</TextLink>
								</InfoCard>
							) : (
								<InfoCard title={ __( 'No junk orders to clean up', 'brickmoat' ) }>{ __( 'After an attack, the fake orders it leaves behind are listed here so you can clear them in one click.', 'brickmoat' ) }</InfoCard>
							) }
						</>
					}
				/>
			) : null }
		</Shell>
	);
}
