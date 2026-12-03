import type { PluginState, Settings, SettingsUpdate } from '@brickmoat/shared';
import { Badge, Button, Card, Checkbox, ErrorState, Field, Input, RadioCards, Select, Skeleton, SwitchRow, TextLink, Textarea, ThemeToggle, cn, formatDate, formatDay, type Tone } from '@brickmoat/ui';
import { __, sprintf } from '@wordpress/i18n';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, useLoad, type ApiFailure } from '../api';
import { Shell, useApp } from '../app';
import { levelOptions } from './welcome';

const lines = ( text: string ) =>
	text
		.split( /[\n,]+/ )
		.map( ( line ) => line.trim() )
		.filter( Boolean );

function Section( { id, title, intro, badge, tone, children }: { id: string; title: string; intro?: ReactNode; badge?: ReactNode; tone?: 'default' | 'attack'; children: ReactNode } ) {
	return (
		<Card as="section" id={ id } tone={ tone } aria-labelledby={ `${ id }-title` } className="flex scroll-mt-12 flex-col gap-4 p-6">
			<div className="flex flex-wrap items-start justify-between gap-3">
				<div className="min-w-0">
					<h2 id={ `${ id }-title` } className="text-16 font-semibold">
						{ title }
					</h2>
					{ intro ? <p className="mt-1 max-w-[620px] leading-[1.5] text-muted">{ intro }</p> : null }
				</div>
				{ badge }
			</div>
			{ children }
		</Card>
	);
}

