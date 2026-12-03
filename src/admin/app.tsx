import type { PluginState } from '@brickmoat/shared';
import { Banner, Button, ErrorState, NavTabs, PageHeader, Skeleton, StatusPill, TextLink, UiProvider, useTheme, type NavTabItem } from '@brickmoat/ui';
import { __ } from '@wordpress/i18n';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLoad, type ApiFailure } from './api';
import { mockEnabled } from './mock';
import { useRoute, type Navigate, type Route, type View } from './nav';
import { chatAvailable, openChat, resumeChat, type ChatDetails } from './support-chat';
import { AttacksScreen } from './screens/attacks';
import { CleanupScreen } from './screens/cleanup';
import { EventsScreen } from './screens/events';
import { OverviewScreen } from './screens/overview';
import { PlansScreen } from './screens/plans';
import { SettingsScreen } from './screens/settings';
import { WelcomeScreen } from './screens/welcome';

interface AppContextValue {
	state: PluginState;
	/** Use a fresh PluginState (from a POST answer) straight away. */
	setState: ( state: PluginState ) => void;
	reloadState: () => void;
	route: Route;
	go: Navigate;
	link: ( view: View, params?: { attackId?: number | null; section?: string | null } ) => { href: string; onClick: ( event: React.MouseEvent< HTMLAnchorElement > ) => void };
}

const AppContext = createContext< AppContextValue | null >( null );

export function useApp(): AppContextValue {
	const value = useContext( AppContext );
	if ( ! value ) {
		throw new Error( 'useApp must be used inside <App>' );
	}
	return value;
}

/** Keeps the page behind the app (WordPress's own background) in step with the theme. */
function PageGround() {
	const { resolvedTheme } = useTheme();
	useEffect( () => {
		const dark = resolvedTheme === 'dark';
		document.body.style.setProperty( '--bm-page-bg', dark ? '#0e1513' : '#f6f6f3' );
		document.body.style.setProperty( '--bm-page-muted', dark ? '#a6b5ae' : '#5e5d58' );
		return () => {
			document.body.style.removeProperty( '--bm-page-bg' );
			document.body.style.removeProperty( '--bm-page-muted' );
		};
	}, [ resolvedTheme ] );
	return null;
}

export function App( { themeTarget, portalContainer }: { themeTarget: HTMLElement; portalContainer: HTMLElement } ) {
	return (
		<UiProvider defaultTheme="light" themeTarget={ themeTarget } portalContainer={ portalContainer }>
			<PageGround />
			<Loader />
		</UiProvider>
	);
}

function Loader() {
	const { route, go, linkProps } = useRoute();
	const loaded = useLoad< PluginState >( '/state', undefined, 30_000 );

	const value = useMemo< AppContextValue | null >(
		() => ( loaded.data ? { state: loaded.data, setState: loaded.set, reloadState: loaded.reload, route, go, link: linkProps } : null ),
		[ loaded.data, loaded.set, loaded.reload, route, go, linkProps ]
	);

	if ( ! value ) {
		return loaded.error ? <LoadFailed error={ loaded.error } onRetry={ loaded.reload } /> : <LoadingShell />;
	}
	return (
		<AppContext.Provider value={ value }>
			<Screens />
		</AppContext.Provider>
	);
}

function LoadingShell() {
	return (
		<div className="flex flex-col gap-5" aria-busy="true" aria-label={ __( 'Loading Brickmoat', 'brickmoat' ) }>
			<PageHeader heading="div" />
			<Skeleton className="h-10 w-full" />
			<div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr))]">
				{ [ 0, 1, 2, 3 ].map( ( index ) => (
					<Skeleton key={ index } className="h-[118px]" />
				) ) }
			</div>
			<Skeleton className="h-[320px]" />
		</div>
	);
}

function LoadFailed( { error, onRetry }: { error: ApiFailure; onRetry: () => void } ) {
	return (
		<div className="flex flex-col gap-5">
			<PageHeader heading="div" />
			<ErrorState title={ __( 'This page could not load', 'brickmoat' ) } action={ <Button onClick={ onRetry }>{ __( 'Try again', 'brickmoat' ) }</Button> }>
				{ __( 'Your checkout is still protected; only this screen is affected.', 'brickmoat' ) } { error.message }
			</ErrorState>
		</div>
	);
}

