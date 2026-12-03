import type { Decision, EventDetail, EventList, SignalStrength } from '@brickmoat/shared';
import { Button, Card, DecisionBadge, EmptyState, ErrorState, Input, SegmentedFilter, Skeleton, TableWrap, Td, TextLink, Th, cn, formatDateTime, formatNumber, formatTime } from '@brickmoat/ui';
import apiFetch from '@wordpress/api-fetch';
import { __, sprintf } from '@wordpress/i18n';
import { useEffect, useState } from 'react';
import { api, useLoad, type ApiFailure } from '../api';
import { Shell, useApp } from '../app';
import { mockEnabled } from '../mock';

type Filter = 'all' | Decision;
const PER_PAGE = 25;

const decisionLabels = () => ( { allow: __( 'Allowed', 'brickmoat' ), challenge: __( 'Checked', 'brickmoat' ), block: __( 'Blocked', 'brickmoat' ) } );

function strengthLabel( strength: SignalStrength ): string {
	switch ( strength ) {
		case 'certain':
			return __( 'Certain', 'brickmoat' );
		case 'strong':
			return __( 'Strong sign', 'brickmoat' );
		case 'sign':
			return __( 'Sign', 'brickmoat' );
		case 'weak':
			return __( 'Weak sign', 'brickmoat' );
		case 'trusted':
			return __( 'Trusted', 'brickmoat' );
		default:
			return __( 'Normal', 'brickmoat' );
	}
}

const STRENGTH_CLASS: Record< SignalStrength, string > = {
	certain: 'text-blocked',
	strong: 'text-blocked',
	sign: 'text-blocked',
	weak: 'text-attack',
	normal: 'text-muted',
	trusted: 'text-ok',
};

function outcomeText( outcome: EventDetail[ 'outcome' ] ): string {
	switch ( outcome ) {
		case 'paid':
			return __( 'Paid', 'brickmoat' );
		case 'declined':
			return __( 'Card declined by the bank', 'brickmoat' );
		case 'blocked':
			return __( 'Stopped before paying', 'brickmoat' );
		case 'challenge_passed':
			return __( 'Passed the “I’m human” check', 'brickmoat' );
		case 'challenge_failed':
			return __( 'Did not pass the “I’m human” check', 'brickmoat' );
		default:
			return __( 'Not known yet', 'brickmoat' );
	}
}

/** The bar from "looks like a shopper" to "bot", with a marker at the score. */
function ScoreMeter( { score }: { score: number } ) {
	const position = Math.min( 99, Math.max( 1, score ) );
	return (
		<div>
			<div className="relative flex h-2 gap-0.5" aria-hidden>
				<span className="h-full flex-[30] rounded-l-full bg-ok-soft" />
				<span className="h-full flex-[30] bg-attack-soft" />
				<span className="h-full flex-[40] rounded-r-full bg-blocked-soft" />
				<span className="absolute top-[-3px] h-3.5 w-1 -translate-x-1/2 rounded-full bg-ink" style={ { left: `${ position }%` } } />
			</div>
			<div className="mt-1.5 flex justify-between text-12 text-muted">
				<span>{ __( 'Looks like a shopper', 'brickmoat' ) }</span>
				<span>{ __( 'Suspicious', 'brickmoat' ) }</span>
				<span>{ __( 'Bot', 'brickmoat' ) }</span>
			</div>
		</div>
	);
}