function LicenceSection() {
	const { state, setState, link } = useApp();
	const licence = state.licence;
	const [ key, setKey ] = useState( '' );
	const [ busy, setBusy ] = useState< '' | 'activate' | 'deactivate' | 'refresh' >( '' );
	const [ error, setError ] = useState( '' );
	const hasKey = licence.keyMasked !== '';

	const call = async ( kind: 'activate' | 'deactivate' | 'refresh' ) => {
		setBusy( kind );
		setError( '' );
		try {
			let next: PluginState;
			if ( kind === 'activate' ) {
				next = await api.post< PluginState >( '/licence', { key: key.trim() } );
			} else if ( kind === 'deactivate' ) {
				next = await api.delete< PluginState >( '/licence' );
			} else {
				next = await api.post< PluginState >( '/licence/refresh' );
			}
			setState( next );
			setKey( '' );
			if ( next.licence.message && ! next.licence.proActive ) {
				setError( next.licence.message );
			}
		} catch ( failure ) {
			setError( ( failure as ApiFailure ).message );
		} finally {
			setBusy( '' );
		}
	};

	let chip: string = __( 'Free plan', 'brickmoat' );
	let tone: Tone = 'neutral';
	let text: string = __( 'You are on the free plan. Your checkout is fully protected. Add a Pro licence key to also block bots caught on other stores.', 'brickmoat' );
	const planName = licence.plan === 'agency' ? __( 'Agency', 'brickmoat' ) : __( 'Pro', 'brickmoat' );
	if ( licence.proActive ) {
		tone = 'ok';
		if ( licence.status === 'trialing' ) {
			/* translators: 1: plan name, 2: a date. */
			chip = licence.renewsAt ? sprintf( __( '%1$s trial · ends %2$s', 'brickmoat' ), planName, formatDate( licence.renewsAt, state.timezone ) ) : sprintf( __( '%s trial', 'brickmoat' ), planName );
		} else {
			/* translators: 1: plan name, 2: a date. */
			chip = licence.renewsAt ? sprintf( __( '%1$s · renews %2$s', 'brickmoat' ), planName, formatDate( licence.renewsAt, state.timezone ) ) : planName;
		}
		/* translators: %s: plan name. */
		text = sprintf( __( '%s is active on this store.', 'brickmoat' ), planName );
	} else if ( licence.status === 'expired' ) {
		tone = 'attack';
		/* translators: 1: plan name, 2: a date. */
		chip = licence.expiredAt ? sprintf( __( '%1$s expired %2$s', 'brickmoat' ), planName, formatDay( licence.expiredAt, state.timezone ) ) : sprintf( __( '%s expired', 'brickmoat' ), planName );
		text = __( 'Your Pro plan has ended, so protection from other stores is off. Free protection is still on. Renew to switch it back on.', 'brickmoat' );
	} else if ( licence.status === 'invalid' ) {
		tone = 'attack';
		chip = __( 'Key not accepted', 'brickmoat' );
		text = licence.message || __( 'This licence key was not accepted. Check it for typing mistakes, or copy it again from your purchase email.', 'brickmoat' );
	} else if ( licence.status === 'unreachable' ) {
		tone = 'attack';
		chip = __( 'Could not check', 'brickmoat' );
		text = __( 'Brickmoat could not reach its licence service just now. Your free protection is on; Pro features resume as soon as the check succeeds.', 'brickmoat' );
	}

	return (
		<Section id="licence" title={ __( 'Licence', 'brickmoat' ) } tone={ tone === 'attack' ? 'attack' : 'default' } badge={ <Badge tone={ tone }>{ chip }</Badge> }>
			<p className="max-w-[620px] leading-[1.5] text-muted">{ text }</p>
			<form
				className="flex flex-wrap items-end gap-3"
				onSubmit={ ( event ) => {
					event.preventDefault();
					if ( key.trim() ) {
						void call( 'activate' );
					}
				} }
			>
				<Field label={ __( 'Licence key', 'brickmoat' ) } className="w-[320px] max-w-full">
					{ ( ids ) => (
						<Input
							{ ...ids }
							value={ key }
							onChange={ ( event ) => setKey( event.target.value ) }
							placeholder={ hasKey ? licence.keyMasked : __( 'Paste the key from your purchase email', 'brickmoat' ) }
							autoComplete="off"
							spellCheck={ false }
							className="font-mono tracking-wide"
						/>
					) }
				</Field>
				{ key.trim() || ! hasKey ? (
					<Button type="submit" busy={ busy === 'activate' } disabled={ ! key.trim() }>
						{ __( 'Activate', 'brickmoat' ) }
					</Button>
				) : (
					<>
						<Button onClick={ () => call( 'refresh' ) } busy={ busy === 'refresh' }>
							{ __( 'Check again', 'brickmoat' ) }
						</Button>
						<Button variant="ghost" onClick={ () => call( 'deactivate' ) } busy={ busy === 'deactivate' }>
							{ __( 'Remove key', 'brickmoat' ) }
						</Button>
					</>
				) }
				<span className="pb-2.5">
					{ licence.proActive ? (
						<TextLink href={ state.urls.account } target="_blank" rel="noreferrer">
							{ __( 'Manage billing', 'brickmoat' ) }
						</TextLink>
					) : (
						<TextLink { ...link( 'plans' ) }>{ licence.status === 'expired' ? __( 'Renew Pro', 'brickmoat' ) : __( 'See Pro plans', 'brickmoat' ) }</TextLink>
					) }
				</span>
			</form>
			{ error ? (
				<p role="alert" className="text-13 text-blocked">
					{ error }
				</p>
			) : null }
			{ licence.proActive ? (
				<p className="max-w-[620px] text-13 leading-[1.5] text-muted">
					{ licence.plan === 'agency'
						? __( 'Your online Brickmoat account has Discord alerts, 90 days of history, your attack reports and all your client stores in one place. Sign in with the email address you bought with; the welcome email has a button to choose your password.', 'brickmoat' )
						: __( 'Your online Brickmoat account has Discord alerts, 90 days of history and your attack reports. Sign in with the email address you bought with; the welcome email has a button to choose your password.', 'brickmoat' ) }{ ' ' }
					<TextLink href={ state.urls.account } target="_blank" rel="noreferrer">
						{ __( 'Open your Brickmoat account', 'brickmoat' ) }
					</TextLink>
				</p>
			) : null }
		</Section>
	);
}

