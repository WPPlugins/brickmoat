// Types for the Brickmoat for WooCommerce API (https://woo.brickmoat.com/api/v1).
// The WordPress plugin is the API's only client; its PHP mirrors these shapes.

export const API_VERSION = 'v1' as const;
export const API_PREFIX = '/api/v1' as const;
export const SERVICE_NAME = 'brickmoat-woocommerce' as const;
export const PRODUCTION_API_BASE = 'https://woo.brickmoat.com/api/v1' as const;

/** Whether the API can reach its database. */
export type DatabaseStatus = 'ok' | 'unreachable' | 'not_configured';

/** GET /api/v1/health */
export interface HealthResponse {
  ok: boolean;
  service: typeof SERVICE_NAME;
  apiVersion: typeof API_VERSION;
  /** Version of the web app that answered. */
  version: string;
  /** When the answer was made, ISO 8601. */
  time: string;
  database: DatabaseStatus;
}

const DATABASE_STATUSES: readonly string[] = ['ok', 'unreachable', 'not_configured'];

export function isHealthResponse(value: unknown): value is HealthResponse {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.ok === 'boolean' &&
    v.service === SERVICE_NAME &&
    v.apiVersion === API_VERSION &&
    typeof v.version === 'string' &&
    typeof v.time === 'string' &&
    !Number.isNaN(Date.parse(v.time)) &&
    typeof v.database === 'string' &&
    DATABASE_STATUSES.includes(v.database)
  );
}

export * from './plugin';
export * from './saas';
