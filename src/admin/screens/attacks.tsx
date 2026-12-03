import type { AttackDetail, AttackList, AttackSummary } from '@brickmoat/shared';
import {
	Badge,
	Button,
	Card,
	CardHeader,
	DeclinesChart,
	EmptyState,
	ErrorState,
	KpiGrid,
	KpiTile,
	LegendItem,
	ShareBar,
	Skeleton,
	StepMark,
	TableWrap,
	Td,
	TextLink,
	Th,
	Tr,
	cn,
	formatClock,
	formatDateTime,
	formatDuration,
	formatNumber,
	formatTime,
} from '@brickmoat/ui';
import apiFetch from '@wordpress/api-fetch';
import { __, sprintf } from '@wordpress/i18n';
import { useEffect, useState } from 'react';
import { useLoad } from '../api';
import { Shell, useApp } from '../app';
import { mockEnabled } from '../mock';
import { LockdownButton } from './overview';

/** Seconds since a moment, ticking once a second while `running`. */
function useElapsed( since: string, until: string | null ): number {
	const [ now, setNow ] = useState( Date.now() );
	useEffect( () => {
		if ( until ) {
			return;
		}
		const timer = window.setInterval( () => setNow( Date.now() ), 1000 );
		return () => window.clearInterval( timer );
	}, [ until ] );
	const end = until ? new Date( until ).getTime() : now;
	return Math.max( 0, Math.round( ( end - new Date( since ).getTime() ) / 1000 ) );
}

function triggerText( trigger: AttackSummary[ 'trigger' ] ): string {
	switch ( trigger ) {
		case 'manual':
			return __( 'You started lockdown yourself.', 'brickmoat' );
		default:
			return '';
	}
}

/** Saves the attack report, which is written on this site, as a file. */
async function downloadReport( id: number, startedAt: string ) {
	const response = ( await apiFetch( { path: `/brickmoat/v1/attacks/${ id }/report`, parse: false } ) ) as Response;
	const url = URL.createObjectURL( await response.blob() );
	const anchor = document.createElement( 'a' );
	anchor.href = url;
	anchor.download = `brickmoat-attack-report-${ startedAt.slice( 0, 10 ) }.html`;
	document.body.appendChild( anchor );
	anchor.click();
	anchor.remove();
	window.setTimeout( () => URL.revokeObjectURL( url ), 5000 );
}

function ReportButton( { detail }: { detail: AttackDetail | null } ) {
	const [ busy, setBusy ] = useState( false );
	const [ failed, setFailed ] = useState( false );
	const download = async () => {
		if ( ! detail ) {
			return;
		}
		setBusy( true );
		setFailed( false );
		try {
			await downloadReport( detail.id, detail.startedAt );
		} catch {
			setFailed( true );
		} finally {
			setBusy( false );
		}
	};
	return (
		<span className="flex flex-wrap items-center gap-3">
			<Button variant="primary" onClick={ download } busy={ busy } disabled={ mockEnabled() || ! detail } title={ __( 'A file you can open, print or attach to a message to your payment provider.', 'brickmoat' ) }>
				{ __( 'Download report for Stripe or PayPal', 'brickmoat' ) }
			</Button>
			{ detail?.reportUrl ? (
				<TextLink href={ detail.reportUrl } target="_blank" rel="noreferrer">
					{ __( 'Open the copy hosted by Brickmoat', 'brickmoat' ) }
				</TextLink>
			) : null }
			{ failed ? (
				<span role="alert" className="text-13 text-blocked">
					{ __( 'The report could not be made. Try again.', 'brickmoat' ) }
				</span>
			) : null }
		</span>
	);
}

