import type { Cleanup, FakeAccount } from '@brickmoat/shared';
import { Badge, Button, Card, Checkbox, ConfirmDialog, Dialog, EmptyState, ErrorState, KpiGrid, KpiTile, Progress, Skeleton, TableWrap, Td, TextLink, Th, Tr, cn, formatDateTime, formatDay, formatMoney, formatNumber, formatTime } from '@brickmoat/ui';
import { __, _n, sprintf } from '@wordpress/i18n';
import { useEffect, useRef, useState } from 'react';
import { api, useLoad, type ApiFailure } from '../api';
import { Shell, useApp } from '../app';

function statusBadge( status: 'failed' | 'pending' | 'trash' ) {
	if ( status === 'trash' ) {
		return <Badge tone="neutral">{ __( 'Trash', 'brickmoat' ) }</Badge>;
	}
	return <Badge tone="blocked">{ status === 'failed' ? __( 'Failed', 'brickmoat' ) : __( 'Pending', 'brickmoat' ) }</Badge>;
}

function FakeAccountsDialog( { open, onOpenChange, onDeleted }: { open: boolean; onOpenChange: ( open: boolean ) => void; onDeleted: () => void } ) {
	const { state } = useApp();
	const list = useLoad< { accounts: FakeAccount[] } >( open ? '/cleanup/accounts' : null );
	const [ picked, setPicked ] = useState< Set< number > >( new Set() );
	const [ busy, setBusy ] = useState( false );
	const [ error, setError ] = useState( '' );
	const accounts = list.data?.accounts ?? [];

	useEffect( () => {
		setPicked( new Set( accounts.map( ( account ) => account.userId ) ) );
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ list.data ] );

	const remove = async () => {
		setBusy( true );
		setError( '' );
		try {
			await api.post( '/cleanup/accounts/delete', { userIds: [ ...picked ] } );
			onDeleted();
			onOpenChange( false );
		} catch ( failure ) {
			setError( ( failure as ApiFailure ).message );
		} finally {
			setBusy( false );
		}
	};

	return (
		<Dialog
			open={ open }
			onOpenChange={ onOpenChange }
			title={ __( 'Fake accounts', 'brickmoat' ) }
			description={ __( 'Customer accounts created during an attack that never paid for anything. Untick any you want to keep. Deleting an account cannot be undone.', 'brickmoat' ) }
			closeLabel={ __( 'Close', 'brickmoat' ) }
			className="max-w-[560px]"
			footer={
				<>
					<Button onClick={ () => onOpenChange( false ) } disabled={ busy }>
						{ __( 'Cancel', 'brickmoat' ) }
					</Button>
					<Button variant="danger" onClick={ remove } busy={ busy } disabled={ picked.size === 0 }>
						{ sprintf(
							/* translators: %s: number of accounts. */
							_n( 'Delete %s account', 'Delete %s accounts', picked.size, 'brickmoat' ),
							formatNumber( picked.size )
						) }
					</Button>
				</>
			}
		>
			{ list.loading ? <Skeleton className="h-32" /> : null }
			{ list.error ? <p className="text-blocked">{ list.error.message }</p> : null }
			{ list.data && ! accounts.length ? <p className="text-muted">{ __( 'No fake accounts found.', 'brickmoat' ) }</p> : null }
			{ accounts.length ? (
				<ul className="flex max-h-[320px] flex-col gap-3 overflow-y-auto pr-1">
					{ accounts.map( ( account ) => (
						<li key={ account.userId }>
							<Checkbox
								checked={ picked.has( account.userId ) }
								onChange={ ( event ) => {
									const next = new Set( picked );
									if ( event.target.checked ) {
										next.add( account.userId );
									} else {
										next.delete( account.userId );
									}
									setPicked( next );
								} }
								label={ account.emailMasked }
								description={ `${ account.reason } · ${ formatDateTime( account.registeredAt, state.timezone ) }` }
							/>
						</li>
					) ) }
				</ul>
			) : null }
			{ error ? (
				<p role="alert" className="text-13 text-blocked">
					{ error }
				</p>
			) : null }
		</Dialog>
	);
}