/** The frame every screen shares: header, section tabs, lockdown banner, sample-data note. */
export function Shell( { actions, children, maxWidth }: { actions?: ReactNode; children: ReactNode; maxWidth?: number } ) {
	const { state, route, link } = useApp();
	const tabs: NavTabItem[] = [
		{ id: 'overview', label: __( 'Overview', 'brickmoat' ), href: link( 'overview' ).href },
		{ id: 'attacks', label: __( 'Attacks', 'brickmoat' ), href: link( 'attacks' ).href },
		{ id: 'events', label: __( 'Event log', 'brickmoat' ), href: link( 'events' ).href },
		{ id: 'cleanup', label: __( 'Cleanup', 'brickmoat' ), href: link( 'cleanup' ).href, badge: state.cleanupPending || undefined },
		{ id: 'plans', label: __( 'Plans', 'brickmoat' ), href: link( 'plans' ).href },
		{ id: 'settings', label: __( 'Settings', 'brickmoat' ), href: link( 'settings' ).href },
	];
	return (
		<div className="flex flex-col gap-5" style={ maxWidth ? { maxWidth, marginInline: 'auto' } : undefined }>
			<PageHeader
				heading="div"
				status={ <StatusPill mode={ state.mode } labels={ { normal: __( 'Protected', 'brickmoat' ), lockdown: __( 'Lockdown', 'brickmoat' ) } } /> }
				actions={ actions }
			/>
			<NavTabs
				label={ __( 'Brickmoat sections', 'brickmoat' ) }
				items={ tabs }
				current={ route.view }
				onNavigate={ ( id, event ) => link( id as View ).onClick( event ) }
			/>
			{ state.lockdown.on && route.view !== 'attacks' ? (
				<Banner
					action={
						<TextLink { ...link( 'attacks', { attackId: state.lockdown.attackId } ) } className="font-semibold">
							{ __( 'View attack', 'brickmoat' ) }
						</TextLink>
					}
				>
					<strong>{ __( 'Lockdown is on.', 'brickmoat' ) }</strong>{ ' ' }
					{ state.lockdown.reason === 'manual'
						? __( 'Guest shoppers are asked a quick “I’m human” question and failed-order emails are paused. It turns off by itself after 24 hours, or when you end it.', 'brickmoat' )
						: __( 'Guest shoppers are asked a quick “I’m human” question and failed-order emails are paused. It turns off by itself after 60 quiet minutes.', 'brickmoat' ) }
				</Banner>
			) : null }
			{ children }
			<footer className="flex flex-wrap items-center justify-between gap-3 text-12 text-faint">
				<span>
					{ mockEnabled() ? __( 'Sample data. Nothing on this screen comes from your store.', 'brickmoat' ) : null }
					{ ! mockEnabled() && state.development ? __( 'Connected to a development Brickmoat service.', 'brickmoat' ) : null }
				</span>
				<span className="flex flex-wrap items-center gap-3">
					<SupportChat />
					<span>Brickmoat { state.version }</span>
				</span>
			</footer>
		</div>
	);
}

/**
 * "Chat with support": opens Brickmoat's support chat in the corner of the screen. Nothing is
 * loaded from Crisp before the press. If it cannot load here, Crisp's own chat page is offered in a
 * new tab instead.
 */
function SupportChat() {
	const { state } = useApp();
	const [ status, setStatus ] = useState< 'idle' | 'opening' | 'failed' >( 'idle' );
	const details = useMemo< ChatDetails >(
		() => ( { websiteId: state.supportChat.websiteId, siteUrl: state.supportChat.siteUrl, plan: state.licence.plan, version: state.version } ),
		[ state.supportChat.websiteId, state.supportChat.siteUrl, state.licence.plan, state.version ]
	);

	useEffect( () => resumeChat( details ), [ details ] );

	const pageLink = ( label: string ) => (
		<TextLink href={ state.urls.support } target="_blank" rel="noreferrer">
			{ label }
		</TextLink>
	);
	if ( ! chatAvailable( details ) ) {
		return pageLink( __( 'Chat with support', 'brickmoat' ) );
	}
	if ( status === 'failed' ) {
		return (
			<span role="status">
				{ __( 'The chat could not open here.', 'brickmoat' ) } { pageLink( __( 'Open it in a new tab', 'brickmoat' ) ) }
			</span>
		);
	}
	return (
		<Button
			variant="link"
			className="text-12"
			busy={ status === 'opening' }
			onClick={ () => {
				setStatus( 'opening' );
				openChat( details ).then(
					() => setStatus( 'idle' ),
					() => setStatus( 'failed' )
				);
			} }
		>
			{ status === 'opening' ? __( 'Opening chat…', 'brickmoat' ) : __( 'Chat with support', 'brickmoat' ) }
		</Button>
	);
}

function Screens() {
	const { state, route } = useApp();
	// A brand-new install lands on the first-run screen until it is dismissed.
	if ( route.view === 'welcome' || ( route.view === 'overview' && ! state.onboarding.done ) ) {
		return <WelcomeScreen />;
	}
	switch ( route.view ) {
		case 'attacks':
			return <AttacksScreen />;
		case 'events':
			return <EventsScreen />;
		case 'cleanup':
			return <CleanupScreen />;
		case 'plans':
			return <PlansScreen />;
		case 'settings':
			return <SettingsScreen />;
		default:
			return <OverviewScreen />;
	}
}