function AttackView( { detail }: { detail: AttackDetail } ) {
	const { state, link } = useApp();
	const ended = detail.endedAt !== null;
	const elapsed = useElapsed( detail.startedAt, detail.endedAt );
	const zone = state.timezone;
	const junkLeft = Math.max( 0, detail.junkOrders - detail.junkCleaned );

	let title: string = __( 'Card-testing attack in progress', 'brickmoat' );
	let body: string = __( 'Bots are trying stolen card numbers on your checkout to find ones that work. Lockdown is on, so they are stopped before any card is charged. You don’t need to do anything.', 'brickmoat' );
	if ( ended ) {
		title = __( 'The attack is over', 'brickmoat' );
		body = __( 'Brickmoat is back in normal mode.', 'brickmoat' );
		if ( junkLeft > 0 ) {
			/* translators: %s: number of orders. */
			body += ' ' + sprintf( __( '%s junk orders are ready to clean up.', 'brickmoat' ), formatNumber( junkLeft ) );
		}
		body += ' ' + __( 'A report for your payment provider is ready to download.', 'brickmoat' );
	} else if ( detail.trigger === 'manual' ) {
		title = __( 'Lockdown is on', 'brickmoat' );
		body = __( 'You started lockdown. Guest shoppers answer a quick “I’m human” question and anything suspicious is stopped. It ends by itself after 24 hours, or when you end it.', 'brickmoat' );
	}
	const extra = triggerText( detail.trigger );

	const summary = sprintf(
		/* translators: 1: number of declines at the peak, 2: time the attack started. */
		__( 'Card declines per minute around the attack. They peaked at %1$s a minute after %2$s and fell once lockdown was on.', 'brickmoat' ),
		formatNumber( Math.max( 0, ...detail.minutes.map( ( point ) => point.declines ) ) ),
		formatTime( detail.startedAt, zone )
	);

	return (
		<>
			<Card as="section" className={ cn( 'flex flex-wrap items-center justify-between gap-5 border-l-4', ended ? 'border-l-ok-strong' : 'border-l-attack-strong' ) }>
				<div className="flex min-w-0 flex-[1_1_460px] flex-col gap-1.5">
					<h2 className="text-20 font-semibold">{ title }</h2>
					<p className="max-w-[640px] leading-[1.55] text-muted">
						{ body }
						{ extra && ! ended ? ` ${ extra }` : '' }
					</p>
					{ ended && junkLeft > 0 ? (
						<p>
							<TextLink { ...link( 'cleanup' ) }>{ __( 'Review and clean up', 'brickmoat' ) }</TextLink>
						</p>
					) : null }
				</div>
				<dl className="flex flex-wrap gap-x-8 gap-y-3">
					<div>
						<dt className="text-13 text-muted">{ __( 'Started', 'brickmoat' ) }</dt>
						<dd className="mt-0.5 text-18 font-semibold tabular-nums" title={ formatDateTime( detail.startedAt, zone ) }>
							{ formatTime( detail.startedAt, zone ) }
						</dd>
					</div>
					{ detail.detectedInSeconds !== null ? (
						<div>
							<dt className="text-13 text-muted">{ __( 'Detected in', 'brickmoat' ) }</dt>
							<dd className="mt-0.5 text-18 font-semibold tabular-nums">{ formatDuration( detail.detectedInSeconds ) }</dd>
						</div>
					) : null }
					<div>
						<dt className="text-13 text-muted">{ ended ? __( 'Lasted', 'brickmoat' ) : __( 'Running for', 'brickmoat' ) }</dt>
						<dd className="mt-0.5 text-18 font-semibold tabular-nums">{ ended ? formatDuration( elapsed ) : formatClock( elapsed ) }</dd>
					</div>
				</dl>
			</Card>

			<KpiGrid>
				<KpiTile
					size="md"
					label={ __( 'Attempts', 'brickmoat' ) }
					value={ formatNumber( detail.attempts ) }
					/* translators: %s: a time such as "02:10". */
					note={ sprintf( __( 'Since %s', 'brickmoat' ), formatTime( detail.startedAt, zone ) ) }
				/>
				<KpiTile size="md" label={ __( 'Cards declined', 'brickmoat' ) } value={ formatNumber( detail.declined ) } note={ __( 'Got through to your payment provider before lockdown', 'brickmoat' ) } />
				<KpiTile size="md" label={ __( 'Stopped by Brickmoat', 'brickmoat' ) } value={ formatNumber( detail.blocked ) } note={ __( 'No card was charged', 'brickmoat' ) } />
				<KpiTile
					size="md"
					label={ __( 'Different addresses used', 'brickmoat' ) }
					value={ formatNumber( detail.uniqueIps ) }
					note={
						detail.uniqueDevices > 0
							? /* translators: %s: number of computers. */
							  sprintf( __( 'But only %s computers', 'brickmoat' ), formatNumber( detail.uniqueDevices ) )
							: undefined
					}
				/>
			</KpiGrid>

			<section className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,480px),1fr))]">
				<Card className="flex flex-col gap-3">
					<CardHeader
						title={ __( 'Card declines per minute', 'brickmoat' ) }
						description={
							detail.minutes.length
								? `${ formatTime( detail.minutes[ 0 ]!.t, zone ) } – ${ formatTime( detail.minutes[ detail.minutes.length - 1 ]!.t, zone ) }`
								: undefined
						}
						actions={
							<>
								<LegendItem colour="var(--bm-attack-strong)">{ __( 'Declines', 'brickmoat' ) }</LegendItem>
								<LegendItem colour="var(--bm-chart-baseline)" dashed>
									{ __( 'Your normal', 'brickmoat' ) }
								</LegendItem>
							</>
						}
					/>
					{ detail.minutes.length ? (
						<DeclinesChart
							data={ detail.minutes }
							baseline={ detail.baselinePerMinute }
							lockdownAt={ detail.lockdownAt }
							timeZone={ zone }
							summary={ summary }
							labels={ { declines: __( 'Declines', 'brickmoat' ), normal: __( 'Your normal', 'brickmoat' ), lockdownOn: __( 'Lockdown on', 'brickmoat' ), attempts: __( 'Attempts', 'brickmoat' ) } }
						/>
					) : (
						<EmptyState title={ __( 'No declines recorded for this attack', 'brickmoat' ) } />
					) }
				</Card>

				<Card className="flex flex-col gap-1">
					<h2 className="mb-2 text-16 font-semibold">{ ended ? __( 'What lockdown changed', 'brickmoat' ) : __( 'What lockdown is doing', 'brickmoat' ) }</h2>
					<ul>
						{ detail.protections.map( ( item ) => (
							<li key={ item.label } className="flex items-start gap-3 border-t border-solid border-line-soft py-2.5">
								<span className="mt-px">
									<StepMark done={ item.on } size={ 18 } muted={ ended } />
								</span>
								<span className={ cn( 'leading-[1.45]', ( ended || ! item.on ) && 'text-muted' ) }>
									{ item.label }
									{ ! item.on ? ` (${ __( 'switched off in Settings', 'brickmoat' ) })` : '' }
								</span>
							</li>
						) ) }
					</ul>
				</Card>
			</section>

			<Card as="section" padding="none" className="flex flex-col pb-1">
				<div className="flex flex-wrap items-baseline justify-between gap-2 px-[22px] pb-2.5 pt-[18px]">
					<h2 className="text-16 font-semibold">{ __( 'Where the attempts came from', 'brickmoat' ) }</h2>
					<span className="text-13 text-muted">
						{ detail.sharedWithNetwork ? __( 'We’ve warned other Brickmoat stores about them', 'brickmoat' ) : __( 'Kept on your store only', 'brickmoat' ) }
					</span>
				</div>
				{ detail.sources.length ? (
					<TableWrap minWidth={ 640 }>
						<thead>
							<tr>
								<Th>{ __( 'Country', 'brickmoat' ) }</Th>
								<Th>{ __( 'What they used', 'brickmoat' ) }</Th>
								<Th className="text-right">{ __( 'Attempts', 'brickmoat' ) }</Th>
								<Th className="w-[30%]">{ __( 'Share', 'brickmoat' ) }</Th>
							</tr>
						</thead>
						<tbody>
							{ detail.sources.map( ( source ) => (
								<Tr key={ `${ source.countryCode }-${ source.kind }` }>
									<Td>{ source.country || __( 'Unknown', 'brickmoat' ) }</Td>
									<Td className="text-muted">{ source.kind }</Td>
									<Td className="text-right tabular-nums">{ formatNumber( source.attempts ) }</Td>
									<Td>
										<div className="flex items-center gap-2.5">
											<ShareBar share={ source.share } tone="attack" className="flex-1" />
											<span className="w-[34px] text-right tabular-nums text-muted">{ Math.round( source.share * 100 ) }%</span>
										</div>
									</Td>
								</Tr>
							) ) }
						</tbody>
					</TableWrap>
				) : (
					<EmptyState title={ __( 'Nothing recorded yet', 'brickmoat' ) } className="py-8" />
				) }
			</Card>
		</>
	);
}

