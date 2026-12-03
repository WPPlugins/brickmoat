/**
 * Sample data for looking at the screens without a store behind them.
 * Add ?bm_demo=1 to any Brickmoat admin address. Nothing is read from or written to the
 * store in this mode, and a "Sample data" note is shown on every screen.
 * Extra switches: &bm_plan=free|pro|expired, &bm_lock=1, &bm_warn=1 (the notice about an attack on
 * other stores), &bm_new=1 (a store with no data yet).
 */
import type {
	AttackDetail,
	AttackList,
	AttackSummary,
	Cleanup,
	Decision,
	EventDetail,
	EventList,
	EventRow,
	FakeAccount,
	Overview,
	PluginState,
	Settings,
	Signal,
} from '@brickmoat/shared';

const params = () => new URLSearchParams( window.location.search );

export function mockEnabled(): boolean {
	return params().get( 'bm_demo' ) === '1';
}

const HOUR = 3_600_000;
const MINUTE = 60_000;
const iso = ( ms: number ) => new Date( ms ).toISOString();
/** Today at a given local hour and minute. */
function at( hours: number, minutes = 0 ): number {
	const date = new Date();
	date.setHours( hours, minutes, 0, 0 );
	return date.getTime();
}

let locked = params().get( 'bm_lock' ) === '1';
let warned = params().get( 'bm_warn' ) === '1';
let cleanupState: 'idle' | 'running' | 'done' = 'idle';
let cleanupDone = 0;
let onboardingDone = params().get( 'bm_new' ) !== '1';

function plan(): 'free' | 'pro' | 'expired' {
	const value = params().get( 'bm_plan' );
	return value === 'free' || value === 'expired' ? value : 'pro';
}

const attackStart = () => at( 2, 10 );
const attackEnd = () => at( 3, 40 );

function attack(): AttackSummary {
	return {
		id: 7,
		startedAt: iso( attackStart() ),
		endedAt: locked ? null : iso( attackEnd() ),
		trigger: 'declines',
		detectedInSeconds: 46,
		attempts: 4120,
		declined: 212,
		blocked: 3908,
		challenged: 96,
		uniqueIps: 1316,
		uniqueDevices: 41,
		junkOrders: 412,
		junkCleaned: cleanupState === 'done' ? 412 : 0,
	};
}

function state(): PluginState {
	const p = plan();
	return {
		version: window.brickmoatAdmin?.version ?? '0.1.0',
		mode: locked ? 'lockdown' : 'normal',
		lockdown: { on: locked, reason: locked ? 'auto' : null, since: locked ? iso( attackStart() + 46_000 ) : null, until: null, attackId: locked ? 7 : null },
		licence: {
			plan: p === 'free' ? 'free' : 'pro',
			status: p === 'free' ? 'none' : p === 'pro' ? 'active' : 'expired',
			proActive: p === 'pro',
			keyMasked: p === 'free' ? '' : 'BM-7F3K-····-····',
			renewsAt: p === 'pro' ? iso( Date.now() + 30 * 24 * HOUR ) : null,
			expiredAt: p === 'expired' ? iso( Date.now() - 5 * 24 * HOUR ) : null,
			checkedAt: iso( Date.now() - 2 * MINUTE ),
			message: '',
		},
		network: {
			state: p === 'pro' ? 'on' : p === 'free' ? 'off_free' : 'off_expired',
			updatedAt: p === 'pro' ? iso( Date.now() - 2 * MINUTE ) : null,
			blockedToday: p === 'pro' ? 38 : 0,
			entries: p === 'pro' ? 1840 : 0,
			warning: warned && p === 'pro' && ! locked ? { id: 'sample', gateway: 'Credit / Debit Card', since: iso( Date.now() - 12 * MINUTE ) } : null,
		},
		historyDays: 30,
		onboarding: { done: onboardingDone, alertEmailSet: onboardingDone, levelSet: onboardingDone },
		cleanupPending: cleanupState === 'done' || ! onboardingDone ? 0 : 412,
		protectedRoutes: [ 'Checkout page', 'Stripe card form', 'PayPal button', 'Saved cards', 'Pay-by-link orders' ],
		currency: { code: 'USD', symbol: '$' },
		timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
		urls: { privacyPolicyEdit: '#', exportPersonalData: '#', erasePersonalData: '#', orders: '#', upgrade: 'https://brickmoat.com/woocommerce', account: 'https://woo.brickmoat.com', support: 'https://go.crisp.chat/chat/embed/?website_id=d95a4503-95df-4269-bd8e-abdce9051df5' },
		// Sample screens never load the chat; the footer shows the plain link instead.
		supportChat: { websiteId: '', siteUrl: 'https://example.com' },
		development: false,
	};
}

