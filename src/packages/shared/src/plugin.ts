// The plugin's own REST API, used by its admin screens:
//   /wp-json/brickmoat/v1/*   (every route needs the `manage_woocommerce` capability)
// The PHP in apps/wp-plugin/includes returns exactly these shapes (camelCase JSON), and the
// React admin in apps/wp-plugin/src/admin reads them. Times are ISO 8601 strings in UTC.

export type Decision = 'allow' | 'challenge' | 'block';
export type Mode = 'normal' | 'lockdown';

/** Days of event history the plugin keeps on the site. */
export type HistoryDays = 7 | 30 | 90;
export type ProtectionLevel = 'relaxed' | 'balanced' | 'strict';
export type DateRange = '24h' | '7d' | '30d';

/** Which payment route an attempt came through. */
export type RouteId = 'checkout_classic' | 'checkout_block' | 'order_pay' | 'add_payment_method' | 'gateway_ajax';

/** How much a noticed sign counts, strongest first. Drives its colour in the event log. */
export type SignalStrength = 'certain' | 'strong' | 'sign' | 'weak' | 'normal' | 'trusted';

/** One thing Brickmoat noticed about an attempt. `label` is plain English, already translated. */
export interface Signal {
  /** Stable machine name, e.g. "no_token", "velocity_ip_declines", "network_listed". */
  code: string;
  label: string;
  strength: SignalStrength;
  /** Risk points this added (negative for trust). 0 for informational signs. */
  points: number;
}

export type LicencePlan = 'free' | 'pro' | 'agency';
/** `expired` covers cancelled and refunded too: Pro features are off, free protection stays on. */
export type LicenceStatus = 'none' | 'active' | 'trialing' | 'expired' | 'invalid' | 'unreachable';

export interface LicenceState {
  plan: LicencePlan;
  status: LicenceStatus;
  /** True when Pro features are in force right now. */
  proActive: boolean;
  /** e.g. "BM-7F3K-····-····". Empty when no key is saved. The full key is never sent to the browser. */
  keyMasked: string;
  renewsAt: string | null;
  expiredAt: string | null;
  /** Last time the licence was checked with the Brickmoat service. */
  checkedAt: string | null;
  /** Plain-English problem to show under the key field, or ''. */
  message: string;
}

export interface LockdownState {
  on: boolean;
  /** Why it is on: the store's own numbers spiked (auto), or an administrator pressed "Start lockdown" in WordPress (manual). Nothing outside the site can switch it on or off. */
  reason: 'auto' | 'manual' | null;
  since: string | null;
  /** When a manual lockdown ends by itself (24 hours). Null for automatic ones, which end after 60 quiet minutes. */
  until: string | null;
  attackId: number | null;
}

export interface NetworkState {
  /** on: Pro and syncing. off_free: no licence. off_expired: licence ended. error: licence fine but the last sync failed. */
  state: 'on' | 'off_free' | 'off_expired' | 'error';
  updatedAt: string | null;
  /** Attempts stopped today because the visitor was on the shared list. */
  blockedToday: number;
  /** Entries currently held locally. */
  entries: number;
  /**
   * The service reported an attack moving between stores that could reach this one. It is shown as
   * a notice the administrator can dismiss; it changes nothing on the store.
   */
  warning: NetworkWarning | null;
}

export interface NetworkWarning {
  id: string;
  /** Name of the payment method the attack is aimed at, or '' for any. */
  gateway: string;
  since: string;
}

/** GET /state: everything the page chrome needs. Cheap; polled every 30 s. */
export interface PluginState {
  version: string;
  mode: Mode;
  lockdown: LockdownState;
  licence: LicenceState;
  network: NetworkState;
  /** Days of event history kept on the site: the store's own choice, on every plan. */
  historyDays: HistoryDays;
  onboarding: { done: boolean; alertEmailSet: boolean; levelSet: boolean };
  /** Junk orders waiting for cleanup (0 hides the badge). */
  cleanupPending: number;
  /** Ways to pay found on this store, as short labels: "Checkout page", "Stripe card form", "PayPal button", "Saved cards", "Pay-by-link orders". */
  protectedRoutes: string[];
  /** Currency for money figures, e.g. { code: "USD", symbol: "$" }. */
  currency: { code: string; symbol: string };
  /** Site timezone as an IANA name or offset, for showing local times. */
  timezone: string;
  /** `support` is Crisp's own chat page, the fallback when the chat cannot open inside WordPress. */
  urls: { privacyPolicyEdit: string; exportPersonalData: string; erasePersonalData: string; orders: string; upgrade: string; account: string; support: string };
  /**
   * Brickmoat's support chat (Crisp). Nothing loads from it until the administrator presses
   * "Chat with support". `siteUrl` is the store's address, passed to the chat so support knows
   * which store is asking.
   */
  supportChat: { websiteId: string; siteUrl: string };
  /** True when the plugin talks to a development API (shown as a small note). */
  development: boolean;
}