function PastAttacks( { attacks, currentId }: { attacks: AttackSummary[]; currentId: number | null } ) {
	const { state, link } = useApp();
	if ( ! attacks.length ) {
		return null;
	}
	return (
		<Card as="section" padding="none" className="flex flex-col pb-1">
			<div className="px-[22px] pb-2.5 pt-[18px]">
				<h2 className="text-16 font-semibold">{ __( 'Earlier attacks', 'brickmoat' ) }</h2>
			</div>
			<TableWrap minWidth={ 620 }>
				<thead>
					<tr>
						<Th>{ __( 'When', 'brickmoat' ) }</Th>
						<Th>{ __( 'Lasted', 'brickmoat' ) }</Th>
						<Th className="text-right">{ __( 'Attempts', 'brickmoat' ) }</Th>
						<Th className="text-right">{ __( 'Stopped', 'brickmoat' ) }</Th>
						<Th className="text-right">{ __( 'Junk orders', 'brickmoat' ) }</Th>
						<Th>
							<span className="sr-only">{ __( 'Open', 'brickmoat' ) }</span>
						</Th>
					</tr>
				</thead>
				<tbody>
					{ attacks.map( ( attack ) => {
						const seconds = attack.endedAt ? ( new Date( attack.endedAt ).getTime() - new Date( attack.startedAt ).getTime() ) / 1000 : 0;
						return (
							<Tr key={ attack.id } className={ attack.id === currentId ? 'bg-accent-tint' : undefined }>
								<Td className="whitespace-nowrap tabular-nums">{ formatDateTime( attack.startedAt, state.timezone ) }</Td>
								<Td className="tabular-nums text-muted">{ attack.endedAt ? formatDuration( seconds ) : __( 'Still running', 'brickmoat' ) }</Td>
								<Td className="text-right tabular-nums">{ formatNumber( attack.attempts ) }</Td>
								<Td className="text-right tabular-nums">{ formatNumber( attack.blocked ) }</Td>
								<Td className="text-right tabular-nums">{ formatNumber( attack.junkOrders ) }</Td>
								<Td className="text-right">
									{ attack.id === currentId ? (
										<span className="text-13 text-muted">{ __( 'Showing', 'brickmoat' ) }</span>
									) : (
										<TextLink { ...link( 'attacks', { attackId: attack.id } ) } className="text-13">
											{ __( 'View', 'brickmoat' ) }
										</TextLink>
									) }
								</Td>
							</Tr>
						);
					} ) }
				</tbody>
			</TableWrap>
		</Card>
	);
}