const SIGNALS: Array< { decision: Decision; score: number; country: [ string, string ]; route: EventRow[ 'route' ]; routeLabel: string; signals: Signal[] } > = [
	{ decision: 'block', score: 95, country: [ 'NL', 'Netherlands' ], route: 'checkout_block', routeLabel: 'Checkout page', signals: [ { code: 'no_token', label: 'Skipped your shop and went straight to payment', strength: 'strong', points: 50 }, { code: 'origin_unknown', label: 'Came from an unknown source', strength: 'strong', points: 30 }, { code: 'hosting_ip', label: 'Sent from a rented server, not a home or phone', strength: 'sign', points: 20 } ] },
	{ decision: 'allow', score: 4, country: [ 'GB', 'United Kingdom' ], route: 'checkout_block', routeLabel: 'Checkout page', signals: [ { code: 'returning_customer', label: 'Has bought from you before', strength: 'trusted', points: -30 }, { code: 'browsed', label: 'Browsed your shop normally', strength: 'normal', points: 0 }, { code: 'country_match', label: 'Lives in the billing country', strength: 'normal', points: 0 } ] },
	{ decision: 'challenge', score: 40, country: [ 'US', 'United States' ], route: 'checkout_classic', routeLabel: 'Checkout page', signals: [ { code: 'hosting_ip', label: 'Hid their real location', strength: 'sign', points: 20 }, { code: 'fast_submit', label: 'Filled in checkout in 3 seconds', strength: 'sign', points: 20 }, { code: 'guest', label: 'Checking out as a guest', strength: 'normal', points: 0 } ] },
	{ decision: 'block', score: 85, country: [ 'DE', 'Germany' ], route: 'order_pay', routeLabel: 'Pay-by-link page', signals: [ { code: 'network_listed', label: 'Caught attacking other stores', strength: 'strong', points: 40 }, { code: 'headless', label: 'Automated software, not a person', strength: 'strong', points: 30 }, { code: 'cheap_basket', label: 'Only bought one $1 item', strength: 'sign', points: 15 } ] },
	{ decision: 'allow', score: 12, country: [ 'ES', 'Spain' ], route: 'checkout_block', routeLabel: 'Checkout page', signals: [ { code: 'country_mismatch', label: 'Abroad, billing address at home', strength: 'weak', points: 10 }, { code: 'browsed', label: 'Browsed your shop normally', strength: 'normal', points: 0 }, { code: 'normal_basket', label: 'Normal basket', strength: 'normal', points: 0 } ] },
	{ decision: 'block', score: 70, country: [ 'NL', 'Netherlands' ], route: 'add_payment_method', routeLabel: 'Saved cards page', signals: [ { code: 'velocity_ip_declines', label: '3 cards failed in 10 minutes', strength: 'strong', points: 0 }, { code: 'hosting_ip', label: 'Sent from a rented server, not a home or phone', strength: 'sign', points: 20 }, { code: 'disposable_email', label: 'Throwaway email address', strength: 'sign', points: 15 } ] },
	{ decision: 'allow', score: 0, country: [ 'US', 'United States' ], route: 'checkout_block', routeLabel: 'Checkout page', signals: [ { code: 'returning_customer', label: 'Returning customer with past orders', strength: 'trusted', points: -30 }, { code: 'old_account', label: 'Account is 2 years old', strength: 'trusted', points: -20 }, { code: 'browsed', label: 'Browsed your shop normally', strength: 'normal', points: 0 } ] },
	{ decision: 'challenge', score: 45, country: [ 'RU', 'Russia' ], route: 'checkout_classic', routeLabel: 'Checkout page', signals: [ { code: 'many_emails', label: 'Same person tried 4 different emails', strength: 'sign', points: 25 }, { code: 'hosting_ip', label: 'Hid their real location', strength: 'sign', points: 20 }, { code: 'guest', label: 'Checking out as a guest', strength: 'normal', points: 0 } ] },
	{ decision: 'block', score: 100, country: [ 'NL', 'Netherlands' ], route: 'gateway_ajax', routeLabel: 'PayPal button', signals: [ { code: 'honeypot', label: 'Fell for a hidden bot trap', strength: 'certain', points: 100 }, { code: 'no_token', label: 'Skipped your shop and went straight to payment', strength: 'strong', points: 50 }, { code: 'headless', label: 'Automated software, not a person', strength: 'strong', points: 30 } ] },
	{ decision: 'allow', score: 15, country: [ 'IE', 'Ireland' ], route: 'checkout_block', routeLabel: 'Checkout page', signals: [ { code: 'recent_decline', label: 'A card failed for this email yesterday', strength: 'weak', points: 15 }, { code: 'browsed', label: 'Browsed your shop normally', strength: 'normal', points: 0 }, { code: 'normal_basket', label: 'Normal basket', strength: 'normal', points: 0 } ] },
];

