// Brickmoat's support chat (Crisp), shown in the bottom-right corner of the Brickmoat screens.
//
// Nothing is loaded from Crisp, and nothing is sent to it, until the administrator presses
// "Chat with support" (WordPress.org's guideline 7, and the readme's "External services"). After
// that press the chat stays available on Brickmoat's screens for the rest of that browser tab's
// session, so a conversation is not lost when the administrator moves between screens. It is never
// loaded on any other admin page or on the shop. If Crisp cannot load here (an ad blocker, a
// strict network), the caller offers Crisp's own chat page in a new tab instead.

const SCRIPT_URL = 'https://client.crisp.chat/l.js';

/** Set once the administrator has opened the chat in this browser tab (sessionStorage). */
const OPENED_KEY = 'brickmoat:chat-opened';

/** Crisp takes only its own named colours; teal is the closest to Brickmoat's green. */
const CHAT_COLOR = 'teal';

/** How long to wait for Crisp's script before offering the chat page instead. */
const LOAD_TIMEOUT = 15_000;

export interface ChatDetails {
	websiteId: string;
	/** The store's address, so support knows which store is asking. */
	siteUrl: string;
	plan: string;
	version: string;
}

type CrispWindow = Window & { $crisp?: unknown[][]; CRISP_WEBSITE_ID?: string };

let loading: Promise< void > | null = null;

export function chatAvailable( details: ChatDetails ): boolean {
	return details.websiteId !== '';
}

/** Adds Crisp's script to the page once. Resolves when it has loaded; rejects if it cannot. */
function load( details: ChatDetails ): Promise< void > {
	if ( loading ) {
		return loading;
	}
	const w = window as CrispWindow;
	const queue: unknown[][] = [];
	queue.push( [ 'config', 'color:theme', [ CHAT_COLOR ] ] );
	queue.push( [ 'set', 'session:segments', [ [ 'woocommerce' ] ] ] );
	const data = (
		[
			[ 'platform', 'WooCommerce' ],
			[ 'site_url', details.siteUrl ],
			[ 'plan', details.plan ],
			[ 'plugin_version', details.version ],
		] as [ string, string ][]
	 ).filter( ( [ , value ] ) => value !== '' );
	queue.push( [ 'set', 'session:data', [ data ] ] );
	w.$crisp = queue;
	w.CRISP_WEBSITE_ID = details.websiteId;

	const script = document.createElement( 'script' );
	const attempt = new Promise< void >( ( resolve, reject ) => {
		const timer = window.setTimeout( () => reject( new Error( 'timeout' ) ), LOAD_TIMEOUT );
		script.onload = () => {
			window.clearTimeout( timer );
			resolve();
		};
		script.onerror = () => {
			window.clearTimeout( timer );
			reject( new Error( 'blocked' ) );
		};
	} );
	script.src = SCRIPT_URL;
	script.async = true;
	document.head.appendChild( script );

	loading = attempt.catch( ( error: unknown ) => {
		// Leave nothing behind, so that pressing the button again starts afresh.
		script.remove();
		delete w.$crisp;
		delete w.CRISP_WEBSITE_ID;
		loading = null;
		throw error;
	} );
	return loading;
}

/**
 * Opens the chat in the corner of the screen, loading it first if this is the first time.
 * Rejects if Crisp could not load, so the caller can offer the chat page instead.
 */
export async function openChat( details: ChatDetails ): Promise< void > {
	await load( details );
	( window as CrispWindow ).$crisp?.push( [ 'do', 'chat:open' ] );
	try {
		window.sessionStorage.setItem( OPENED_KEY, '1' );
	} catch {
		// Without storage the chat simply has to be opened again on the next screen.
	}
}

/** Keeps a chat the administrator already opened in this tab available on the screen they moved to. */
export function resumeChat( details: ChatDetails ): void {
	try {
		if ( ! chatAvailable( details ) || ! window.sessionStorage.getItem( OPENED_KEY ) ) {
			return;
		}
	} catch {
		return;
	}
	load( details ).catch( () => {
		// The button is still there; pressing it shows the chat page link if Crisp stays blocked.
	} );
}
