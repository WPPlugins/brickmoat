import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../lib/cn';

export interface CardProps extends HTMLAttributes<HTMLElement> {
  as?: 'div' | 'section' | 'article' | 'aside';
  /** Inner spacing. `none` for cards that hold a full-width table. */
  padding?: 'none' | 'md' | 'lg';
  /** A warm amber border, for something that needs attention. */
  tone?: 'default' | 'attack';
}

/** A white surface with a hairline border and 10px corners. */
export function Card({ as: Tag = 'div', padding = 'md', tone = 'default', className, ...props }: CardProps) {
  return (
    <Tag
      className={cn(
        'rounded-card border bg-surface text-ink',
        tone === 'attack' ? 'border-attack-line' : 'border-line',
        padding === 'md' && 'px-[22px] py-5',
        padding === 'lg' && 'p-7',
        className,
      )}
      {...props}
    />
  );
}

/** Heading row of a card: a title, an optional line under it, and optional actions on the right. */
export function CardHeader({
  title,
  description,
  actions,
  level = 2,
  className,
  id,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  level?: 2 | 3;
  className?: string;
  id?: string;
}) {
  const Heading = level === 2 ? 'h2' : 'h3';
  return (
    <div className={cn('flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2', className)}>
      <div className="min-w-0">
        <Heading id={id} className="text-16 font-semibold">
          {title}
        </Heading>
        {description ? <div className="mt-0.5 text-muted">{description}</div> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-13 text-muted">{actions}</div> : null}
    </div>
  );
}