function events(): EventDetail[] {
	const now = Date.now();
	const rows: EventDetail[] = [];
	for ( let index = 0; index < 60; index++ ) {
		const sample = SIGNALS[ index % SIGNALS.length ]!;
		rows.push( {
			id: 9000 - index,
			time: iso( now - index * 37_000 - 20_000 ),
			decision: sample.decision,
			score: sample.score,
			reason: sample.signals[ 0 ]!.label,
			country: sample.country[ 1 ],
			countryCode: sample.country[ 0 ],
			route: sample.route,
			signals: sample.signals,
			routeLabel: sample.routeLabel,
			ipMasked: `203.0.${ 113 + ( index % 3 ) }.·`,
			orderId: sample.decision === 'allow' ? 48300 - index : null,
			orderEditUrl: sample.decision === 'allow' ? '#' : null,
			outcome: sample.decision === 'allow' ? 'paid' : sample.decision === 'block' ? 'blocked' : index % 5 === 2 ? 'challenge_failed' : 'challenge_passed',
			attackId: null,
			markedReal: false,
			alwaysBlocked: false,
		} );
	}
	return rows;
}

function overview( range: Overview[ 'range' ] ): Overview {
	if ( ! onboardingDone ) {
		return {
			range,
			kpis: { attempts: 0, attemptsChange: null, blocked: 0, challenged: 0, challengePassedPaid: 0, feesAvoided: 0, feePerAttempt: 0.3 },
			sparks: { attempts: [], blocked: [], challenged: [], feesAvoided: [] },
			series: [],
			attackWindows: [],
			lastAttack: null,
			recent: [],
			reasons: [],
		};
	}
	const allowed = [ 28, 20, 14, 12, 16, 16, 14, 19, 32, 50, 64, 72, 68, 60, 56, 62, 70, 78, 74, 66, 58, 46, 38, 34 ];
	const blocked = [ 2, 1, 166, 188, 44, 2, 0, 1, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2 ];
	const checked = [ 1, 1, 22, 31, 9, 2, 1, 1, 2, 2, 3, 2, 2, 2, 2, 2, 2, 2, 2, 1, 1, 1, 1, 1 ];
	const midnight = at( 0 );
	const hourly = allowed.map( ( value, hour ) => ( { t: iso( midnight + hour * HOUR ), allowed: value, challenged: checked[ hour ]!, blocked: blocked[ hour ]! } ) );
	let series = hourly;
	let scale = 1;
	if ( range !== '24h' ) {
		const days = range === '7d' ? 7 : 30;
		scale = days * 0.8;
		series = Array.from( { length: days }, ( _, index ) => {
			const last = index === days - 1;
			const wobble = 0.8 + ( ( index * 37 ) % 40 ) / 100;
			return {
				t: iso( midnight - ( days - 1 - index ) * 24 * HOUR ),
				allowed: Math.round( 1070 * wobble ),
				challenged: last ? 96 : Math.round( 8 * wobble ),
				blocked: last ? 436 : Math.round( 5 * wobble ),
			};
		} );
	}
	return {
		range,
		kpis: { attempts: Math.round( 1503 * scale ), attemptsChange: 0.38, blocked: 436, challenged: 96, challengePassedPaid: 81, feesAvoided: 130.8, feePerAttempt: 0.3 },
		sparks: {
			attempts: [ 0.2, 0.22, 0.9, 1, 0.3, 0.2, 0.22, 0.25, 0.3, 0.28, 0.3, 0.32 ],
			blocked: [ 0.02, 0.02, 0.95, 1, 0.1, 0.02, 0.02, 0.03, 0.02, 0.03, 0.02, 0.03 ],
			challenged: [ 0.2, 0.3, 0.6, 0.8, 0.3, 0.2, 0.25, 0.2, 0.3, 0.2, 0.25, 0.2 ],
			feesAvoided: [ 0.1, 0.12, 0.4, 0.7, 0.75, 0.76, 0.78, 0.8, 0.82, 0.85, 0.88, 0.9 ],
		},
		series,
		attackWindows: [ { id: 7, start: iso( attackStart() ), end: locked ? null : iso( attackEnd() ) } ],
		lastAttack: { ...attack(), blocked: 398 },
		recent: events().slice( 0, 6 ),
		reasons: [
			{ code: 'no_token', label: 'Skipped your shop and went straight to payment', share: 0.64 },
			{ code: 'headless', label: 'Automated software, not a person', share: 0.48 },
			{ code: 'hosting_ip', label: 'Sent from a rented server or hidden location', share: 0.41 },
			{ code: 'velocity', label: 'Too many failed cards', share: 0.33 },
			{ code: 'network_listed', label: 'Caught attacking other stores', share: 0.22 },
		],
	};
}