export function CleanupScreen() {
	const { state, reloadState } = useApp();
	const cleanup = useLoad< Cleanup >( '/cleanup' );
	const [ confirmOpen, setConfirmOpen ] = useState( false );
	const [ accountsOpen, setAccountsOpen ] = useState( false );
	const [ busy, setBusy ] = useState( false );
	const [ error, setError ] = useState( '' );
	const tableRef = useRef< HTMLDivElement >( null );
	const data = cleanup.data;
	const job = data?.job;
	const zone = state.timezone;

	// While orders are being moved, follow the progress.
	useEffect( () => {
		if ( job?.status !== 'running' ) {
			return;
		}
		const timer = window.setInterval( cleanup.reload, 1500 );
		return () => window.clearInterval( timer );
	}, [ job?.status, cleanup.reload ] );

	// The badge in the tabs follows the job.
	const lastStatus = useRef( job?.status );
	useEffect( () => {
		if ( lastStatus.current !== job?.status ) {
			lastStatus.current = job?.status;
			reloadState();
		}
	}, [ job?.status, reloadState ] );

	const run = async () => {
		setBusy( true );
		setError( '' );
		try {
			cleanup.set( await api.post< Cleanup >( '/cleanup/run', data?.attack ? { attackId: data.attack.id } : {} ) );
			setConfirmOpen( false );
		} catch ( failure ) {
			setError( ( failure as ApiFailure ).message );
		} finally {
			setBusy( false );
		}
	};

	const undo = async () => {
		if ( ! job?.batchId ) {
			return;
		}
		setBusy( true );
		setError( '' );
		try {
			cleanup.set( await api.post< Cleanup >( '/cleanup/undo', { batchId: job.batchId } ) );
		} catch ( failure ) {
			setError( ( failure as ApiFailure ).message );
		} finally {
			setBusy( false );
		}
	};

	let title = '';
	let body = '';
	if ( data && job ) {
		const junk = formatNumber( data.counts.junk );
		if ( job.status === 'done' ) {
			/* translators: %s: number of orders. */
			title = sprintf( _n( '%s order moved to Trash', '%s orders moved to Trash', job.done, 'brickmoat' ), formatNumber( job.done ) );
			body = sprintf(
				/* translators: %s: number of orders. */
				__( 'Your orders list is clean. %s real orders were kept. You can restore any order from Trash for 30 days.', 'brickmoat' ),
				formatNumber( data.counts.kept )
			);
		} else if ( job.status === 'running' ) {
			title = __( 'Moving junk orders to Trash…', 'brickmoat' );
			body = __( 'You can leave this page; the cleanup carries on in the background, a few orders at a time so your shop stays fast.', 'brickmoat' );
		} else if ( data.counts.junk === 0 ) {
			title = __( 'No junk orders to clean up', 'brickmoat' );
			body = __( 'When bots leave failed or unpaid orders behind, they are listed here and you can clear them in one click. Real orders are never touched.', 'brickmoat' );
		} else if ( data.attack ) {
			title = sprintf(
				/* translators: 1: number of orders, 2: date, 3: start time, 4: end time. */
				_n( '%1$s junk order from the attack on %2$s, %3$s–%4$s', '%1$s junk orders from the attack on %2$s, %3$s–%4$s', data.counts.junk, 'brickmoat' ),
				junk,
				formatDay( data.attack.startedAt, zone ),
				formatTime( data.attack.startedAt, zone ),
				data.attack.endedAt ? formatTime( data.attack.endedAt, zone ) : __( 'now', 'brickmoat' )
			);
			body = __( 'These orders were created by bots testing stolen cards. None were paid. Moving them to Trash keeps your orders list and reports accurate.', 'brickmoat' );
		} else {
			/* translators: %s: number of orders. */
			title = sprintf( _n( '%s junk order from the last 7 days', '%s junk orders from the last 7 days', data.counts.junk, 'brickmoat' ), junk );
			body = __( 'These orders failed or were never paid, and Brickmoat flagged them as bot traffic. Moving them to Trash keeps your orders list and reports accurate.', 'brickmoat' );
		}
	}

	return (
		<Shell>
			{ cleanup.error && ! data ? (
				<ErrorState title={ __( 'Cleanup could not load', 'brickmoat' ) } action={ <Button onClick={ cleanup.reload }>{ __( 'Try again', 'brickmoat' ) }</Button> }>
					{ cleanup.error.message }
				</ErrorState>
			) : null }
			{ cleanup.loading ? (
				<>
					<Skeleton className="h-[132px]" />
					<Skeleton className="h-[110px]" />
					<Skeleton className="h-[300px]" />
				</>
			) : null }
			{ data && job ? (
				<>
					<Card as="section" padding="lg" className="flex flex-col gap-4 py-6">
						<div className="flex flex-wrap items-start justify-between gap-5">
							<div className="flex min-w-0 flex-[1_1_460px] flex-col gap-1.5">
								<h2 className="text-20 font-semibold">{ title }</h2>
								<p className="max-w-[660px] leading-[1.55] text-muted">{ body }</p>
							</div>
							<div className="flex flex-wrap gap-2">
								{ job.status === 'idle' && data.counts.junk > 0 ? (
									<>
										<Button onClick={ () => tableRef.current?.scrollIntoView( { behavior: 'smooth', block: 'start' } ) }>{ __( 'Review list', 'brickmoat' ) }</Button>
										<Button variant="primary" onClick={ () => setConfirmOpen( true ) }>
											{ sprintf(
												/* translators: %s: number of orders. */
												_n( 'Move %s order to Trash', 'Move %s orders to Trash', data.counts.junk, 'brickmoat' ),
												formatNumber( data.counts.junk )
											) }
										</Button>
									</>
								) : null }
								{ job.status === 'done' && job.canUndo ? (
									<Button onClick={ undo } busy={ busy }>
										{ __( 'Undo', 'brickmoat' ) }
									</Button>
								) : null }
							</div>
						</div>
						{ job.status !== 'idle' ? (
							<div className="flex animate-bm-fade flex-col gap-2" aria-live="polite">
								<div className="flex justify-between text-13 text-muted">
									<span>{ job.status === 'done' ? __( 'Done', 'brickmoat' ) : __( 'Moving orders to Trash…', 'brickmoat' ) }</span>
									<span className="tabular-nums">
										{ formatNumber( job.done ) } / { formatNumber( job.total ) }
									</span>
								</div>
								<Progress value={ job.done } max={ job.total } label={ __( 'Orders moved to Trash', 'brickmoat' ) } tone={ job.status === 'done' ? 'ok' : 'accent' } />
							</div>
						) : null }
						{ error ? (
							<p role="alert" className="text-13 text-blocked">
								{ error }
							</p>
						) : null }
					</Card>

					<KpiGrid>
						<KpiTile size="md" label={ __( 'Junk orders', 'brickmoat' ) } value={ formatNumber( data.counts.junk ) } note={ __( 'Failed or stuck pending, never paid', 'brickmoat' ) } />
						<KpiTile size="md" label={ __( 'Real orders kept', 'brickmoat' ) } value={ formatNumber( data.counts.kept ) } note={ __( 'Paid, noted by staff, or returning buyers', 'brickmoat' ) } />
						<KpiTile
							size="md"
							label={ __( 'Fake accounts', 'brickmoat' ) }
							value={ formatNumber( data.counts.fakeAccounts ) }
							note={
								data.counts.fakeAccounts > 0 ? (
									<Button variant="link" className="text-13" onClick={ () => setAccountsOpen( true ) }>
										{ __( 'Review separately', 'brickmoat' ) }
									</Button>
								) : (
									__( 'Accounts made by bots, never paid', 'brickmoat' )
								)
							}
						/>
						<KpiTile size="md" label={ __( 'Emails held back', 'brickmoat' ) } value={ formatNumber( data.counts.emailsHeld ) } note={ __( 'Replaced by one summary email', 'brickmoat' ) } />
					</KpiGrid>

					<section className="grid items-start gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr))] xl:[grid-template-columns:minmax(0,1fr)_340px]">
						<div ref={ tableRef } className="min-w-0 scroll-mt-12">
						<Card padding="none" className="flex flex-col pb-1">
							<div className="px-[22px] pb-2 pt-5">
								<h2 className="text-16 font-semibold">{ __( 'Orders in this cleanup', 'brickmoat' ) }</h2>
							</div>
							{ data.orders.length ? (
								<>
									<TableWrap minWidth={ 600 }>
										<thead>
											<tr>
												<Th>{ __( 'Order', 'brickmoat' ) }</Th>
												<Th>{ __( 'Time', 'brickmoat' ) }</Th>
												<Th className="text-right">{ __( 'Total', 'brickmoat' ) }</Th>
												<Th>{ __( 'Reason', 'brickmoat' ) }</Th>
												<Th>{ __( 'Status', 'brickmoat' ) }</Th>
											</tr>
										</thead>
										<tbody>
											{ data.orders.map( ( order ) => (
												<Tr key={ order.id } className={ cn( order.status === 'trash' && 'opacity-60' ) }>
													<Td className="tabular-nums">
														<TextLink href={ order.editUrl }>{ order.number }</TextLink>
													</Td>
													<Td className="whitespace-nowrap tabular-nums text-muted" title={ formatDateTime( order.createdAt, zone ) }>
														{ formatTime( order.createdAt, zone ) }
													</Td>
													<Td className="text-right tabular-nums">{ formatMoney( order.total, state.currency.code, 'en-US', 2 ) }</Td>
													<Td>{ order.reason }</Td>
													<Td>{ statusBadge( order.status ) }</Td>
												</Tr>
											) ) }
										</tbody>
									</TableWrap>
									<div className="border-t border-solid border-line-soft px-[22px] py-3 text-13 text-muted">
										{ sprintf(
											/* translators: 1: number of orders shown, 2: total number of orders. */
											__( 'Showing %1$s of %2$s', 'brickmoat' ),
											formatNumber( data.orders.length ),
											formatNumber( Math.max( data.orders.length, job.status === 'idle' ? data.counts.junk : job.total ) )
										) }
										{ ' · ' }
										<TextLink href={ state.urls.orders } className="font-normal">
											{ __( 'View all orders', 'brickmoat' ) }
										</TextLink>
									</div>
								</>
							) : (
								<EmptyState title={ __( 'Nothing to clean up', 'brickmoat' ) } className="py-8" />
							) }
						</Card>
						</div>

						<Card className="flex flex-col gap-4">
							<h2 className="text-16 font-semibold">{ __( 'How orders are chosen', 'brickmoat' ) }</h2>
							<div>
								<h3 className="font-semibold">{ __( 'Included only if all are true', 'brickmoat' ) }</h3>
								<p className="mt-1 leading-[1.5] text-muted">{ __( 'Created during the attack, failed or pending over 1 hour, no payment captured, and flagged by Brickmoat.', 'brickmoat' ) }</p>
							</div>
							<div>
								<h3 className="font-semibold">{ __( 'Never touched', 'brickmoat' ) }</h3>
								<p className="mt-1 leading-[1.5] text-muted">{ __( 'Anything paid, any order with a staff note, and any email that has a completed order.', 'brickmoat' ) }</p>
							</div>
							<div>
								<h3 className="font-semibold">{ __( 'Safe to undo', 'brickmoat' ) }</h3>
								<p className="mt-1 leading-[1.5] text-muted">{ __( 'Orders go to Trash, never deleted. We move them a few at a time so your shop stays fast.', 'brickmoat' ) }</p>
							</div>
						</Card>
					</section>

					<ConfirmDialog
						open={ confirmOpen }
						onOpenChange={ setConfirmOpen }
						busy={ busy }
						onConfirm={ run }
						cancelLabel={ __( 'Cancel', 'brickmoat' ) }
						title={ sprintf(
							/* translators: %s: number of orders. */
							_n( 'Move %s order to Trash?', 'Move %s orders to Trash?', data.counts.junk, 'brickmoat' ),
							formatNumber( data.counts.junk )
						) }
						confirmLabel={ __( 'Move to Trash', 'brickmoat' ) }
						description={ __( 'Only failed and unpaid orders flagged as bot traffic are moved. Nothing is deleted: you can undo this, or restore any order from Trash.', 'brickmoat' ) }
					/>
					<FakeAccountsDialog open={ accountsOpen } onOpenChange={ setAccountsOpen } onDeleted={ cleanup.reload } />
				</>
			) : null }
		</Shell>
	);
}
