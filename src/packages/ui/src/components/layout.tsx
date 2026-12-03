import type { AnchorHTMLAttributes, HTMLAttributes, ReactNode, TdHTMLAttributes, ThHTMLAttributes } from 'react';
import { cn } from '../lib/cn';
import { Logo } from './logo';

/** Top of every Brickmoat screen: the mark, the name, a status, and actions on the right. */
export function PageHeader({
  title = 'Brickmoat',
  status,
  actions,
  heading = 'h1',
  className,
}: {
  title?: ReactNode;
  status?: ReactNode;
  actions?: ReactNode;
  /** The plugin already has a (hidden) h1 from WordPress, so it renders this as a div. */
  heading?: 'h1' | 'div';
  className?: string;
}) {
  const Heading = heading;
  return (
    <header className={cn('flex flex-wrap items-center justify-between gap-4', className)}>
      <div className="flex min-w-0 flex-wrap items-center gap-3">
        <Logo size={30} />
        <Heading className="text-22 font-semibold tracking-[-0.01em] text-ink">{title}</Heading>
        {status}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

export interface NavTabItem {
  id: string;
  label: ReactNode;
  href: string;
  /** A small amber count after the label (for example junk orders waiting). */
  badge?: number;
}

/** Section links under the header; the current one is underlined in the brand colour. */
export function NavTabs({
  items,
  current,
  label,
  onNavigate,
  className,
}: {
  items: NavTabItem[];
  current: string;
  label: string;
  /** Called on a plain left click; return true to stop the browser following the link. */
  onNavigate?: (id: string, event: React.MouseEvent<HTMLAnchorElement>) => void;
  className?: string;
}) {
  return (
    <nav aria-label={label} className={cn('flex flex-wrap gap-x-6 border-b border-solid border-line', className)}>
      {items.map((item) => {
        const on = item.id === current;
        return (
          <a
            key={item.id}
            href={item.href}
            aria-current={on ? 'page' : undefined}
            onClick={onNavigate ? (event) => onNavigate(item.id, event) : undefined}
            className={cn(
              '-mb-px inline-flex items-center gap-1.5 border-b-2 border-solid py-2.5 text-14 no-underline transition-colors',
              on ? 'border-accent font-semibold text-ink hover:text-ink' : 'border-transparent text-muted hover:text-ink',
            )}
          >
            {item.label}
            {item.badge ? <span className="rounded-full bg-attack-soft px-[7px] py-px text-12 font-semibold tabular-nums text-attack">{item.badge.toLocaleString('en-US')}</span> : null}
          </a>
        );
      })}
    </nav>
  );
}

/** A full-width message strip. Amber for lockdown and things needing attention. */
export function Banner({
  tone = 'attack',
  children,
  action,
  className,
  role = 'status',
}: {
  tone?: 'attack' | 'ok' | 'neutral' | 'blocked';
  children: ReactNode;
  action?: ReactNode;
  className?: string;
  role?: 'status' | 'alert';
}) {
  return (
    <div
      role={role}
      className={cn(
        'flex animate-bm-fade flex-wrap items-center justify-between gap-3 rounded-[8px] border border-solid px-4 py-3.5 leading-[1.5]',
        tone === 'attack' && 'border-attack-line bg-attack-tint text-ink',
        tone === 'ok' && 'border-line bg-ok-soft text-ink',
        tone === 'neutral' && 'border-line bg-chip text-ink',
        tone === 'blocked' && 'border-line bg-blocked-soft text-ink',
        className,
      )}
    >
      <div className="min-w-0">{children}</div>
      {action ? <div className="shrink-0 font-semibold">{action}</div> : null}
    </div>
  );
}

/** A table that scrolls sideways inside its card on narrow screens instead of breaking the page. */
export function TableWrap({ minWidth = 440, className, children, ...props }: HTMLAttributes<HTMLDivElement> & { minWidth?: number }) {
  return (
    <div className={cn('overflow-x-auto', className)} {...props}>
      <table className="w-full" style={{ minWidth }}>
        {children}
      </table>
    </div>
  );
}

export function Th({ className, ...props }: ThHTMLAttributes<HTMLTableCellElement>) {
  return <th scope="col" className={cn('px-3 py-2.5 text-left text-13 font-medium text-muted first:pl-[22px] last:pr-[22px]', className)} {...props} />;
}

export function Td({ className, ...props }: TdHTMLAttributes<HTMLTableCellElement>) {
  return <td className={cn('px-3 py-3 align-middle first:pl-[22px] last:pr-[22px]', className)} {...props} />;
}

export function Tr({ className, ...props }: HTMLAttributes<HTMLTableRowElement>) {
  return <tr className={cn('border-t border-solid border-line-soft transition-colors hover:bg-surface-hover', className)} {...props} />;
}

/** A grey placeholder block shown while data loads. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn('animate-bm-pulse rounded-[6px] bg-chip', className)} />;
}

/** What a list, table or chart shows when there is nothing to show yet. */
export function EmptyState({ title, children, action, className }: { title: ReactNode; children?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('mx-auto flex max-w-[440px] flex-col items-center gap-1.5 px-4 py-10 text-center leading-[1.5]', className)}>
      <div className="font-semibold text-ink">{title}</div>
      {children ? <div className="text-muted">{children}</div> : null}
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  );
}

/** Something went wrong loading a section, with a way to try again. */
export function ErrorState({ title, children, action, className }: { title: ReactNode; children?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div role="alert" className={cn('rounded-card border border-solid border-attack-line bg-attack-tint px-[22px] py-5 leading-[1.5]', className)}>
      <div className="font-semibold text-ink">{title}</div>
      {children ? <div className="mt-1 text-muted">{children}</div> : null}
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  );
}

/** An inline text link that looks like the design's links. */
export function TextLink({ className, ...props }: AnchorHTMLAttributes<HTMLAnchorElement>) {
  return <a className={cn('font-medium text-accent underline underline-offset-2 hover:text-accent-hover', className)} {...props} />;
}

/** A progress bar with a label for screen readers. */
export function Progress({ value, max = 100, label, tone = 'accent', className }: { value: number; max?: number; label: string; tone?: 'accent' | 'ok' | 'attack'; className?: string }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.round(value)} className={cn('h-2 overflow-hidden rounded-full bg-line-soft', className)}>
      <div
        className={cn('h-full rounded-full transition-[width] duration-300 ease-out', tone === 'accent' && 'bg-accent', tone === 'ok' && 'bg-ok-strong', tone === 'attack' && 'bg-attack-strong')}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

/** A thin bar showing a share of a whole, used in "why we stopped them" and "where attempts came from". */
export function ShareBar({ share, tone = 'accent', className }: { share: number; tone?: 'accent' | 'attack'; className?: string }) {
  const pct = Math.min(100, Math.max(0, share * 100));
  return (
    <div aria-hidden className={cn('h-1.5 overflow-hidden rounded-[3px] bg-line-soft', className)}>
      <div className={cn('h-full rounded-[3px] transition-[width] duration-1000 ease-out', tone === 'accent' ? 'bg-accent' : 'bg-attack-strong')} style={{ width: `${pct}%` }} />
    </div>
  );
}

/** A filled circle with a tick (done) or an empty ring (to do), for checklists. */
export function StepMark({ done, size = 22, muted }: { done: boolean; size?: number; muted?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 22 22" aria-hidden className="shrink-0">
      <circle cx="11" cy="11" r="10" fill={done ? (muted ? 'var(--bm-track)' : 'var(--bm-ok-strong)') : 'var(--bm-surface)'} stroke={done ? 'none' : 'var(--bm-track)'} strokeWidth="1.5" />
      {done ? <path d="M6.5 11.3l3 3 6-6.6" fill="none" stroke="var(--bm-on-accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /> : null}
    </svg>
  );
}

/** A small tick for feature lists. */
export function Tick({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden className={cn('shrink-0 text-accent', className)}>
      <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