function DetailPanel( { id, onChanged }: { id: number | null; onChanged: () => void } ) {
	const { state } = useApp();
	const detail = useLoad< EventDetail >( id ? `/events/${ id }` : null );
	const [ busy, setBusy ] = useState< '' | 'real' | 'block' >( '' );
	const [ error, setError ] = useState( '' );

	useEffect( () => setError( '' ), [ id ] );

	const act = async ( kind: 'real' | 'block' ) => {
		if ( ! id ) {
			return;
		}
		setBusy( kind );
		setError( '' );
		try {
			detail.set( await api.post< EventDetail >( `/events/${ id }/${ kind === 'real' ? 'mark-real' : 'always-block' }` ) );
			onChanged();
		} catch ( failure ) {
			setError( ( failure as ApiFailure ).message );
		} finally {
			setBusy( '' );
		}
	};

	if ( ! id ) {
		return (
			<Card as="aside" aria-label={ __( 'Event details', 'brickmoat' ) } className="self-start">
				<p className="text-muted">{ __( 'Select a row to see why it was decided.', 'brickmoat' ) }</p>
			</Card>
		);
	}
	if ( detail.loading || ! detail.data ) {
		return (
			<Card as="aside" aria-label={ __( 'Event details', 'brickmoat' ) } className="flex flex-col gap-3 self-start">
				{ detail.error ? <p className="text-blocked">{ detail.error.message }</p> : <Skeleton className="h-[280px]" /> }
			</Card>
		);
	}
	const event = detail.data;
	return (
		<Card as="aside" aria-label={ __( 'Event details', 'brickmoat' ) } className="flex flex-col gap-4 self-start" aria-live="polite">
			<div className="flex items-center justify-between gap-3">
				<DecisionBadge decision={ event.decision } labels={ decisionLabels() } />
				<span className="text-13 tabular-nums text-muted">{ formatDateTime( event.time, state.timezone ) }</span>
			</div>
			<div>
				<div className="text-13 text-muted">{ __( 'How likely this was a bot', 'brickmoat' ) }</div>
				<div className="text-30 font-semibold tabular-nums tracking-[-0.02em]">
					{ event.score }
					<span className="text-16 font-medium text-muted">%</span>
				</div>
				<div className="mt-2">
					<ScoreMeter score={ event.score } />
				</div>
			</div>
			<div>
				<h3 className="mb-1 text-13 font-medium text-muted">{ __( 'What we noticed', 'brickmoat' ) }</h3>
				<ul>
					{ event.signals.map( ( signal ) => (
						<li key={ signal.code } className="flex items-start justify-between gap-3 border-t border-solid border-line-soft py-2">
							<span className="leading-[1.45]">{ signal.label }</span>
							<span className={ cn( 'shrink-0 whitespace-nowrap text-13 font-medium', STRENGTH_CLASS[ signal.strength ] ) }>{ strengthLabel( signal.strength ) }</span>
						</li>
					) ) }
					{ ! event.signals.length ? <li className="border-t border-solid border-line-soft py-2 text-muted">{ __( 'Nothing unusual.', 'brickmoat' ) }</li> : null }
				</ul>
			</div>
			<dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-13">
				<dt className="text-muted">{ __( 'From', 'brickmoat' ) }</dt>
				<dd className="text-right">
					{ event.country || __( 'Unknown', 'brickmoat' ) }
					{ event.ipMasked ? <span className="text-muted"> · { event.ipMasked }</span> : null }
				</dd>
				<dt className="text-muted">{ __( 'Tried to pay on', 'brickmoat' ) }</dt>
				<dd className="text-right">{ event.routeLabel }</dd>
				<dt className="text-muted">{ __( 'What happened', 'brickmoat' ) }</dt>
				<dd className="text-right">{ outcomeText( event.outcome ) }</dd>
				{ event.orderId && event.orderEditUrl ? (
					<>
						<dt className="text-muted">{ __( 'Order', 'brickmoat' ) }</dt>
						<dd className="text-right">
							<TextLink href={ event.orderEditUrl }>#{ event.orderId }</TextLink>
						</dd>
					</>
				) : null }
			</dl>
			{ error ? (
				<p role="alert" className="text-13 text-blocked">
					{ error }
				</p>
			) : null }
			<div className="flex flex-col gap-2">
				{ event.markedReal ? (
					<p className="text-13 text-ok">{ __( 'Marked as a real customer. They won’t be stopped again.', 'brickmoat' ) }</p>
				) : (
					<Button onClick={ () => act( 'real' ) } busy={ busy === 'real' } disabled={ busy !== '' }>
						{ __( 'Mark as real customer', 'brickmoat' ) }
					</Button>
				) }
				{ event.alwaysBlocked ? (
					<p className="text-13 text-blocked">{ __( 'This visitor is always blocked. You can undo this in Settings.', 'brickmoat' ) }</p>
				) : (
					<Button onClick={ () => act( 'block' ) } busy={ busy === 'block' } disabled={ busy !== '' }>
						{ __( 'Always block this visitor', 'brickmoat' ) }
					</Button>
				) }
			</div>
		</Card>
	);
}