export function SettingsScreen() {
	const { state, route, link, reloadState } = useApp();
	const loaded = useLoad< Settings >( '/settings' );
	const [ draft, setDraft ] = useState< Settings | null >( null );
	const [ slackWebhook, setSlackWebhook ] = useState< string | null >( null );
	const [ turnstileSecret, setTurnstileSecret ] = useState< string | null >( null );
	const [ removeVisitors, setRemoveVisitors ] = useState< number[] >( [] );
	const [ saving, setSaving ] = useState( false );
	const [ saved, setSaved ] = useState( false );
	const [ error, setError ] = useState( '' );
	const [ copied, setCopied ] = useState( false );
	const [ advanced, setAdvanced ] = useState( false );

	useEffect( () => {
		if ( loaded.data ) {
			setDraft( loaded.data );
		}
	}, [ loaded.data ] );

	// Arriving with #licence (or another section) scrolls to it once the form is drawn.
	useEffect( () => {
		if ( draft && route.section ) {
			document.getElementById( route.section )?.scrollIntoView( { block: 'start' } );
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ draft !== null, route.section ] );

	const dirty = useMemo(
		() => Boolean( draft && loaded.data && ( JSON.stringify( draft ) !== JSON.stringify( loaded.data ) || slackWebhook !== null || turnstileSecret !== null || removeVisitors.length ) ),
		[ draft, loaded.data, slackWebhook, turnstileSecret, removeVisitors ]
	);

	// Warn before leaving with unsaved changes.
	useEffect( () => {
		if ( ! dirty ) {
			return;
		}
		const warn = ( event: BeforeUnloadEvent ) => {
			event.preventDefault();
		};
		window.addEventListener( 'beforeunload', warn );
		return () => window.removeEventListener( 'beforeunload', warn );
	}, [ dirty ] );

	const change = ( patch: Partial< Settings > ) => {
		setDraft( ( current ) => ( current ? { ...current, ...patch } : current ) );
		setSaved( false );
	};

	const save = async () => {
		if ( ! draft ) {
			return;
		}
		setSaving( true );
		setError( '' );
		try {
			const { blockedVisitors, slackConnected, turnstileSecretSet, yourIp, privacyText, ...editable } = draft;
			void blockedVisitors;
			void slackConnected;
			void turnstileSecretSet;
			void yourIp;
			void privacyText;
			let body: SettingsUpdate = { ...editable };
			if ( slackWebhook !== null ) {
				body = { ...body, slackWebhook };
			}
			if ( turnstileSecret !== null ) {
				body = { ...body, turnstileSecret };
			}
			let answer = await api.post< Settings >( '/settings', body );
			for ( const id of removeVisitors ) {
				answer = await api.post< Settings >( '/settings', { removeBlockedVisitor: id } );
			}
			loaded.set( answer );
			setDraft( answer );
			setSlackWebhook( null );
			setTurnstileSecret( null );
			setRemoveVisitors( [] );
			setSaved( true );
			reloadState();
		} catch ( failure ) {
			setError( ( failure as ApiFailure ).message );
		} finally {
			setSaving( false );
		}
	};

	const copyPrivacy = async () => {
		if ( ! draft ) {
			return;
		}
		try {
			await navigator.clipboard.writeText( draft.privacyText );
			setCopied( true );
			window.setTimeout( () => setCopied( false ), 1800 );
		} catch {
			// The text can still be selected and copied by hand.
		}
	};

	const sections = [
		[ 'licence', __( 'Licence', 'brickmoat' ) ],
		[ 'protection', __( 'Protection level', 'brickmoat' ) ],
		[ 'allowed', __( 'Always allow', 'brickmoat' ) ],
		[ 'alerts', __( 'Alerts', 'brickmoat' ) ],
		[ 'privacy', __( 'Privacy', 'brickmoat' ) ],
		[ 'appearance', __( 'Appearance', 'brickmoat' ) ],
	] as const;

	const pro = state.licence.proActive;

	return (
		<Shell
			actions={
				<>
					<span className="text-13 text-muted" aria-live="polite">
						{ saved && ! dirty ? __( 'All changes saved', 'brickmoat' ) : '' }
						{ dirty && ! saving ? __( 'Unsaved changes', 'brickmoat' ) : '' }
					</span>
					<Button variant="primary" onClick={ save } busy={ saving } disabled={ ! dirty }>
						{ __( 'Save changes', 'brickmoat' ) }
					</Button>
				</>
			}
		>
			{ loaded.error && ! loaded.data ? (
				<ErrorState title={ __( 'Settings could not load', 'brickmoat' ) } action={ <Button onClick={ loaded.reload }>{ __( 'Try again', 'brickmoat' ) }</Button> }>
					{ loaded.error.message }
				</ErrorState>
			) : null }
			{ error ? (
				<ErrorState title={ __( 'Your changes were not saved', 'brickmoat' ) }>{ error }</ErrorState>
			) : null }

			<div className="grid items-start gap-5 lg:[grid-template-columns:200px_minmax(0,1fr)]">
				<nav aria-label={ __( 'Settings sections', 'brickmoat' ) } className="flex flex-row flex-wrap gap-x-4 gap-y-1 lg:sticky lg:top-12 lg:flex-col lg:gap-0.5">
					{ sections.map( ( [ id, label ] ) => (
						<a
							key={ id }
							{ ...link( 'settings', { section: id } ) }
							onClick={ ( event ) => {
								event.preventDefault();
								document.getElementById( id )?.scrollIntoView( { behavior: 'smooth', block: 'start' } );
								window.history.replaceState( null, '', link( 'settings', { section: id } ).href );
							} }
							className={ cn( 'rounded-control px-2.5 py-2 text-14 text-muted no-underline hover:bg-chip hover:text-ink' ) }
						>
							{ label }
						</a>
					) ) }
				</nav>

				<div className="flex min-w-0 flex-col gap-4">
					<LicenceSection />

					{ ! draft ? (
						<>
							<Skeleton className="h-[260px]" />
							<Skeleton className="h-[260px]" />
						</>
					) : (
						<>
							<Section id="protection" title={ __( 'Protection level', 'brickmoat' ) } intro={ __( 'How careful Brickmoat is with shoppers it doesn’t know yet.', 'brickmoat' ) }>
								<RadioCards label={ __( 'Protection level', 'brickmoat' ) } value={ draft.level } onValueChange={ ( level ) => change( { level } ) } options={ levelOptions() } />
								<div className="flex flex-col gap-4 border-t border-solid border-line-soft pt-4">
									<SwitchRow
										label={ __( 'Lock down automatically during an attack', 'brickmoat' ) }
										help={ __( 'Turns on stricter checks when lots of cards start failing, and turns them off after an hour of calm.', 'brickmoat' ) }
										checked={ draft.autoLockdown }
										onCheckedChange={ ( autoLockdown ) => change( { autoLockdown } ) }
									/>
									<SwitchRow
										label={ __( 'Ask guests to prove they’re human during lockdown', 'brickmoat' ) }
										help={ __( 'A quick check, like ticking a box, before guests can pay.', 'brickmoat' ) }
										checked={ draft.challengeGuestsInLockdown }
										onCheckedChange={ ( challengeGuestsInLockdown ) => change( { challengeGuestsInLockdown } ) }
									/>
									<SwitchRow
										label={ __( 'Stop payments from unknown sources during lockdown', 'brickmoat' ) }
										help={ __( 'Payments that didn’t come through your shop pages are stopped.', 'brickmoat' ) }
										checked={ draft.blockUnknownInLockdown }
										onCheckedChange={ ( blockUnknownInLockdown ) => change( { blockUnknownInLockdown } ) }
									/>
								</div>
								<div className="border-t border-solid border-line-soft pt-3">
									<Button variant="link" aria-expanded={ advanced } aria-controls="bm-advanced" onClick={ () => setAdvanced( ( open ) => ! open ) }>
										{ advanced ? __( 'Hide advanced options', 'brickmoat' ) : __( 'Advanced options', 'brickmoat' ) }
									</Button>
									<div id="bm-advanced" hidden={ ! advanced } className={ cn( 'mt-4 flex-col gap-5', advanced ? 'flex' : 'hidden' ) }>
										<Field
											label={ __( 'Smallest guest order allowed during lockdown', 'brickmoat' ) }
											hint={ __( 'Bots test cards with tiny orders. Leave empty for no minimum. Only applies to guests, and only while lockdown is on.', 'brickmoat' ) }
											className="max-w-[320px]"
										>
											{ ( ids ) => (
												<Input
													{ ...ids }
													type="number"
													min={ 0 }
													step="0.01"
													inputMode="decimal"
													value={ draft.guestMinimumInLockdown ?? '' }
													onChange={ ( event ) => change( { guestMinimumInLockdown: event.target.value === '' ? null : Math.max( 0, Number( event.target.value ) ) } ) }
													placeholder={ `${ state.currency.symbol }0.00` }
												/>
											) }
										</Field>
										<Field
											label={ __( 'How visitors reach your store', 'brickmoat' ) }
											hint={ sprintf(
												/* translators: %s: an internet (IP) address. */
												__( 'Brickmoat currently sees your own address as %s. If that is not your real address (search “what is my IP” to compare), your store sits behind a service such as Cloudflare: choose it here.', 'brickmoat' ),
												draft.yourIp || '?'
											) }
											className="max-w-[420px]"
										>
											{ ( ids ) => (
												<Select { ...ids } value={ draft.proxy } onChange={ ( event ) => change( { proxy: event.target.value as Settings[ 'proxy' ] } ) } className="w-full">
													<option value="auto">{ __( 'Work it out automatically (recommended)', 'brickmoat' ) }</option>
													<option value="direct">{ __( 'Directly, with nothing in between', 'brickmoat' ) }</option>
													<option value="cloudflare">{ __( 'Through Cloudflare', 'brickmoat' ) }</option>
													<option value="forwarded">{ __( 'Through another proxy or load balancer', 'brickmoat' ) }</option>
												</Select>
											) }
										</Field>
										<div className="flex flex-col gap-3">
											<div>
												<h3 className="font-medium">{ __( 'Use Cloudflare Turnstile for the “I’m human” check', 'brickmoat' ) }</h3>
												<p className="mt-0.5 max-w-[560px] text-13 text-muted">
													{ __( 'Optional. Brickmoat has its own check built in. If you already use Cloudflare Turnstile, paste its two keys here and shoppers will see that instead.', 'brickmoat' ) }
												</p>
											</div>
											<div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr))]">
												<Field label={ __( 'Turnstile site key', 'brickmoat' ) }>
													{ ( ids ) => <Input { ...ids } value={ draft.turnstileSiteKey } onChange={ ( event ) => change( { turnstileSiteKey: event.target.value.trim() } ) } autoComplete="off" spellCheck={ false } /> }
												</Field>
												<Field label={ __( 'Turnstile secret key', 'brickmoat' ) } hint={ draft.turnstileSecretSet && turnstileSecret === null ? __( 'A secret key is saved. Type a new one to replace it.', 'brickmoat' ) : undefined }>
													{ ( ids ) => (
														<Input
															{ ...ids }
															type="password"
															value={ turnstileSecret ?? '' }
															onChange={ ( event ) => {
																setTurnstileSecret( event.target.value );
																setSaved( false );
															} }
															placeholder={ draft.turnstileSecretSet ? '••••••••••••' : '' }
															autoComplete="off"
														/>
													) }
												</Field>
											</div>
										</div>
									</div>
								</div>
							</Section>

							<Section id="allowed" title={ __( 'Always allow', 'brickmoat' ) } intro={ __( 'People and places Brickmoat should never block, even during lockdown.', 'brickmoat' ) }>
								<Checkbox
									checked={ draft.allowReturningCustomers }
									onChange={ ( event ) => change( { allowReturningCustomers: event.target.checked } ) }
									label={ __( 'Customers who have bought from you before', 'brickmoat' ) }
									description={ __( 'Recommended. Returning buyers skip the checks.', 'brickmoat' ) }
								/>
								<Checkbox checked={ draft.allowStaff } onChange={ ( event ) => change( { allowStaff: event.target.checked } ) } label={ __( 'You and your staff when logged in', 'brickmoat' ) } />
								<Field
									label={ __( 'Customer emails', 'brickmoat' ) }
									hint={ __( 'For example, a wholesale buyer who places many orders quickly. This applies when the customer is logged in to the account with that email, because anyone can type someone else’s email at checkout.', 'brickmoat' ) }
								>
									{ ( ids ) => <Textarea { ...ids } rows={ 3 } value={ draft.allowEmails.join( '\n' ) } onChange={ ( event ) => change( { allowEmails: event.target.value.split( '\n' ) } ) } onBlur={ () => change( { allowEmails: lines( draft.allowEmails.join( '\n' ) ) } ) } placeholder={ __( 'One email per line', 'brickmoat' ) } spellCheck={ false } /> }
								</Field>
								<Field
									label={ __( 'Internet addresses', 'brickmoat' ) }
									hint={
										<>
											{ __( 'For your office, shop or warehouse.', 'brickmoat' ) }{ ' ' }
											{ draft.yourIp
												? sprintf(
														/* translators: %s: an internet (IP) address. */
														__( 'Yours right now is %s.', 'brickmoat' ),
														draft.yourIp
												  )
												: '' }{ ' ' }
											{ __( 'Not sure? Your developer can fill this in.', 'brickmoat' ) }
										</>
									}
								>
									{ ( ids ) => <Textarea { ...ids } rows={ 2 } value={ draft.allowIps.join( '\n' ) } onChange={ ( event ) => change( { allowIps: event.target.value.split( '\n' ) } ) } onBlur={ () => change( { allowIps: lines( draft.allowIps.join( '\n' ) ) } ) } placeholder={ __( 'One address per line', 'brickmoat' ) } spellCheck={ false } className="font-mono" /> }
								</Field>
								{ draft.blockedVisitors.length ? (
									<div className="border-t border-solid border-line-soft pt-4">
										<h3 className="font-medium">{ __( 'Visitors you chose to always block', 'brickmoat' ) }</h3>
										<ul className="mt-2 flex flex-col">
											{ draft.blockedVisitors.map( ( visitor ) => {
												const removing = removeVisitors.includes( visitor.id );
												return (
													<li key={ visitor.id } className="flex items-center justify-between gap-3 border-t border-solid border-line-soft py-2 first:border-t-0">
														<span className={ cn( removing && 'text-muted line-through' ) }>
															{ visitor.label } <span className="text-13 text-muted">· { formatDate( visitor.addedAt, state.timezone ) }</span>
														</span>
														<Button
															variant="link"
															className="text-13"
															onClick={ () => {
																setRemoveVisitors( ( ids ) => ( removing ? ids.filter( ( id ) => id !== visitor.id ) : [ ...ids, visitor.id ] ) );
																setSaved( false );
															} }
														>
															{ removing ? __( 'Keep blocking', 'brickmoat' ) : __( 'Stop blocking', 'brickmoat' ) }
														</Button>
													</li>
												);
											} ) }
										</ul>
									</div>
								) : null }
							</Section>

							<Section id="alerts" title={ __( 'Alerts', 'brickmoat' ) } intro={ __( 'We’ll only message you when it matters. Never once per blocked bot.', 'brickmoat' ) }>
								<Field label={ __( 'Send alerts to', 'brickmoat' ) } hint={ __( 'Separate several emails with commas.', 'brickmoat' ) } className="max-w-[460px]">
									{ ( ids ) => <Input { ...ids } value={ draft.alertEmails.join( ', ' ) } onChange={ ( event ) => change( { alertEmails: event.target.value.split( ',' ).map( ( value ) => value.trimStart() ) } ) } onBlur={ () => change( { alertEmails: lines( draft.alertEmails.join( ',' ) ) } ) } autoComplete="email" spellCheck={ false } /> }
								</Field>
								<fieldset className="flex flex-col gap-2.5">
									<legend className="mb-2.5 font-medium">{ __( 'Tell me when', 'brickmoat' ) }</legend>
									<Checkbox checked={ draft.alertOnStart } onChange={ ( event ) => change( { alertOnStart: event.target.checked } ) } label={ __( 'An attack starts', 'brickmoat' ) } />
									<Checkbox checked={ draft.alertOnEnd } onChange={ ( event ) => change( { alertOnEnd: event.target.checked } ) } label={ __( 'An attack ends, with a summary', 'brickmoat' ) } />
									<Checkbox checked={ draft.dailyDigest } onChange={ ( event ) => change( { dailyDigest: event.target.checked } ) } label={ __( 'Every morning, with yesterday’s numbers', 'brickmoat' ) } />
								</fieldset>
								<div className="flex flex-col gap-3 border-t border-solid border-line-soft pt-4">
									<div>
										<h3 className="flex items-center gap-2 font-medium">
											Slack
											{ draft.slackConnected ? <Badge tone="ok">{ __( 'Connected', 'brickmoat' ) }</Badge> : null }
										</h3>
										<p className="mt-0.5 text-13 text-muted">{ __( 'Get the same alerts in a Slack channel. Your store posts them straight to Slack.', 'brickmoat' ) }</p>
									</div>
									<Field
										label={ __( 'Slack webhook address', 'brickmoat' ) }
										hint={
											draft.slackConnected
												? __( 'Paste a new address to change the channel, or clear the box and save to disconnect.', 'brickmoat' )
												: __( 'In Slack, add an “Incoming Webhook” to the channel you want and paste its address here. Brickmoat posts one message there when you save, so you can see it works.', 'brickmoat' )
										}
										className="max-w-[560px]"
									>
										{ ( ids ) => (
											<div className="flex flex-wrap gap-2">
												<Input
													{ ...ids }
													type="url"
													value={ slackWebhook ?? '' }
													onChange={ ( event ) => {
														setSlackWebhook( event.target.value.trim() );
														setSaved( false );
													} }
													placeholder={ draft.slackConnected ? '••••••••••••••••' : 'https://hooks.slack.com/services/…' }
													autoComplete="off"
													className="min-w-0 flex-1"
												/>
												{ draft.slackConnected && slackWebhook === null ? (
													<Button
														onClick={ () => {
															setSlackWebhook( '' );
															setSaved( false );
														} }
													>
														{ __( 'Disconnect', 'brickmoat' ) }
													</Button>
												) : null }
											</div>
										) }
									</Field>
									{ pro ? (
										<p className="text-13 text-muted">
											{ __( 'Discord alerts are sent by the Brickmoat service and set up in your Brickmoat account.', 'brickmoat' ) }{ ' ' }
											<TextLink href={ state.urls.account } target="_blank" rel="noreferrer" className="font-normal">
												{ __( 'Open account', 'brickmoat' ) }
											</TextLink>
										</p>
									) : null }
								</div>
							</Section>

							<Section
								id="privacy"
								title={ __( 'Privacy', 'brickmoat' ) }
								intro={ __( 'Your privacy policy should tell customers that you use fraud protection. Here is suggested text you can add. Check it fits your store; it isn’t legal advice.', 'brickmoat' ) }
							>
								<Field
									label={ __( 'Keep the event log for', 'brickmoat' ) }
									hint={ __( 'Older checkout attempts are deleted every day. A shorter time keeps less personal data; a longer one lets you look further back.', 'brickmoat' ) }
									className="max-w-[420px]"
								>
									{ ( ids ) => (
										<Select { ...ids } value={ String( draft.historyDays ) } onChange={ ( event ) => change( { historyDays: Number( event.target.value ) as Settings[ 'historyDays' ] } ) } className="w-full">
											<option value="7">{ __( '7 days', 'brickmoat' ) }</option>
											<option value="30">{ __( '30 days (recommended)', 'brickmoat' ) }</option>
											<option value="90">{ __( '90 days', 'brickmoat' ) }</option>
										</Select>
									) }
								</Field>
								<Field label={ __( 'Suggested privacy policy text', 'brickmoat' ) }>{ ( ids ) => <Textarea { ...ids } rows={ 6 } readOnly value={ draft.privacyText } className="bg-surface-hover" /> }</Field>
								<div className="flex flex-wrap gap-2">
									<Button onClick={ copyPrivacy }>{ copied ? __( 'Copied', 'brickmoat' ) : __( 'Copy text', 'brickmoat' ) }</Button>
									<Button asChild>
										<a href={ state.urls.privacyPolicyEdit }>{ __( 'Open privacy policy page', 'brickmoat' ) }</a>
									</Button>
								</div>
								<div className="border-t border-solid border-line-soft pt-4">
									<h3 className="font-medium">{ __( 'Customer data requests', 'brickmoat' ) }</h3>
									<p className="mt-1 max-w-[620px] leading-[1.5] text-muted">
										{ __( 'When a customer asks for their data or to be forgotten, WordPress’s own tools include what Brickmoat has stored:', 'brickmoat' ) }{ ' ' }
										<TextLink href={ state.urls.exportPersonalData } className="font-normal">
											{ __( 'Export personal data', 'brickmoat' ) }
										</TextLink>
										{ ', ' }
										<TextLink href={ state.urls.erasePersonalData } className="font-normal">
											{ __( 'Erase personal data', 'brickmoat' ) }
										</TextLink>
										.
									</p>
								</div>
							</Section>

							<Section id="appearance" title={ __( 'Appearance', 'brickmoat' ) } intro={ __( 'How Brickmoat’s screens look for you on this device. This does not change your shop.', 'brickmoat' ) }>
								<ThemeToggle labels={ { group: __( 'Colour theme', 'brickmoat' ), light: __( 'Light', 'brickmoat' ), dark: __( 'Dark', 'brickmoat' ), system: __( 'Match device', 'brickmoat' ) } } />
							</Section>
						</>
					) }
				</div>
			</div>
		</Shell>
	);
}
