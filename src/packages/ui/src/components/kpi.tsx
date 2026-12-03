import type { ReactNode } from 'react';
import { cn } from '../lib/cn';
import { Card } from './card';

export type SparkTone = 'neutral' | 'attack' | 'ok';

const SPARK_COLOUR: Record<SparkTone, string> = {
  neutral: 'var(--bm-chart-line)',
  attack: 'var(--bm-chart-blocked)',
  ok: 'var(--bm-ok-strong)',
};

/** A tiny trend line. `values` are 0–1; it is decoration, so it is hidden from screen readers. */
export function Sparkline({ values, tone = 'neutral', width = 80, height = 24, className }: { values: number[]; tone?: SparkTone; width?: number; height?: number; className?: string }) {
  if (values.length < 2) return <span aria-hidden className={className} style={{ width, height, display: 'block' }} />;
  const points = values
    .map((value, index) => {
      const x = (index * width) / (values.length - 1);
      const y = height - 2 - Math.min(1, Math.max(0, value)) * (height - 4);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} aria-hidden className={cn('shrink-0 overflow-visible', className)}>
      <polyline points={points} fill="none" stroke={SPARK_COLOUR[tone]} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export interface KpiTileProps {
  label: ReactNode;
  value: ReactNode;
  /** The line under the number. */
  note?: ReactNode;
  spark?: number[];
  sparkTone?: SparkTone;
  /** Bigger number (overview) or slightly smaller (attack page). */
  size?: 'lg' | 'md';
  className?: string;
}

/** One headline number with its label, a note and an optional trend line. */
export function KpiTile({ label, value, note, spark, sparkTone, size = 'lg', className }: KpiTileProps) {
  return (
    <Card className={cn('flex flex-col gap-1.5 px-5 py-[18px]', className)}>
      <div className="text-muted">{label}</div>
      <div className={cn('font-semibold tabular-nums tracking-[-0.02em]', size === 'lg' ? 'text-30' : 'text-28')}>{value}</div>
      {note || spark ? (
        <div className="flex items-end justify-between gap-2">
          <span className="text-13 text-muted">{note}</span>
          {spark ? <Sparkline values={spark} tone={sparkTone} /> : null}
        </div>
      ) : null}
    </Card>
  );
}

/** The responsive grid the tiles sit in: four across on a wide screen, one on a phone. */
export function KpiGrid({ children, className, label }: { children: ReactNode; className?: string; label?: string }) {
  return (
    <section aria-label={label} className={cn('grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr))]', className)}>
      {children}
    </section>
  );
}

/** A coloured square and a word, for chart legends. */
export function LegendItem({ colour, children, dashed }: { colour: string; children: ReactNode; dashed?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {dashed ? (
        <span aria-hidden className="w-3.5 border-t-2 border-dashed" style={{ borderColor: colour }} />
      ) : (
        <span aria-hidden className="h-2.5 w-2.5 rounded-[2px]" style={{ background: colour }} />
      )}
      {children}
    </span>
  );
}
