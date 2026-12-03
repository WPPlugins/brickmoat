// Number, money and time formatting shared by every screen.

export function formatNumber(value: number, locale = 'en-US'): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(Math.round(value));
}

export function formatMoney(value: number, currency = 'USD', locale = 'en-US', digits = 0): string {
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency, minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value);
  } catch {
    return `${currency} ${value.toFixed(digits)}`;
  }
}

/** 0.384 → "+38%", -0.1 → "−10%". */
export function formatChange(fraction: number): string {
  const pct = Math.round(Math.abs(fraction) * 100);
  return `${fraction < 0 ? '−' : '+'}${pct}%`;
}

export function formatPercent(fraction: number): string {
  return `${Math.round(fraction * 100)}%`;
}

function parts(iso: string, options: Intl.DateTimeFormatOptions, timeZone?: string, locale = 'en-US'): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  try {
    return new Intl.DateTimeFormat(locale, { ...options, timeZone }).format(date);
  } catch {
    return new Intl.DateTimeFormat(locale, options).format(date);
  }
}

/** "14:32" */
export function formatTime(iso: string, timeZone?: string): string {
  return parts(iso, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }, timeZone);
}

/** "Jan 21" */
export function formatDay(iso: string, timeZone?: string): string {
  return parts(iso, { month: 'short', day: 'numeric' }, timeZone);
}

/** "Jan 21, 2027" */
export function formatDate(iso: string, timeZone?: string): string {
  return parts(iso, { month: 'short', day: 'numeric', year: 'numeric' }, timeZone);
}

/** "Jan 21, 14:32" */
export function formatDateTime(iso: string, timeZone?: string): string {
  return `${formatDay(iso, timeZone)}, ${formatTime(iso, timeZone)}`;
}

/** 46 → "46 s", 190 → "3 min", 5400 → "1 h 30 min" */
export function formatDuration(seconds: number): string {
  if (seconds < 90) return `${Math.max(0, Math.round(seconds))} s`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}

/** Seconds as a running clock: "00:23:14". */
export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
}

/** "2 minutes ago", "just now", "3 hours ago", "Jan 21". */
export function formatAgo(iso: string, now: number = Date.now()): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const seconds = Math.max(0, Math.round((now - then) / 1000));
  if (seconds < 45) return 'just now';
  if (seconds < 90) return '1 minute ago';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} minutes ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return hours === 1 ? '1 hour ago' : `${hours} hours ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return days === 1 ? 'yesterday' : `${days} days ago`;
  return formatDay(iso);
}
