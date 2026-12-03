import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../lib/cn';

export type Tone = 'ok' | 'attack' | 'blocked' | 'accent' | 'neutral';

const TONES: Record<Tone, string> = {
  ok: 'bg-ok-soft text-ok',
  attack: 'bg-attack-soft text-attack',
  blocked: 'bg-blocked-soft text-blocked',
  accent: 'bg-accent-soft text-accent',
  neutral: 'bg-chip text-muted',
};

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: Tone;
  /** `pill` for a status with a dot; `tag` for a small square label in tables and cards. */
  shape?: 'pill' | 'tag';
  dot?: boolean;
}

export function Badge({ tone = 'neutral', shape = 'tag', dot, className, children, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center whitespace-nowrap',
        TONES[tone],
        shape === 'pill' ? 'gap-1.5 rounded-full px-2.5 py-[3px] text-13 font-medium' : 'rounded-[4px] px-2 py-0.5 text-12 font-semibold',
        className,
      )}
      {...props}
    >
      {dot ? <span aria-hidden className="h-[7px] w-[7px] rounded-full bg-current" /> : null}
      {children}
    </span>
  );
}

/** The status beside the Brickmoat name: "Protected" (green) or "Lockdown" (amber). */
export function StatusPill({ mode, labels }: { mode: 'normal' | 'lockdown'; labels?: { normal?: string; lockdown?: string } }) {
  const locked = mode === 'lockdown';
  return (
    <Badge tone={locked ? 'attack' : 'ok'} shape="pill" dot role="status">
      {locked ? (labels?.lockdown ?? 'Lockdown') : (labels?.normal ?? 'Protected')}
    </Badge>
  );
}

export type DecisionKind = 'allow' | 'challenge' | 'block';

const DECISION: Record<DecisionKind, { tone: Tone; label: string }> = {
  allow: { tone: 'ok', label: 'Allowed' },
  challenge: { tone: 'attack', label: 'Checked' },
  block: { tone: 'blocked', label: 'Blocked' },
};

/** What Brickmoat did with a checkout attempt. Colour is never the only cue: the word says it. */
export function DecisionBadge({ decision, labels, className }: { decision: DecisionKind; labels?: Partial<Record<DecisionKind, string>>; className?: string }) {
  const { tone, label } = DECISION[decision];
  return (
    <Badge tone={tone} className={className}>
      {labels?.[decision] ?? label}
    </Badge>
  );
}

/** A plain grey chip, for lists of short facts ("Checkout page", "PayPal button"). */
export function Chip({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn('rounded-[4px] bg-chip px-2.5 py-1 text-ink', className)}>{children}</span>;
}