function attackDetail(): AttackDetail {
	const declines = [ 2, 1, 2, 3, 2, 1, 2, 3, 2, 2, 38, 64, 52, 30, 18, 12, 9, 8, 7, 6, 6, 5, 5, 4, 4, 3, 3, 3, 2, 2, 2 ];
	const start = attackStart() - 10 * MINUTE;
	return {
		...attack(),
		lockdownAt: iso( attackStart() + 46_000 ),
		minutes: declines.map( ( value, index ) => ( { t: iso( start + index * MINUTE ), declines: value, attempts: value * 4 + 6 } ) ),
		baselinePerMinute: 2.5,
		protections: [
			{ label: 'Anyone who skips your shop and goes straight to payment is stopped', on: true },
			{ label: 'Guest shoppers answer a quick “I’m human” question', on: true },
			{ label: 'Anything even a little suspicious is stopped', on: true },
			{ label: 'Payments from unknown sources are stopped', on: true },
			{ label: 'Failed-order emails paused; you get one summary instead', on: true },
			{ label: 'We noted the attack times so the junk orders can be cleaned up', on: true },
		],
		sources: [
			{ countryCode: 'NL', country: 'Netherlands', kind: 'Rented servers', attempts: 1820, share: 0.44 },
			{ countryCode: 'US', country: 'United States', kind: 'Borrowed home connections', attempts: 1104, share: 0.27 },
			{ countryCode: 'DE', country: 'Germany', kind: 'Anonymous network', attempts: 610, share: 0.15 },
			{ countryCode: 'SG', country: 'Singapore', kind: 'Rented servers', attempts: 402, share: 0.1 },
		],
		reportUrl: plan() === 'pro' && ! locked ? 'https://woo.brickmoat.com/r/sample' : null,
		sharedWithNetwork: plan() === 'pro',
	};
}

