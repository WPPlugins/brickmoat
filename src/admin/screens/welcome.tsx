import type { PluginState, ProtectionLevel, Settings } from '@brickmoat/shared';
import { Button, Card, Chip, EmptyState, Field, Input, PageHeader, RadioCards, StatusPill, StepMark, TextLink } from '@brickmoat/ui';
import { __, sprintf } from '@wordpress/i18n';
import { useEffect, useState } from 'react';
import { api, useLoad, type ApiFailure } from '../api';
import { useApp } from '../app';
import { mockEnabled } from '../mock';

export function levelOptions(): Array< { value: ProtectionLevel; name: string; description: string } > {
	return [
		{ value: 'relaxed', name: __( 'Relaxed', 'brickmoat' ), description: __( 'Fewer checks. Best if real customers often pay from abroad or on a VPN.', 'brickmoat' ) },
		{ value: 'balanced', name: __( 'Balanced', 'brickmoat' ), description: __( 'Recommended. Stops bots without getting in the way of shoppers.', 'brickmoat' ) },
		{ value: 'strict', name: __( 'Strict', 'brickmoat' ), description: __( 'Extra checks for every guest. Best if you are attacked often.', 'brickmoat' ) },
	];
}

/** First run: says protection is already on, and offers the two choices worth making. */
export function WelcomeScreen() {
	const { state, setState, go, link } = useApp();
	const settings = useLoad< Settings >( '/settings' );
	const [ email, setEmail ] = useState( '' );
	const [ emailSaved, setEmailSaved ] = useState( state.onboarding.alertEmailSet );
	const [ level, setLevel ] = useState< ProtectionLevel >( 'balanced' );
	const [ levelSaved, setLevelSaved ] = useState( state.onboarding.levelSet );
	const [ busy, setBusy ] = useState< '' | 'email' | 'level' | 'done' >( '' );
	const [ error, setError ] = useState( '' );

	useEffect( () => {
		if ( settings.data ) {
			setEmail( settings.data.alertEmails.join( ', ' ) );
			setLevel( settings.data.level );
		}
	}, [ settings.data ] );

	const send = async ( kind: 'email' | 'level' | 'done', body: Record< string, unknown > ): Promise< PluginState | null > => {
		setBusy( kind );
		setError( '' );
		try {
			const next = await api.post< PluginState >( '/onboarding', body );
			return next;
		} catch ( failure ) {
			setError( ( failure as ApiFailure ).message );
			return null;
		} finally {
			setBusy( '' );
		}
	};

	const saveEmail = async () => {
		if ( await send( 'email', { alertEmail: email } ) ) {
			setEmailSaved( true );
		}
	};
	const pickLevel = async ( next: ProtectionLevel ) => {
		setLevel( next );
		if ( await send( 'level', { level: next } ) ) {
			setLevelSaved( true );
		}
	};
	const finish = async () => {
		const next = await send( 'done', { done: true } );
		if ( next ) {
			setState( next );
			go( 'overview' );
		}
	};

	const done = 1 + ( emailSaved ? 1 : 0 ) + ( levelSaved ? 1 : 0 );

	return (
		<div className="mx-auto flex max-w-[920px] flex-col gap-5">
			<PageHeader heading="div" status={ <StatusPill mode={ state.mode } labels={ { normal: __( 'Protected', 'brickmoat' ), lockdown: __( 'Lockdown', 'brickmoat' ) } } /> } />

			<Card as="section" padding="lg" className="flex animate-bm-fade flex-col gap-2">
				<h2 className="text-24 font-semibold tracking-[-0.01em]">{ __( 'Your checkout is protected', 'brickmoat' ) }</h2>
				<p className="max-w-[640px] leading-[1.6] text-muted">
					{ __( 'Brickmoat started working the moment you turned it on. There’s nothing you have to set up, but two quick choices below will make it fit your store.', 'brickmoat' ) }
				</p>
			</Card>

			<Card as="section" padding="none" className="flex flex-col">
				<div className="flex flex-wrap items-baseline justify-between gap-2.5 px-6 pb-1.5 pt-5">
					<h2 className="text-16 font-semibold">{ __( 'Get started', 'brickmoat' ) }</h2>
					<span className="text-13 text-muted" aria-live="polite">
						{ sprintf(
							/* translators: %s: number of steps done, from 1 to 3. */
							__( '%s of 3 done', 'brickmoat' ),
							String( done )
						) }
					</span>
				</div>

				<div className="mt-2.5 flex items-start gap-3.5 border-t border-solid border-line-soft px-6 py-4">
					<StepMark done />
					<div className="flex min-w-0 flex-1 flex-col gap-2.5">
						<div>
							<h3 className="font-semibold">{ __( 'Protection is on', 'brickmoat' ) }</h3>
							<p className="mt-0.5 leading-[1.5] text-muted">{ __( 'We found these ways to pay on your store and are guarding all of them:', 'brickmoat' ) }</p>
						</div>
						<ul className="flex flex-wrap gap-2">
							{ state.protectedRoutes.map( ( route ) => (
								<li key={ route }>
									<Chip>{ route }</Chip>
								</li>
							) ) }
						</ul>
					</div>
				</div>

				<div className="flex items-start gap-3.5 border-t border-solid border-line-soft px-6 py-4">
					<StepMark done={ emailSaved } />
					<div className="flex min-w-0 flex-1 flex-col gap-2.5">
						<div>
							<h3 className="font-semibold">{ __( 'Where should we tell you about an attack?', 'brickmoat' ) }</h3>
							<p className="mt-0.5 leading-[1.5] text-muted">{ __( 'One email when an attack starts and one when it ends. Never one per blocked bot.', 'brickmoat' ) }</p>
						</div>
						<form
							className="flex flex-wrap items-start gap-2"
							onSubmit={ ( event ) => {
								event.preventDefault();
								void saveEmail();
							} }
						>
							<Field label={ __( 'Alert email', 'brickmoat' ) } hideLabel className="w-[300px] max-w-full">
								{ ( ids ) => (
									<Input
										{ ...ids }
										type="email"
										required
										multiple
										autoComplete="email"
										value={ email }
										onChange={ ( event ) => {
											setEmail( event.target.value );
											setEmailSaved( false );
										} }
										placeholder="you@yourstore.com"
									/>
								) }
							</Field>
							<Button type="submit" busy={ busy === 'email' } className="min-h-[38px]">
								{ emailSaved ? __( 'Saved', 'brickmoat' ) : __( 'Save', 'brickmoat' ) }
							</Button>
						</form>
					</div>
				</div>

				<div className="flex items-start gap-3.5 border-t border-solid border-line-soft px-6 pb-[22px] pt-4">
					<StepMark done={ levelSaved } />
					<div className="flex min-w-0 flex-1 flex-col gap-2.5">
						<div>
							<h3 className="font-semibold">{ __( 'How careful should we be?', 'brickmoat' ) }</h3>
							<p className="mt-0.5 leading-[1.5] text-muted">{ __( 'You can change this any time in Settings.', 'brickmoat' ) }</p>
						</div>
						<RadioCards label={ __( 'Protection level', 'brickmoat' ) } value={ level } onValueChange={ pickLevel } options={ levelOptions() } />
					</div>
				</div>
			</Card>

			<Card as="section" className="flex flex-col gap-3.5 py-[22px]">
				<h2 className="text-16 font-semibold">{ __( 'Checkout activity', 'brickmoat' ) }</h2>
				<div className="flex h-40 items-center justify-center rounded-[8px] border border-dashed border-line">
					<EmptyState title={ __( 'Nothing to show yet', 'brickmoat' ) } className="py-2">
						{ __( 'Your first results appear here after your next few checkouts. Most stores see data within a day.', 'brickmoat' ) }
					</EmptyState>
				</div>
			</Card>

			{ error ? (
				<p role="alert" className="text-blocked">
					{ error }
				</p>
			) : null }

			<div className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
				<Button variant="primary" onClick={ finish } busy={ busy === 'done' }>
					{ __( 'Go to overview', 'brickmoat' ) }
				</Button>
				<TextLink { ...link( 'settings', { section: 'licence' } ) }>{ __( 'Have a Pro licence key? Enter it in Settings', 'brickmoat' ) }</TextLink>
			</div>

			{ mockEnabled() ? <p className="text-12 text-faint">{ __( 'Sample data. Nothing on this screen comes from your store.', 'brickmoat' ) }</p> : null }
		</div>
	);
}
