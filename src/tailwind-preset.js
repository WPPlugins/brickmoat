/**
 * Tailwind preset for everything that uses @brickmoat/ui.
 * Colours are CSS variables from src/styles/tokens.css, so light and dark need no
 * `dark:` variants: the variables change under [data-bm-theme="dark"].
 *
 * Each app adds this preset, lists packages/ui/src in `content`, and imports tokens.css.
 * The plugin also sets `important: '.brickmoat-admin'` and turns Tailwind's global reset
 * off (it uses src/styles/scoped-reset.css instead).
 */
const v = (name) => `var(--bm-${name})`;

/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ['selector', '[data-bm-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        page: v('bg'),
        surface: { DEFAULT: v('surface'), hover: v('surface-hover') },
        chip: v('chip'),
        line: { DEFAULT: v('border'), soft: v('border-soft'), strong: v('border-strong') },
        track: v('track'),
        ink: v('text'),
        muted: v('muted'),
        faint: v('faint'),
        accent: { DEFAULT: v('accent'), hover: v('accent-hover'), soft: v('accent-soft'), tint: v('accent-tint'), on: v('on-accent') },
        ok: { DEFAULT: v('ok'), strong: v('ok-strong'), soft: v('ok-soft') },
        attack: { DEFAULT: v('attack'), strong: v('attack-strong'), soft: v('attack-soft'), tint: v('attack-tint'), line: v('attack-border') },
        blocked: { DEFAULT: v('blocked'), soft: v('blocked-soft') },
        focus: v('focus'),
        overlay: v('overlay'),
      },
      borderRadius: {
        card: v('radius'),
        control: v('radius-control'),
      },
      fontFamily: {
        sans: [v('font')],
      },
      // The design's type scale, in px so it holds inside the WordPress admin too.
      fontSize: {
        11: ['11px', { lineHeight: '1.45' }],
        12: ['12px', { lineHeight: '1.45' }],
        13: ['13px', { lineHeight: '1.5' }],
        14: ['14px', { lineHeight: '1.5' }],
        16: ['16px', { lineHeight: '1.4' }],
        18: ['18px', { lineHeight: '1.35' }],
        20: ['20px', { lineHeight: '1.3' }],
        22: ['22px', { lineHeight: '1.25' }],
        24: ['24px', { lineHeight: '1.25' }],
        28: ['28px', { lineHeight: '1.15' }],
        30: ['30px', { lineHeight: '1.15' }],
        32: ['32px', { lineHeight: '1.15' }],
      },
      boxShadow: {
        pop: v('shadow-pop'),
      },
      keyframes: {
        'bm-fade': { from: { opacity: '0', transform: 'translateY(4px)' }, to: { opacity: '1', transform: 'none' } },
        'bm-in': { from: { opacity: '0' }, to: { opacity: '1' } },
        'bm-pop': { from: { opacity: '0', transform: 'translate(-50%, -48%) scale(0.98)' }, to: { opacity: '1', transform: 'translate(-50%, -50%) scale(1)' } },
        'bm-pulse': { '0%, 100%': { opacity: '1' }, '50%': { opacity: '0.45' } },
      },
      animation: {
        'bm-fade': 'bm-fade 0.4s ease-out both',
        'bm-in': 'bm-in 0.15s ease-out both',
        'bm-pop': 'bm-pop 0.18s ease-out both',
        'bm-pulse': 'bm-pulse 1.6s ease-in-out infinite',
      },
    },
  },
};