async function downloadCsv( decision: Filter, search: string ) {
	const params = new URLSearchParams();
	if ( decision !== 'all' ) {
		params.set( 'decision', decision );
	}
	if ( search ) {
		params.set( 'search', search );
	}
	const query = params.toString();
	const response = ( await apiFetch( { path: `/brickmoat/v1/events/export${ query ? `?${ query }` : '' }`, parse: false } ) ) as Response;
	const url = URL.createObjectURL( await response.blob() );
	const anchor = document.createElement( 'a' );
	anchor.href = url;
	anchor.download = `brickmoat-events-${ new Date().toISOString().slice( 0, 10 ) }.csv`;
	document.body.appendChild( anchor );
	anchor.click();
	anchor.remove();
	window.setTimeout( () => URL.revokeObjectURL( url ), 5000 );
}

export function EventsScreen() {
	const { state } = useApp();
	const [ filter, setFilter ] = useState< Filter >( 'all' );
	const [ typed, setTyped ] = useState( '' );
	const [ search, setSearch ] = useState( '' );
	const [ page, setPage ] = useState( 1 );
	const [ selected, setSelected ] = useState< number | null >( null );
	const [ exporting, setExporting ] = useState( false );
	const [ exportError, setExportError ] = useState( '' );

	// Search as the merchant types, after a short pause.
	useEffect( () => {
		const timer = window.setTimeout( () => {
			setSearch( typed.trim() );
			setPage( 1 );
		}, 350 );
		return () => window.clearTimeout( timer );
	}, [ typed ] );

	const list = useLoad< EventList >( '/events', { decision: filter === 'all' ? undefined : filter, search, page, perPage: PER_PAGE }, 30_000 );
	const rows = list.data?.rows ?? [];

	useEffect( () => {
		if ( rows.length && ! rows.some( ( row ) => row.id === selected ) ) {
			setSelected( rows[ 0 ]!.id );
		}
		if ( ! rows.length && list.data ) {
			setSelected( null );
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ list.data ] );

	const counts = list.data?.counts;
	const pages = list.data ? Math.max( 1, Math.ceil( list.data.total / PER_PAGE ) ) : 1;
	const labels = decisionLabels();

	const exportCsv = async () => {
		setExporting( true );
		setExportError( '' );
		try {
			await downloadCsv( filter, search );
		} catch {
			setExportError( __( 'The export could not be made. Try again.', 'brickmoat' ) );
		} finally {
			setExporting( false );
		}
	};

	return (
		<Shell>
			<div className="flex flex-wrap items-center gap-2">
				<SegmentedFilter< Filter >
					label={ __( 'Filter by decision', 'brickmoat' ) }
					value={ filter }
					onValueChange={ ( value ) => {
						setFilter( value );
						setPage( 1 );
					} }
					options={ [
						{ value: 'all', label: __( 'All', 'brickmoat' ), count: counts?.all },
						{ value: 'block', label: labels.block, count: counts?.block },
						{ value: 'challenge', label: labels.challenge, count: counts?.challenge },
						{ value: 'allow', label: labels.allow, count: counts?.allow },
					] }
				/>
				<div className="ml-auto flex flex-wrap items-center gap-2">
					<label htmlFor="bm-search" className="sr-only">
						{ __( 'Search events', 'brickmoat' ) }
					</label>
					<Input id="bm-search" type="search" value={ typed } onChange={ ( event ) => setTyped( event.target.value ) } placeholder={ __( 'Search by email, order or country', 'brickmoat' ) } className="w-[280px]" />
					<Button onClick={ exportCsv } busy={ exporting } disabled={ mockEnabled() || ! list.data?.total }>
						{ __( 'Export CSV', 'brickmoat' ) }
					</Button>
				</div>
			</div>
			{ exportError ? (
				<p role="alert" className="text-13 text-blocked">
					{ exportError }
				</p>
			) : null }

			{ list.error && ! list.data ? (
				<ErrorState title={ __( 'The event log could not load', 'brickmoat' ) } action={ <Button onClick={ list.reload }>{ __( 'Try again', 'brickmoat' ) }</Button> }>
					{ list.error.message }
				</ErrorState>
			) : null }

			<div className="grid items-start gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr))] xl:[grid-template-columns:minmax(0,1fr)_340px]">
				<Card as="section" padding="none" className="flex min-w-0 flex-col" aria-label={ __( 'Events', 'brickmoat' ) }>
					{ list.loading ? (
						<div className="flex flex-col gap-2 p-5">
							{ Array.from( { length: 8 }, ( _, index ) => (
								<Skeleton key={ index } className="h-9" />
							) ) }
						</div>
					) : null }
					{ list.data && ! rows.length ? (
						<EmptyState title={ search || filter !== 'all' ? __( 'Nothing matches', 'brickmoat' ) : __( 'No events yet', 'brickmoat' ) }>
							{ search || filter !== 'all'
								? __( 'Try a different filter or search.', 'brickmoat' )
								: __( 'Every checkout attempt is listed here with the reason it was allowed, checked or blocked.', 'brickmoat' ) }
						</EmptyState>
					) : null }
					{ rows.length ? (
						<TableWrap minWidth={ 620 }>
							<thead>
								<tr>
									<Th>{ __( 'Time', 'brickmoat' ) }</Th>
									<Th>{ __( 'Decision', 'brickmoat' ) }</Th>
									<Th className="text-right">{ __( 'Bot chance', 'brickmoat' ) }</Th>
									<Th>{ __( 'Main reason', 'brickmoat' ) }</Th>
									<Th>{ __( 'From', 'brickmoat' ) }</Th>
								</tr>
							</thead>
							<tbody>
								{ rows.map( ( row ) => {
									const on = row.id === selected;
									return (
										<tr
											key={ row.id }
											onClick={ () => setSelected( row.id ) }
											className={ cn( 'cursor-pointer border-t border-solid border-line-soft transition-colors', on ? 'bg-accent-tint shadow-[inset_3px_0_0_var(--bm-accent)]' : 'hover:bg-surface-hover' ) }
										>
											<Td className="whitespace-nowrap tabular-nums">
												{ /* The row is selected with this button, so it works from the keyboard too. */ }
												<button type="button" aria-pressed={ on } onClick={ () => setSelected( row.id ) } className="tabular-nums text-muted underline-offset-2 hover:underline" title={ formatDateTime( row.time, state.timezone ) }>
													{ formatTime( row.time, state.timezone ) }
													<span className="sr-only">
														{ ' ' }
														{ __( 'Show details', 'brickmoat' ) }
													</span>
												</button>
											</Td>
											<Td>
												<DecisionBadge decision={ row.decision } labels={ labels } />
											</Td>
											<Td className="text-right tabular-nums">{ row.score }%</Td>
											<Td>{ row.reason }</Td>
											<Td className="text-muted">{ row.country || __( 'Unknown', 'brickmoat' ) }</Td>
										</tr>
									);
								} ) }
							</tbody>
						</TableWrap>
					) : null }
					{ list.data && list.data.total > 0 ? (
						<div className="flex flex-wrap items-center justify-between gap-3 border-t border-solid border-line-soft px-[22px] py-3 text-13 text-muted">
							<span>
								{ sprintf(
									/* translators: 1: first row shown, 2: last row shown, 3: total rows. */
									__( '%1$s–%2$s of %3$s', 'brickmoat' ),
									formatNumber( ( list.data.page - 1 ) * PER_PAGE + 1 ),
									formatNumber( Math.min( list.data.total, list.data.page * PER_PAGE ) ),
									formatNumber( list.data.total )
								) }
								{ ' · ' }
								{ sprintf(
									/* translators: %s: number of days. */
									__( 'Kept for %s days', 'brickmoat' ),
									String( state.historyDays )
								) }
							</span>
							<span className="flex gap-2">
								<Button size="sm" onClick={ () => setPage( ( value ) => Math.max( 1, value - 1 ) ) } disabled={ page <= 1 }>
									{ __( 'Newer', 'brickmoat' ) }
								</Button>
								<Button size="sm" onClick={ () => setPage( ( value ) => Math.min( pages, value + 1 ) ) } disabled={ page >= pages }>
									{ __( 'Older', 'brickmoat' ) }
								</Button>
							</span>
						</div>
					) : null }
				</Card>
				<DetailPanel id={ selected } onChanged={ list.reload } />
			</div>
		</Shell>
	);
}
