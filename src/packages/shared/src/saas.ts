// The Brickmoat service API that the WordPress plugin calls (server to server):
//   https://woo.brickmoat.com/api/v1/*
//
// Every route except /health and /webhooks/* needs these two request headers:
//   X-BM-Licence: the licence key            X-BM-Site: the store's home URL
// A missing, unknown, expired or wrong-site licence is answered with ApiError and
// 401 (no/unknown key), 402 (expired, cancelled, refunded) or 403 (key not valid for this site).
// The plugin treats every failure as "Pro is off" and carries on: it never blocks checkout
// because this API is slow or down.
//
// Every call is made by the plugin. The service has no way to call a store, and no answer on
// this API can change a store's settings or mode, run a cleanup, or do anything else on the
// site: answers carry information only (the state of the licence, the shared list, report links).
// JSON is camelCase. Times are ISO 8601 strings in UTC.

export const HEADER_LICENCE = 'x-bm-licence';
export const HEADER_SITE = 'x-bm-site';

export type ApiErrorCode =
  | 'licence_missing'
  | 'licence_unknown'
  | 'licence_expired'
  | 'licence_wrong_site'
  | 'site_limit_reached'
  | 'bad_request'
  | 'rate_limited'
  | 'not_found'
  | 'server_error';

export interface ApiError {
  error: { code: ApiErrorCode; message: string };
}

export type Plan = 'pro' | 'agency';
export type LicenceServerStatus = 'active' | 'trialing' | 'expired' | 'cancelled' | 'refunded';

export interface LicenceInfo {
  plan: Plan;
  status: LicenceServerStatus;
  /** True for active and trialing. */
  proActive: boolean;
  /** When the current period (or trial) ends. */
  renewsAt: string | null;
  /** When it stopped being active, for expired/cancelled/refunded. */
  endedAt: string | null;
  siteLimit: number;
  sitesUsed: number;
  /** Days of history this plan keeps. */
  historyDays: number;
}

/**
 * POST /licence/activate   (no body)
 * Binds the site in X-BM-Site to the licence if a seat is free (idempotent for a site already bound).
 * → { licence: LicenceInfo }    403 site_limit_reached when all seats are used by other sites.
 *
 * POST /licence/deactivate (no body) → { ok: true }   frees the seat.
 * GET  /licence → { licence: LicenceInfo }
 */
export interface LicenceResponse {
  licence: LicenceInfo;
}

export type ReportedEventType =
  /** Brickmoat stopped the attempt. */
  | 'block'
  /** The gateway declined the card (or the attempt never completed). */
  | 'decline'
  /** The visitor was challenged and did not pass. */
  | 'challenge_failed'
  /** The attempt was paid. Sent only for identities reported before, so good behaviour can clear them. */
  | 'paid'
  /** The merchant marked this visitor as a real customer. */
  | 'cleared';

export type ReportedRoute = 'checkout_classic' | 'checkout_block' | 'order_pay' | 'add_payment_method' | 'gateway_ajax';

/** One thing a store saw. Never contains card data. Ordinary, unsuspicious shoppers are never reported. */
export interface ReportedEvent {
  type: ReportedEventType;
  at: string;
  ip: string;
  /** /24 for IPv4 ("203.0.113.0/24"), /48 for IPv6. */
  ipPrefix: string;
  asn?: number | null;
  /** SHA-256 hex of the plugin's device fingerprint. */
  deviceHash?: string | null;
  /** Normalised email (lowercase, +tag removed, dots removed for Gmail). The server stores only HMAC(server_secret, email) and discards this. */
  email?: string | null;
  /** Gateway id, e.g. "stripe", "ppcp-gateway". */
  gateway?: string | null;
  route: ReportedRoute;
  /** Basket total in the store currency's major unit, and the ISO currency code. */
  basketTotal?: number | null;
  currency?: string | null;
  itemCount?: number | null;
  /** Top reason codes behind a block. */
  reasons?: string[];
}

/** POST /events { events: ReportedEvent[] }  (1–200 per call) */
export interface EventsRequest {
  events: ReportedEvent[];
}
export interface EventsResponse {
  accepted: number;
  rejected: number;
}

export type ListedType = 'ip' | 'prefix' | 'device';

export interface BlocklistEntry {
  type: ListedType;
  /** IP address, CIDR prefix, or device hash. */
  value: string;
  /** 0–100; the plugin adds risk in proportion. */
  score: number;
  expiresAt: string;
}

/**
 * A coordinated attack seen across stores. The plugin shows a matching store's administrator a
 * notice (and an email, if they asked for attack alerts). It changes nothing on the store.
 */
