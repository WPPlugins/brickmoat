import { forwardRef, useId, type InputHTMLAttributes, type LabelHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cn } from '../lib/cn';

// Each control restates border, background, colour, radius, shadow and size, because the
// WordPress admin styles bare inputs and those rules would otherwise show through.
const control =
  'w-full max-w-full rounded-control border border-solid border-line-strong bg-surface text-14 text-ink shadow-none placeholder:text-faint ' +
  'focus:border-accent focus:shadow-none disabled:bg-chip disabled:text-muted aria-[invalid=true]:border-blocked';

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, type = 'text', ...props }, ref) {
  return <input ref={ref} type={type} className={cn(control, 'min-h-[38px] px-3 leading-[1.4]', className)} {...props} />;
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, rows = 3, ...props }, ref) {
  return <textarea ref={ref} rows={rows} className={cn(control, 'block resize-y px-3 py-2 leading-[1.5]', className)} {...props} />;
});

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select({ className, children, ...props }, ref) {
  return (
    <select
      ref={ref}
      className={cn(
        control,
        'min-h-[40px] w-auto appearance-none bg-[length:16px_16px] bg-[right_10px_center] bg-no-repeat py-0 pl-3 pr-9 leading-[1.4]',
        "bg-[url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 16 16'%3E%3Cpath d='M4 6l4 4 4-4' fill='none' stroke='%236B6A64' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E\")]",
        className,
      )}
      {...props}
    >
      {children}
    </select>
  );
});

export function Label({ className, ...props }: LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn('block text-14 font-medium text-ink', className)} {...props} />;
}

/** A label, a control and an optional hint or error, wired together for screen readers. */
export function Field({
  label,
  hint,
  error,
  hideLabel,
  className,
  children,
}: {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  /** Keep the label for screen readers only (when the control is self-explanatory in place). */
  hideLabel?: boolean;
  className?: string;
  children: (ids: { id: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean }) => ReactNode;
}) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ') || undefined;
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <Label htmlFor={id} className={hideLabel ? 'sr-only' : undefined}>
        {label}
      </Label>
      {children({ id, 'aria-describedby': describedBy, 'aria-invalid': error ? true : undefined })}
      {error ? (
        <p id={errorId} className="text-13 text-blocked">
          {error}
        </p>
      ) : null}
      {hint ? (
        <p id={hintId} className="text-13 text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: ReactNode;
  description?: ReactNode;
}

/** A native checkbox with its label; the whole row is clickable. */
export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox({ label, description, className, ...props }, ref) {
  return (
    <label className={cn('flex cursor-pointer items-start gap-2.5', props.disabled && 'cursor-default opacity-60', className)}>
      {/* The real checkbox is invisible but fills the box, so it keeps focus, keyboard and
          form behaviour; the box and tick drawn over it are ours, untouched by WordPress. */}
      <span className="relative mt-[2px] inline-flex h-[18px] w-[18px] shrink-0">
        <input ref={ref} type="checkbox" className="peer absolute inset-0 m-0 h-full w-full min-w-0 cursor-pointer opacity-0 disabled:cursor-default" {...props} />
        <span
          aria-hidden
          className="pointer-events-none h-full w-full rounded-[4px] border border-solid border-line-strong bg-surface peer-checked:border-accent peer-checked:bg-accent peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus"
        />
        <svg aria-hidden viewBox="0 0 16 16" className="pointer-events-none absolute inset-0 hidden h-full w-full p-[2px] text-accent-on peer-checked:block">
          <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <span className="min-w-0">
        <span className="block text-ink">{label}</span>
        {description ? <span className="block text-13 text-muted">{description}</span> : null}
      </span>
    </label>
  );
});
