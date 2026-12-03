import { cn } from '../lib/cn';

export interface LogoProps {
  /** Width and height in pixels. */
  size?: number;
  /** Accessible name. Leave out when the mark sits beside the word "Brickmoat". */
  title?: string;
  className?: string;
}

/**
 * The Brickmoat mark, the same one as Brickmoat on Shopify: three bricks above a moat,
 * green on a near-black tile. Its colours are fixed; it reads on light and dark grounds.
 */
export function Logo({ size = 30, title, className }: LogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      className={cn('shrink-0', className)}
      {...(title ? { role: 'img', 'aria-label': title } : { 'aria-hidden': true })}
    >
      <rect width="32" height="32" rx="7" fill="#0E1513" />
      <g fill="#2FBD8B">
        <rect x="5" y="6" width="10" height="5.5" rx="1.2" />
        <rect x="17" y="6" width="10" height="5.5" rx="1.2" />
        <rect x="11" y="12.5" width="10" height="5.5" rx="1.2" />
      </g>
      <path d="M5.5 24.5q5.25-5.5 10.5 0t10.5 0" fill="none" stroke="#2FBD8B" strokeWidth="2.2" strokeLinecap="round" opacity="0.85" />
    </svg>
  );
}

/** The mark with the word "Brickmoat" beside it. */
export function Wordmark({ size = 30, className, suffix }: { size?: number; className?: string; suffix?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-3 text-ink', className)}>
      <Logo size={size} />
      <span className="text-22 font-semibold tracking-[-0.01em]">
        Brickmoat
        {suffix ? <span className="font-normal text-muted"> {suffix}</span> : null}
      </span>
    </span>
  );
}
