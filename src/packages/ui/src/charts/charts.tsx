'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { Area, Bar, BarChart, CartesianGrid, ComposedChart, Line, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatDay, formatNumber, formatTime } from '../lib/format';

const AXIS_TICK = { fontSize: 11, fill: 'var(--bm-chart-axis)', fontFamily: 'inherit' } as const;

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(query.matches);
    const onChange = (event: MediaQueryListEvent) => setReduced(event.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

/** Charts need a measured box, which only exists in the browser; this keeps the space on the server. */
function useMounted(): boolean {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted;
}

function ChartFrame({ summary, height, children }: { summary: string; height: number; children: ReactNode }) {
  const mounted = useMounted();
  return (
    <div role="img" aria-label={summary} style={{ height }} className="w-full [&_.recharts-surface]:outline-none">
      {mounted ? children : null}
    </div>
  );
}

function TooltipBox({ title, rows }: { title: string; rows: Array<{ label: string; value: string; colour: string }> }) {
  return (
    <div className="rounded-control border border-solid border-line bg-surface px-3 py-2 text-13 text-ink shadow-pop">
      <div className="mb-1 font-semibold">{title}</div>
      {rows.map((row) => (
        <div key={row.label} className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-muted">
            <span aria-hidden className="h-2 w-2 rounded-[2px]" style={{ background: row.colour }} />
            {row.label}
          </span>
          <span className="tabular-nums">{row.value}</span>
        </div>
      ))}
    </div>
  );
}

export interface AttemptsPoint {
  /** Start of the bucket, ISO 8601. */
  t: string;
  allowed: number;
  challenged: number;
  blocked: number;
}

export interface AttemptsChartProps {
  data: AttemptsPoint[];
  /** `hour` labels buckets as 14:00; `day` as Jan 21. */
  bucket: 'hour' | 'day';
  attackWindows?: Array<{ start: string; end: string | null }>;
  timeZone?: string;
  /** A sentence describing the chart, read by screen readers in place of the drawing. */
  summary: string;
  labels?: { allowed?: string; checked?: string; blocked?: string; attack?: string };
  height?: number;
}

/** Checkout attempts over time, stacked: allowed, checked, blocked. Attack periods are shaded. */
export function AttemptsChart({ data, bucket, attackWindows = [], timeZone, summary, labels, height = 240 }: AttemptsChartProps) {
  const reduced = usePrefersReducedMotion();
  const text = { allowed: 'Allowed', checked: 'Checked', blocked: 'Blocked', attack: 'Attack', ...labels };
  const tick = (iso: string) => (bucket === 'hour' ? formatTime(iso, timeZone) : formatDay(iso, timeZone));

  // Each attack window covers the buckets it overlaps.
  const bucketMs = bucket === 'hour' ? 3_600_000 : 86_400_000;
  const shaded = attackWindows
    .map((window) => {
      const start = new Date(window.start).getTime();
      const end = window.end ? new Date(window.end).getTime() : Date.now();
      const inside = data.filter((point) => {
        const from = new Date(point.t).getTime();
        return from + bucketMs > start && from <= end;
      });
      return inside.length ? { x1: inside[0]!.t, x2: inside[inside.length - 1]!.t } : null;
    })
    .filter((area): area is { x1: string; x2: string } => area !== null);

  const interval = data.length > 12 ? Math.ceil(data.length / 6) - 1 : 0;

  return (
    <ChartFrame summary={summary} height={height}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 18, right: 4, bottom: 0, left: 0 }} barCategoryGap="22%">
          <CartesianGrid vertical={false} stroke="var(--bm-chart-grid)" />
          {shaded.map((area, index) => (
            <ReferenceArea
              key={`${area.x1}-${index}`}
              x1={area.x1}
              x2={area.x2}
              fill="var(--bm-attack-tint)"
              fillOpacity={1}
              stroke="none"
              label={{ value: text.attack, position: 'insideTop', fontSize: 11, fontWeight: 600, fill: 'var(--bm-attack)', dy: -14 }}
            />
          ))}
          <XAxis dataKey="t" tickFormatter={tick} tick={AXIS_TICK} tickLine={false} axisLine={false} interval={interval} tickMargin={8} />
          <YAxis allowDecimals={false} tick={AXIS_TICK} tickLine={false} axisLine={false} width={46} tickFormatter={(value: number) => formatNumber(value)} />
          <Tooltip
            cursor={{ fill: 'var(--bm-chip)', fillOpacity: 0.6 }}
            isAnimationActive={false}
            content={({ active, payload, label }) => {
              const point = payload?.[0]?.payload as AttemptsPoint | undefined;
              if (!active || !point) return null;
              return (
                <TooltipBox
                  title={bucket === 'hour' ? `${formatDay(String(label), timeZone)}, ${formatTime(String(label), timeZone)}` : formatDay(String(label), timeZone)}
                  rows={[
                    { label: text.allowed, value: formatNumber(point.allowed), colour: 'var(--bm-chart-allowed)' },
                    { label: text.checked, value: formatNumber(point.challenged), colour: 'var(--bm-chart-checked)' },
                    { label: text.blocked, value: formatNumber(point.blocked), colour: 'var(--bm-chart-blocked)' },
                  ]}
                />
              );
            }}
          />
          <Bar dataKey="allowed" stackId="attempts" fill="var(--bm-chart-allowed)" isAnimationActive={!reduced} animationDuration={700} />
          <Bar dataKey="challenged" stackId="attempts" fill="var(--bm-chart-checked)" isAnimationActive={!reduced} animationDuration={700} />
          <Bar dataKey="blocked" stackId="attempts" fill="var(--bm-chart-blocked)" radius={[2, 2, 0, 0]} isAnimationActive={!reduced} animationDuration={700} />
        </BarChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

export interface DeclinesPoint {
  /** Start of the minute, ISO 8601. */
  t: string;
  declines: number;
  attempts: number;
}

export interface DeclinesChartProps {
  data: DeclinesPoint[];
  /** The store's normal declines per minute, drawn as a dashed line. */
  baseline: number;
  /** When lockdown switched on; everything after it is tinted. */
  lockdownAt?: string | null;
  timeZone?: string;
  summary: string;
  labels?: { declines?: string; normal?: string; lockdownOn?: string; attempts?: string };
  height?: number;
}

/** Card declines per minute around an attack, against the store's normal level. */
export function DeclinesChart({ data, baseline, lockdownAt, timeZone, summary, labels, height = 240 }: DeclinesChartProps) {
  const reduced = usePrefersReducedMotion();
  const text = { declines: 'Declines', normal: 'Your normal', lockdownOn: 'Lockdown on', attempts: 'Attempts', ...labels };

  let lockFrom: string | null = null;
  if (lockdownAt) {
    const at = new Date(lockdownAt).getTime();
    lockFrom = data.find((point) => new Date(point.t).getTime() + 60_000 > at)?.t ?? null;
  }
  const last = data[data.length - 1]?.t;
  const interval = data.length > 8 ? Math.ceil(data.length / 4) - 1 : 0;

  return (
    <ChartFrame summary={summary} height={height}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 18, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--bm-chart-grid)" />
          {lockFrom && last ? (
            <ReferenceArea
              x1={lockFrom}
              x2={last}
              fill="var(--bm-accent-tint)"
              fillOpacity={1}
              stroke="none"
              label={{ value: text.lockdownOn, position: 'insideTopLeft', fontSize: 11, fontWeight: 600, fill: 'var(--bm-accent)', dy: -14, dx: 2 }}
            />
          ) : null}
          {lockFrom ? <ReferenceLine x={lockFrom} stroke="var(--bm-accent)" strokeWidth={1} /> : null}
          <XAxis dataKey="t" tickFormatter={(iso: string) => formatTime(iso, timeZone)} tick={AXIS_TICK} tickLine={false} axisLine={false} interval={interval} tickMargin={8} />
          <YAxis allowDecimals={false} tick={AXIS_TICK} tickLine={false} axisLine={false} width={36} />
          <ReferenceLine y={baseline} stroke="var(--bm-chart-baseline)" strokeDasharray="4 4" />
          <Tooltip
            isAnimationActive={false}
            cursor={{ stroke: 'var(--bm-border-strong)' }}
            content={({ active, payload, label }) => {
              const point = payload?.[0]?.payload as DeclinesPoint | undefined;
              if (!active || !point) return null;
              return (
                <TooltipBox
                  title={formatTime(String(label), timeZone)}
                  rows={[
                    { label: text.declines, value: formatNumber(point.declines), colour: 'var(--bm-attack-strong)' },
                    { label: text.attempts, value: formatNumber(point.attempts), colour: 'var(--bm-chart-allowed)' },
                  ]}
                />
              );
            }}
          />
          <Area type="linear" dataKey="declines" stroke="none" fill="var(--bm-attack-strong)" fillOpacity={0.1} isAnimationActive={!reduced} animationDuration={900} />
          <Line type="linear" dataKey="declines" stroke="var(--bm-attack-strong)" strokeWidth={2} dot={false} activeDot={{ r: 3 }} isAnimationActive={!reduced} animationDuration={900} />
        </ComposedChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}