export interface Campaign {
  id: string;
  route: ReportedRoute;
  gateway: string | null;
  startedAt: string;
  /** Stores hit so far. */
  stores: number;
}

/**
 * GET /blocklist?since=<etag>
 * Without `since` (or with one the server no longer has) the whole list comes back and `full` is true:
 * the plugin replaces its local table. Otherwise only the changes since that etag.
 * 304 with an empty body when nothing changed. Emails are never in this list: see /email-check.
 */
export interface BlocklistResponse {
  etag: string;
  full: boolean;
  add: BlocklistEntry[];
  remove: Array<{ type: ListedType; value: string }>;
  campaigns: Campaign[];
}

/** POST /email-check { email }  (normalised email; the server answers within 300 ms or the plugin gives up and allows) */
export interface EmailCheckRequest {
  email: string;
}
export interface EmailCheckResponse {
  listed: boolean;
  score: number;
}

/** POST /checkin: sent every 5 minutes by each licensed store. It is what the online dashboard shows. */
export interface CheckinRequest {
  pluginVersion: string;
  wcVersion: string;
  wpVersion: string;
  storeName: string;
  /** Address of the plugin's screen in the store's WordPress dashboard, for the "Open in WordPress" link. */
  adminUrl: string;
  mode: 'normal' | 'lockdown';
  lockdownReason: 'auto' | 'manual' | null;
  /** Last 24 hours. */
  totals: { attempts: number; allowed: number; challenged: number; blocked: number; declined: number };
  /** Attack in progress, if any (the store's local attack id and when it began). */
  openAttack: { localId: number; startedAt: string } | null;
  pendingCleanup: number;
  /** Shown on the dashboard, read-only. They can only be changed on the plugin's Settings screen in WordPress. */
  settings: { level: 'relaxed' | 'balanced' | 'strict'; autoLockdown: boolean; challengeGuestsInLockdown: boolean; blockUnknownInLockdown: boolean };
}
/** The plugin reads `licence` and nothing else. */
export interface CheckinResponse {
  licence: LicenceInfo;
  /** Which of the service's own alert channels are set up for this store. */
  alerts: { slack: boolean; discord: boolean; sms: boolean; email: boolean };
}

/** Numbers for one attack, sent when it starts (endedAt null) and again when it ends. Idempotent per (site, localId). */
export interface AttackReport {
  localId: number;
  startedAt: string;
  endedAt: string | null;
  trigger: 'declines' | 'decline_rate' | 'blocked_burst' | 'manual';
  detectedInSeconds: number | null;
  /** Seconds from detection to lockdown being on. */
  lockdownInSeconds: number | null;
  attempts: number;
  declined: number;
  blocked: number;
  challenged: number;
  uniqueIps: number;
  uniqueDevices: number;
  topCountries: Array<{ countryCode: string; attempts: number }>;
  topNetworks: Array<{ asn: number | null; name: string; attempts: number }>;
  /** Protections that were switched on, as plain sentences. */
  protections: string[];
  junkOrders: number;
  junkCleaned: number;
  gateway: string | null;
  currency: string | null;
}
/** POST /attacks  body: AttackReport. Sends the "attack started" / "attack ended" alerts and, when ended, builds the report. */
export interface AttackResponse {
  /** Public, unguessable link to the payment-provider report page; add "/pdf" for the PDF. Null until the attack has ended. */
  reportUrl: string | null;
}

/** GET /history?days=90: one row per UTC day, oldest first. */
export interface HistoryDay {
  day: string;
  attempts: number;
  allowed: number;
  challenged: number;
  blocked: number;
  declined: number;
  attacks: number;
}
export interface HistoryResponse {
  days: HistoryDay[];
}

/**
 * PUT /alerts: where Pro alerts go. Write-only secrets: an empty string removes the channel,
 * leaving a field out keeps it.
 */
export interface AlertSettingsUpdate {
  emails?: string[];
  slackWebhook?: string;
  discordWebhook?: string;
  smsNumbers?: string[];
  onStart?: boolean;
  onEnd?: boolean;
  onCampaign?: boolean;
}
export interface AlertSettings {
  emails: string[];
  slackConnected: boolean;
  discordConnected: boolean;
  smsNumbers: string[];
  onStart: boolean;
  onEnd: boolean;
  onCampaign: boolean;
}
/** GET /alerts → AlertSettings;  PUT /alerts → AlertSettings;  POST /alerts/test { channel } → { ok: boolean; message: string } */
