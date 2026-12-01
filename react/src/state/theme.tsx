// Theme provider: exactly light and dark. The new bundle loads off-screen before the
// old link is removed, so no control renders unstyled mid-switch.
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

const THEME_KEY = 'northbay-outage-theme';
const BUNDLE_LIGHT = '@syncfusion/ej2-tailwind3-theme/styles/tailwind3.css';
const BUNDLE_DARK = '@syncfusion/ej2-tailwind3-dark-theme/styles/tailwind3-dark.css';

type AppTheme = 'light' | 'dark';

const ThemeContext = createContext<{ theme: AppTheme; setTheme: (t: AppTheme) => void; ready: boolean }>({
  theme: 'light', setTheme: () => {}, ready: false,
});

// The theme stylesheets are static imports so Vite fingerprints them; switching swaps
// link elements at runtime.
import lightUrl from '@syncfusion/ej2-tailwind3-theme/styles/tailwind3.css?url';
import darkUrl from '@syncfusion/ej2-tailwind3-dark-theme/styles/tailwind3-dark.css?url';

const BUNDLES: Record<AppTheme, string> = { light: lightUrl, dark: darkUrl };
export const THEME_BUNDLES = BUNDLES;
export const BUNDLE_IDS: Record<AppTheme, string> = { light: 'app-theme-light', dark: 'app-theme-dark' };
export type { AppTheme };
export { BUNDLE_LIGHT, BUNDLE_DARK };

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<AppTheme>(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      return saved === 'dark' || saved === 'light' ? saved : 'light';
    } catch { return 'light'; }
  });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try { localStorage.setItem(THEME_KEY, theme); } catch { /* optional */ }

    // index.html's startup script has already loaded the chosen bundle; adopt it.
    const existing = document.getElementById('app-theme-stylesheet') as HTMLLinkElement | null;
    if (existing && (existing.href === BUNDLES[theme] || existing.href.endsWith(BUNDLES[theme]))) {
      if (existing.sheet) setReady(true);
      else {
        existing.addEventListener('load', () => setReady(true), { once: true });
        existing.addEventListener('error', () => setReady(true), { once: true });
      }
      return;
    }
    // A toggle: load the incoming bundle off-screen, then remove the outgoing link.
    const active = document.getElementById('app-theme-stylesheet');
    const link = document.createElement('link');
    link.id = 'app-theme-stylesheet';
    link.rel = 'stylesheet';
    link.href = BUNDLES[theme];
    link.addEventListener('load', () => { active?.remove(); setReady(true); }, { once: true });
    link.addEventListener('error', () => { active?.remove(); setReady(true); }, { once: true });
    // The link is always appended: the startup-preload script injects it only at build
    // time, so this branch is what loads the theme when nothing preloaded it.
    document.head.appendChild(link);
  }, [theme]);

  const setTheme = (next: AppTheme) => setThemeState(next);

  return <ThemeContext.Provider value={{ theme, setTheme, ready }}>{children}</ThemeContext.Provider>;
}

export function useTheme() { return useContext(ThemeContext); }
