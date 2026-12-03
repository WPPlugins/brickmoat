/**
 * Which Brickmoat screen is showing, kept in the address bar.
 *
 * Overview, Event log, Cleanup and Settings are real WordPress admin pages
 * (admin.php?page=brickmoat, brickmoat-events, …). Attacks, Plans and the first-run
 * screen live under the Overview page as ?view=…. Moving between screens never reloads
 * the page; the WordPress menu highlight is kept in step by hand.
 */
import { useCallback, useEffect, useState } from 'react';

export type View = 'overview' | 'attacks' | 'events' | 'cleanup' | 'plans' | 'settings' | 'welcome';

export interface Route {
	view: View;
	/** Attack being looked at, on the attacks screen. */
	attackId: number | null;
	/** Section of the settings screen to scroll to. */
	section: string | null;
}

const PAGE_VIEWS: View[] = [ 'overview', 'events', 'cleanup', 'settings' ];
const SUB_VIEWS: View[] = [ 'attacks', 'plans', 'welcome' ];

function boot(): BrickmoatAdminBoot {
	return (
		window.brickmoatAdmin ?? {
			screen: 'overview',
			version: '',
			adminUrl: 'admin.php',
			pages: { overview: 'brickmoat', events: 'brickmoat-events', cleanup: 'brickmoat-cleanup', settings: 'brickmoat-settings' },
			locale: 'en-US',
			assetsUrl: '',
		}
	);
}

function slugFor( view: View ): string {
	const pages = boot().pages;
	return PAGE_VIEWS.includes( view ) ? pages[ view ] ?? 'brickmoat' : pages.overview ?? 'brickmoat';
}

export function urlFor( view: View, params: { attackId?: number | null; section?: string | null } = {} ): string {
	const url = new URL( boot().adminUrl, window.location.href );
	url.search = '';
	url.searchParams.set( 'page', slugFor( view ) );
	if ( SUB_VIEWS.includes( view ) ) {
		url.searchParams.set( 'view', view );
	}
	if ( view === 'attacks' && params.attackId ) {
		url.searchParams.set( 'attack', String( params.attackId ) );
	}
	// Demo mode survives navigation.
	if ( new URLSearchParams( window.location.search ).get( 'bm_demo' ) ) {
		url.searchParams.set( 'bm_demo', '1' );
	}
	url.hash = view === 'settings' && params.section ? params.section : '';
	return url.pathname + url.search + url.hash;
}

function readRoute(): Route {
	const query = new URLSearchParams( window.location.search );
	const slug = query.get( 'page' ) ?? '';
	const pages = boot().pages;
	let view: View = ( PAGE_VIEWS.find( ( name ) => pages[ name ] === slug ) as View | undefined ) ?? 'overview';
	const sub = query.get( 'view' ) as View | null;
	if ( view === 'overview' && sub && SUB_VIEWS.includes( sub ) ) {
		view = sub;
	}
	const attack = Number( query.get( 'attack' ) );
	return {
		view,
		attackId: view === 'attacks' && Number.isInteger( attack ) && attack > 0 ? attack : null,
		section: view === 'settings' && window.location.hash ? window.location.hash.slice( 1 ) : null,
	};
}

/** Moves WordPress's "current" highlight in the admin menu to the page that matches the view. */
function syncAdminMenu( view: View ) {
	const menu = document.querySelector( '#toplevel_page_brickmoat .wp-submenu' );
	if ( ! menu ) {
		return;
	}
	const slug = slugFor( view );
	menu.querySelectorAll( 'li' ).forEach( ( item ) => {
		const link = item.querySelector( 'a' );
		const target = link ? new URL( link.href, window.location.href ).searchParams.get( 'page' ) : null;
		const on = target === slug;
		item.classList.toggle( 'current', on );
		if ( link ) {
			link.classList.toggle( 'current', on );
			if ( on ) {
				link.setAttribute( 'aria-current', 'page' );
			} else {
				link.removeAttribute( 'aria-current' );
			}
		}
	} );
}

export type Navigate = ( view: View, params?: { attackId?: number | null; section?: string | null } ) => void;

export function useRoute(): { route: Route; go: Navigate; linkProps: ( view: View, params?: { attackId?: number | null; section?: string | null } ) => { href: string; onClick: ( event: React.MouseEvent< HTMLAnchorElement > ) => void } } {
	const [ route, setRoute ] = useState< Route >( readRoute );

	useEffect( () => {
		const onPop = () => setRoute( readRoute() );
		window.addEventListener( 'popstate', onPop );
		return () => window.removeEventListener( 'popstate', onPop );
	}, [] );

	useEffect( () => {
		syncAdminMenu( route.view );
	}, [ route.view ] );

	const go = useCallback< Navigate >( ( view, params ) => {
		window.history.pushState( null, '', urlFor( view, params ) );
		setRoute( readRoute() );
		if ( ! params?.section ) {
			window.scrollTo( { top: 0 } );
		}
	}, [] );

	const linkProps = useCallback(
		( view: View, params?: { attackId?: number | null; section?: string | null } ) => ( {
			href: urlFor( view, params ),
			onClick: ( event: React.MouseEvent< HTMLAnchorElement > ) => {
				// Let the browser handle new-tab clicks and the like.
				if ( event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey ) {
					return;
				}
				event.preventDefault();
				go( view, params );
			},
		} ),
		[ go ]
	);

	return { route, go, linkProps };
}
