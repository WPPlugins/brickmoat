'use client';

import { Monitor, Moon, Sun } from 'lucide-react';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { cn } from '../lib/cn';

export type ThemeChoice = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

interface UiContextValue {
  theme: ThemeChoice;
  resolvedTheme: ResolvedTheme;
  setTheme: (theme: ThemeChoice) => void;
  /** Where dialogs and other floating layers are mounted. Null = document.body. */
  portalContainer: HTMLElement | null;
}

const UiContext = createContext<UiContextValue>({
  theme: 'light',
  resolvedTheme: 'light',
  setTheme: () => undefined,
  portalContainer: null,
});

const STORAGE_KEY = 'brickmoat-theme';

function readStored(fallback: ThemeChoice): ThemeChoice {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value === 'light' || value === 'dark' || value === 'system' ? value : fallback;
  } catch {
    return fallback;
  }
}

export interface UiProviderProps {
  children: ReactNode;
  /** Used until the person picks one. The plugin defaults to light, to sit well in the WordPress admin. */
  defaultTheme?: ThemeChoice;
  /** The element that carries data-bm-theme. Defaults to <html>. The plugin passes its own root. */
  themeTarget?: HTMLElement | null;
  /**
   * Mount floating layers here instead of document.body. The plugin needs this: its
   * styles only apply inside .brickmoat-admin.
   */
  portalContainer?: HTMLElement | null;
}

/** Provides the theme (light, dark or the system's) and the portal container. */
export function UiProvider({ children, defaultTheme = 'system', themeTarget, portalContainer = null }: UiProviderProps) {
  const [theme, setThemeState] = useState<ThemeChoice>(defaultTheme);
  const [systemDark, setSystemDark] = useState(false);

  useEffect(() => {
    setThemeState(readStored(defaultTheme));
    const query = window.matchMedia('(prefers-color-scheme: dark)');
    setSystemDark(query.matches);
    const onChange = (event: MediaQueryListEvent) => setSystemDark(event.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, [defaultTheme]);

  const resolvedTheme: ResolvedTheme = theme === 'system' ? (systemDark ? 'dark' : 'light') : theme;

  useEffect(() => {
    const target = themeTarget ?? document.documentElement;
    target.setAttribute('data-bm-theme', resolvedTheme);
  }, [resolvedTheme, themeTarget]);

  const setTheme = useCallback((next: ThemeChoice) => {
    setThemeState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Private windows may refuse storage; the choice then lasts for this page only.
    }
  }, []);

  const value = useMemo(() => ({ theme, resolvedTheme, setTheme, portalContainer }), [theme, resolvedTheme, setTheme, portalContainer]);
  return <UiContext.Provider value={value}>{children}</UiContext.Provider>;
}

export function useTheme() {
  const { theme, resolvedTheme, setTheme } = useContext(UiContext);
  return { theme, resolvedTheme, setTheme };
}

export function usePortalContainer(): HTMLElement | null {
  return useContext(UiContext).portalContainer;
}

/**
 * Inline script for the web app's <head>: sets data-bm-theme before first paint, so a
 * dark-mode visitor never sees a light flash. Mirrors the logic in UiProvider.
 */
export const themeInitScript = `(function(){try{var t=localStorage.getItem('${STORAGE_KEY}');if(t!=='light'&&t!=='dark'){t=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.setAttribute('data-bm-theme',t)}catch(e){}})();`;

const OPTIONS: Array<{ value: ThemeChoice; label: string; Icon: typeof Sun }> = [
  { value: 'light', label: 'Light', Icon: Sun },
  { value: 'system', label: 'Match device', Icon: Monitor },
  { value: 'dark', label: 'Dark', Icon: Moon },
];

/** Three small buttons: light, match device, dark. */
export function ThemeToggle({ className, labels }: { className?: string; labels?: Partial<Record<ThemeChoice, string>> & { group?: string } }) {
  const { theme, setTheme } = useTheme();
  return (
    <div role="group" aria-label={labels?.group ?? 'Colour theme'} className={cn('inline-flex self-start rounded-control border border-solid border-line-strong bg-surface p-0.5', className)}>
      {OPTIONS.map(({ value, label, Icon }) => {
        const name = labels?.[value] ?? label;
        const on = theme === value;
        return (
          <button
            key={value}
            type="button"
            aria-pressed={on}
            aria-label={name}
            title={name}
            onClick={() => setTheme(value)}
            className={cn(
              'inline-flex h-8 w-9 items-center justify-center rounded-[4px] text-muted transition-colors hover:text-ink',
              on && 'bg-chip text-ink',
            )}
          >
            <Icon size={16} aria-hidden />
          </button>
        );
      })}
    </div>
  );
}
