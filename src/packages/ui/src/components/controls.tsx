'use client';

import * as RadioGroup from '@radix-ui/react-radio-group';
import * as SwitchPrimitive from '@radix-ui/react-switch';
import { useId, type ReactNode } from 'react';
import { cn } from '../lib/cn';

export interface SwitchRowProps {
  label: ReactNode;
  help?: ReactNode;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  className?: string;
}

/** A setting with an on/off switch on the right. The label names the switch for screen readers. */
export function SwitchRow({ label, help, checked, onCheckedChange, disabled, className }: SwitchRowProps) {
  const id = useId();
  return (
    <div className={cn('flex items-start justify-between gap-4', className)}>
      <div className="min-w-0">
        <label htmlFor={id} className="block cursor-pointer font-medium text-ink">
          {label}
        </label>
        {help ? (
          <div id={`${id}-help`} className="mt-0.5 text-13 text-muted">
            {help}
          </div>
        ) : null}
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} disabled={disabled} aria-describedby={help ? `${id}-help` : undefined} />
    </div>
  );
}

export function Switch({ className, ...props }: SwitchPrimitive.SwitchProps) {
  return (
    <SwitchPrimitive.Root
      className={cn(
        'relative inline-flex h-6 w-[42px] shrink-0 cursor-pointer items-center rounded-full border-0 bg-track p-0 transition-colors',
        'data-[state=checked]:bg-accent disabled:cursor-default disabled:opacity-55',
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb className="block h-[18px] w-[18px] translate-x-[3px] rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,0.25)] transition-transform data-[state=checked]:translate-x-[21px]" />
    </SwitchPrimitive.Root>
  );
}

export interface RadioCardOption<T extends string> {
  value: T;
  name: ReactNode;
  description: ReactNode;
}

/** A small set of choices shown as cards; exactly one is picked. Arrow keys move between them. */
export function RadioCards<T extends string>({
  value,
  onValueChange,
  options,
  label,
  className,
}: {
  value: T;
  onValueChange: (value: T) => void;
  options: Array<RadioCardOption<T>>;
  /** Accessible name of the group. */
  label: string;
  className?: string;
}) {
  return (
    <RadioGroup.Root
      value={value}
      onValueChange={(next) => onValueChange(next as T)}
      aria-label={label}
      className={cn('grid gap-2.5 [grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr))]', className)}
    >
      {options.map((option) => (
        <RadioGroup.Item
          key={option.value}
          value={option.value}
          className={cn(
            'flex flex-col gap-1 rounded-[8px] border border-solid border-line-strong bg-surface p-3.5 text-left text-ink transition-colors hover:bg-surface-hover',
            'data-[state=checked]:border-accent data-[state=checked]:bg-accent-tint data-[state=checked]:shadow-[inset_0_0_0_1px_var(--bm-accent)]',
          )}
        >
          <span className="text-14 font-semibold">{option.name}</span>
          <span className="text-13 leading-[1.45] text-muted">{option.description}</span>
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  );
}

export interface SegmentOption<T extends string> {
  value: T;
  label: ReactNode;
  count?: number;
}

/** A row of filter buttons; the pressed one is the active filter. */
export function SegmentedFilter<T extends string>({
  value,
  onValueChange,
  options,
  label,
  className,
}: {
  value: T;
  onValueChange: (value: T) => void;
  options: Array<SegmentOption<T>>;
  label: string;
  className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={cn('flex flex-wrap gap-2', className)}>
      {options.map((option) => {
        const on = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={on}
            onClick={() => onValueChange(option.value)}
            className={cn(
              'inline-flex min-h-[38px] items-center gap-2 rounded-control border border-solid border-line-strong px-3 text-14 text-ink transition-colors',
              on ? 'bg-chip font-semibold' : 'bg-surface hover:bg-surface-hover',
            )}
          >
            {option.label}
            {typeof option.count === 'number' ? <span className="tabular-nums text-muted">{option.count.toLocaleString('en-US')}</span> : null}
          </button>
        );
      })}
    </div>
  );
}