function cleanup(): Cleanup {
	const total = 412;
	const source: Array< [ number, string, number, string, 'failed' | 'pending' ] > = [
		[ 48213, '02:10', 1.0, 'Stolen card, declined by the bank', 'failed' ],
		[ 48214, '02:10', 1.0, 'Stolen card, declined by the bank', 'failed' ],
		[ 48219, '02:11', 1.49, 'Bot stopped before paying', 'pending' ],
		[ 48226, '02:11', 1.0, 'Same bot, different email', 'failed' ],
		[ 48231, '02:11', 0.99, 'Stolen card, declined by the bank', 'failed' ],
		[ 48240, '02:12', 1.0, 'Bot stopped before paying', 'pending' ],
		[ 48244, '02:12', 1.0, 'Bot seen on other stores', 'failed' ],
	];
	return {
		attack: attack(),
		counts: { junk: cleanupState === 'done' ? 0 : total, kept: 37, fakeAccounts: 58, emailsHeld: 824 },
		orders: source.map( ( [ id, time, amount, reason, status ], index ) => {
			const [ hours, minutes ] = time.split( ':' ).map( Number ) as [ number, number ];
			return {
				id,
				number: `#${ id }`,
				createdAt: iso( at( hours, minutes ) ),
				total: amount,
				reason,
				status: cleanupDone > index * 58 ? 'trash' : status,
				editUrl: '#',
			};
		} ),
		job: {
			status: cleanupState,
			batchId: cleanupState === 'idle' ? null : 'sample-batch',
			done: cleanupDone,
			total,
			finishedAt: cleanupState === 'done' ? iso( Date.now() ) : null,
			canUndo: cleanupState === 'done',
		},
	};
}

let settings: Settings = {
	level: 'balanced',
	autoLockdown: true,
	challengeGuestsInLockdown: true,
	blockUnknownInLockdown: true,
	guestMinimumInLockdown: null,
	allowReturningCustomers: true,
	allowStaff: true,
	allowEmails: [ 'wholesale@partnerstore.example' ],
	allowIps: [],
	blockedVisitors: [],
	alertEmails: [ 'owner@yourstore.example' ],
	alertOnStart: true,
	alertOnEnd: true,
	dailyDigest: false,
	slackConnected: false,
	turnstileSiteKey: '',
	turnstileSecretSet: false,
	proxy: 'auto',
	historyDays: 30,
	yourIp: '203.0.113.24',
	privacyText: '',
};

function privacyText(): string {
	const pro = plan() === 'pro';
	return `To protect our checkout from fraud, we use Brickmoat. When you place an order, Brickmoat checks your internet address, basic details about your browser and your email address to spot automated attacks. This information is kept for up to 30 days and then deleted.${ pro ? ' If an attempt is identified as fraud, a coded version of these details is shared with Brickmoat to protect other stores.' : '' } Brickmoat never sees or stores your card details.`;
}

const wait = ( ms: number ) => new Promise( ( resolve ) => window.setTimeout( resolve, ms ) );