export interface OverviewKpis {
  attempts: number;
  /** Change against the previous period of the same length, as a fraction (0.38 = +38%). Null when there is nothing to compare with. */
  attemptsChange: number | null;
  blocked: number;
  challenged: number;
  /** Challenged attempts that passed the check and went on to pay. */
  challengePassedPaid: number;
  /** blocked × the per-attempt fee below. */
  feesAvoided: number;
  feePerAttempt: number;
}

export interface SeriesPoint {
  /** Start of the bucket. Hourly for 24h, daily for 7d and 30d. */
  t: string;
  allowed: number;
  challenged: number;
  blocked: number;
}

export interface EventRow {
  id: number;
  time: string;
  decision: Decision;
  /** 0–100, shown as "bot chance". */
  score: number;
  /** The top sign, in plain English. */
  reason: string;
  /** Country name, or '' when unknown. */
  country: string;
  countryCode: string;
  route: RouteId;
}

export interface AttackSummary {
  id: number;
  startedAt: string;
  endedAt: string | null;
  trigger: 'declines' | 'decline_rate' | 'blocked_burst' | 'manual';
  detectedInSeconds: number | null;
  attempts: number;
  declined: number;
  blocked: number;
  challenged: number;
  uniqueIps: number;
  uniqueDevices: number;
  junkOrders: number;
  junkCleaned: number;
}

/** GET /overview?range=24h|7d|30d */
export interface Overview {
  range: DateRange;
  kpis: OverviewKpis;
  /** Twelve points per KPI for the small trend lines, each scaled 0–1. */
  sparks: { attempts: number[]; blocked: number[]; challenged: number[]; feesAvoided: number[] };
  series: SeriesPoint[];
  /** Attack windows inside the range, to shade on the chart. */
  attackWindows: Array<{ id: number; start: string; end: string | null }>;
  /** The latest attack inside the range, for the sentence under the chart. Null when there was none. */
  lastAttack: AttackSummary | null;
  recent: EventRow[];
  /** Why attempts were stopped; `share` is the fraction of stopped attempts showing that sign (they overlap). */
  reasons: Array<{ code: string; label: string; share: number }>;
}

/** GET /events?decision=&search=&page=&perPage= */
export interface EventList {
  rows: EventRow[];
  total: number;
  page: number;
  perPage: number;
  counts: { all: number; block: number; challenge: number; allow: number };
}

/** GET /events/{id} */
export interface EventDetail extends EventRow {
  signals: Signal[];
  /** Plain label for the route, e.g. "Checkout page", "Pay-by-link page", "Saved cards page", "PayPal button". */
  routeLabel: string;
  /** Masked for display: last part hidden ("203.0.113.·"). */
  ipMasked: string;
  orderId: number | null;
  orderEditUrl: string | null;
  /** What happened afterwards, when known. */
  outcome: 'paid' | 'declined' | 'blocked' | 'challenge_passed' | 'challenge_failed' | 'unknown';
  attackId: number | null;
  /** Whether "mark as real customer" / "always block" was already used on this visitor. */
  markedReal: boolean;
  alwaysBlocked: boolean;
}

/** POST /events/{id}/mark-real and POST /events/{id}/always-block answer with the updated detail. */

/** GET /attacks */
export interface AttackList {
  active: AttackSummary | null;
  past: AttackSummary[];
}