export function AttacksScreen() {
	const { state, route } = useApp();
	// Reload the list when lockdown starts or ends.
	const list = useLoad< AttackList >( '/attacks', { v: state.lockdown.on ? 1 : 0 } );
	const all = list.data ? [ ...( list.data.active ? [ list.data.active ] : [] ), ...list.data.past ] : [];
	const currentId = route.attackId ?? list.data?.active?.id ?? list.data?.past[ 0 ]?.id ?? null;
	const detail = useLoad< AttackDetail >( currentId ? `/attacks/${ currentId }` : null, undefined, state.lockdown.on ? 15_000 : undefined );

	return (
		<Shell
			actions={
				<>
					<LockdownButton />
					{ currentId ? <ReportButton detail={ detail.data } /> : null }
				</>
			}
		>
			{ list.error && ! list.data ? (
				<ErrorState title={ __( 'Attacks could not load', 'brickmoat' ) } action={ <Button onClick={ list.reload }>{ __( 'Try again', 'brickmoat' ) }</Button> }>
					{ list.error.message }
				</ErrorState>
			) : null }
			{ list.loading || ( currentId && detail.loading ) ? (
				<>
					<Skeleton className="h-[112px]" />
					<Skeleton className="h-[110px]" />
					<Skeleton className="h-[320px]" />
				</>
			) : null }
			{ list.data && ! currentId ? (
				<Card>
					<EmptyState title={ __( 'No attacks so far', 'brickmoat' ) }>
						{ __( 'When bots start testing stolen cards on your checkout, Brickmoat locks down by itself and the details appear here. If you are being attacked right now and see nothing, use “Start lockdown”.', 'brickmoat' ) }
					</EmptyState>
				</Card>
			) : null }
			{ detail.error && ! detail.data ? (
				<ErrorState title={ __( 'This attack could not load', 'brickmoat' ) } action={ <Button onClick={ detail.reload }>{ __( 'Try again', 'brickmoat' ) }</Button> }>
					{ detail.error.message }
				</ErrorState>
			) : null }
			{ detail.data ? <AttackView detail={ detail.data } /> : null }
			<PastAttacks attacks={ all.filter( ( attack ) => all.length > 1 || attack.id !== currentId ) } currentId={ currentId } />
		</Shell>
	);
}