export async function mockRequest< T >( method: string, path: string, options: { query?: Record< string, unknown >; data?: unknown } = {} ): Promise< T > {
	await wait( 180 );
	const url = new URL( path, 'http://sample.invalid' );
	const route = url.pathname;
	const query = Object.fromEntries( url.searchParams ) as Record< string, string >;
	const body = ( options.data ?? {} ) as Record< string, unknown >;
	const answer = ( value: unknown ) => value as T;

	if ( route === '/state' ) {
		return answer( state() );
	}
	if ( route === '/overview' ) {
		return answer( overview( ( query.range as Overview[ 'range' ] ) || '24h' ) );
	}
	if ( route === '/network/warning/dismiss' ) {
		warned = false;
		return answer( state() );
	}
	if ( route === '/lockdown' ) {
		locked = Boolean( body.on );
		return answer( state() );
	}
	if ( route === '/onboarding' ) {
		if ( body.done ) {
			onboardingDone = true;
		}
		return answer( state() );
	}
	if ( route === '/events' ) {
		const all = onboardingDone ? events() : [];
		const search = ( query.search ?? '' ).toLowerCase();
		const filtered = all.filter( ( row ) => ( ! query.decision || row.decision === query.decision ) && ( ! search || `${ row.country } ${ row.reason } ${ row.routeLabel }`.toLowerCase().includes( search ) ) );
		const perPage = Number( query.perPage ) || 25;
		const page = Number( query.page ) || 1;
		const count = ( decision: Decision ) => all.filter( ( row ) => row.decision === decision ).length;
		const list: EventList = {
			rows: filtered.slice( ( page - 1 ) * perPage, page * perPage ),
			total: filtered.length,
			page,
			perPage,
			counts: { all: all.length, block: count( 'block' ), challenge: count( 'challenge' ), allow: count( 'allow' ) },
		};
		return answer( list );
	}
	const eventMatch = /^\/events\/(\d+)(\/(mark-real|always-block))?$/.exec( route );
	if ( eventMatch ) {
		const found = events().find( ( row ) => row.id === Number( eventMatch[ 1 ] ) ) ?? events()[ 0 ]!;
		return answer( { ...found, markedReal: eventMatch[ 3 ] === 'mark-real', alwaysBlocked: eventMatch[ 3 ] === 'always-block' } satisfies EventDetail );
	}
	if ( route === '/attacks' ) {
		const list: AttackList = onboardingDone
			? {
					active: locked ? attack() : null,
					past: [
						...( locked ? [] : [ attack() ] ),
						{ ...attack(), id: 6, startedAt: iso( attackStart() - 9 * 24 * HOUR ), endedAt: iso( attackEnd() - 9 * 24 * HOUR ), attempts: 890, declined: 44, blocked: 821, challenged: 12, uniqueIps: 302, uniqueDevices: 9, junkOrders: 61, junkCleaned: 61, detectedInSeconds: 71 },
					],
			  }
			: { active: null, past: [] };
		return answer( list );
	}
	if ( /^\/attacks\/\d+$/.test( route ) ) {
		return answer( attackDetail() );
	}
	if ( route === '/cleanup' ) {
		return answer( cleanup() );
	}
	if ( route === '/cleanup/run' ) {
		cleanupState = 'running';
		cleanupDone = 0;
		const timer = window.setInterval( () => {
			cleanupDone = Math.min( 412, cleanupDone + 46 );
			if ( cleanupDone >= 412 ) {
				cleanupState = 'done';
				window.clearInterval( timer );
			}
		}, 500 );
		return answer( cleanup() );
	}
	if ( route === '/cleanup/undo' ) {
		cleanupState = 'idle';
		cleanupDone = 0;
		return answer( cleanup() );
	}
	if ( route === '/cleanup/accounts' ) {
		const accounts: FakeAccount[] = Array.from( { length: 8 }, ( _, index ) => ( {
			userId: 700 + index,
			emailMasked: `j${ '·'.repeat( 4 ) }${ index }@mail${ index % 3 }.example`,
			registeredAt: iso( attackStart() + index * 40_000 ),
			reason: index % 2 ? 'Registered during the attack, never paid' : 'Throwaway email, registered during the attack',
		} ) );
		return answer( { accounts } );
	}
	if ( route === '/cleanup/accounts/delete' ) {
		return answer( { deleted: Array.isArray( body.userIds ) ? body.userIds.length : 0 } );
	}
	if ( route === '/settings' ) {
		if ( method === 'POST' ) {
			const { slackWebhook, turnstileSecret, removeBlockedVisitor, ...rest } = body as Record< string, unknown >;
			settings = { ...settings, ...( rest as Partial< Settings > ) };
			if ( typeof slackWebhook === 'string' ) {
				settings.slackConnected = slackWebhook !== '';
			}
			if ( typeof turnstileSecret === 'string' ) {
				settings.turnstileSecretSet = turnstileSecret !== '';
			}
			void removeBlockedVisitor;
		}
		return answer( { ...settings, privacyText: privacyText() } );
	}
	if ( route.startsWith( '/licence' ) ) {
		return answer( state() );
	}
	throw new Error( `No sample data for ${ method } ${ route }` );
}