/** GET /attacks/{id} */
export interface AttackDetail extends AttackSummary {
  lockdownAt: string | null;
  /** Declines per minute from 10 minutes before the start to 20 minutes after it (or until the end). */
  minutes: Array<{ t: string; declines: number; attempts: number }>;
  /** The store's normal declines per minute. */
  baselinePerMinute: number;
  /** What lockdown changed, as sentences. `on` is false for options the merchant has switched off. */
  protections: Array<{ label: string; on: boolean }>;
  sources: Array<{ countryCode: string; country: string; kind: string; attempts: number; share: number }>;
  /**
   * Link to the copy of the report the Brickmoat service hosts, for stores connected to it. Null otherwise
   * or before it is ready. Every store can download its own report from GET /attacks/{id}/report.
   */
  reportUrl: string | null;
  sharedWithNetwork: boolean;
}

/** POST /lockdown { on: boolean } → PluginState */

export interface CleanupOrder {
  id: number;
  number: string;
  createdAt: string;
  total: number;
  /** Plain English: "Stolen card, declined by the bank", "Bot stopped before paying", … */
  reason: string;
  status: 'failed' | 'pending' | 'trash';
  editUrl: string;
}

export interface CleanupJob {
  status: 'idle' | 'running' | 'done';
  batchId: string | null;
  done: number;
  total: number;
  finishedAt: string | null;
  /** True while the last batch can still be restored from Trash. */
  canUndo: boolean;
}

/** GET /cleanup?attackId= (omit for "the last 7 days") */
export interface Cleanup {
  /** The attack these orders belong to, or null for a manual 7-day sweep. */
  attack: AttackSummary | null;
  counts: { junk: number; kept: number; fakeAccounts: number; emailsHeld: number };
  /** First page of junk orders. */
  orders: CleanupOrder[];
  job: CleanupJob;
}

/** POST /cleanup/run { attackId?: number } → Cleanup;  POST /cleanup/undo { batchId } → Cleanup */

export interface FakeAccount {
  userId: number;
  emailMasked: string;
  registeredAt: string;
  reason: string;
}
/** GET /cleanup/accounts → { accounts: FakeAccount[] };  POST /cleanup/accounts/delete { userIds: number[] } → { deleted: number } */

export interface Settings {
  level: ProtectionLevel;
  autoLockdown: boolean;
  challengeGuestsInLockdown: boolean;
  blockUnknownInLockdown: boolean;
  /** Optional minimum order total for guests during lockdown; null = off. */
  guestMinimumInLockdown: number | null;

  allowReturningCustomers: boolean;
  allowStaff: boolean;
  allowEmails: string[];
  /** IPv4/IPv6 addresses or CIDR ranges. */
  allowIps: string[];
  /** Visitors the merchant chose to always block (from the event log). Managed there; listed here read-only with a remove button. */
  blockedVisitors: Array<{ id: number; label: string; addedAt: string }>;

  alertEmails: string[];
  alertOnStart: boolean;
  alertOnEnd: boolean;
  dailyDigest: boolean;
  /** Free: the store posts its alerts straight to Slack. The webhook itself is write-only: send `slackWebhook` to set it, '' to remove it. */
  slackConnected: boolean;

  /** Optional Cloudflare Turnstile for the "I'm human" check. Empty = Brickmoat's built-in checkbox. The secret is write-only. */
  turnstileSiteKey: string;
  turnstileSecretSet: boolean;

  /** Which header to trust for the visitor's address. `auto` uses the direct connection unless the request came through Cloudflare. */
  proxy: 'auto' | 'direct' | 'cloudflare' | 'forwarded';
  /** How long the event log is kept on the site. Free on every plan. */
  historyDays: HistoryDays;

  /** Read-only: the visitor address Brickmoat sees for this request, to check the proxy setting. */
  yourIp: string;
  /** Read-only suggested privacy-policy text for the current plan. */
  privacyText: string;
}

/** POST /settings accepts any subset of these and answers with the full, saved Settings. */
export type SettingsUpdate = Partial<
  Omit<Settings, 'blockedVisitors' | 'slackConnected' | 'turnstileSecretSet' | 'yourIp' | 'privacyText'>
> & {
  slackWebhook?: string;
  turnstileSecret?: string;
  removeBlockedVisitor?: number;
};

/** POST /licence { key } (activate), DELETE /licence (deactivate), POST /licence/refresh → PluginState */
/** POST /onboarding { alertEmail?: string; level?: ProtectionLevel; done?: boolean } → PluginState */

/** An error answer from any route: HTTP 4xx/5xx with this body (WordPress's standard shape). */
export interface PluginError {
  code: string;
  message: string;
  data?: { status: number };
}
