import { useEffect, useState } from 'react';

export type ThemeMode = 'light' | 'dark' | 'vibrant';

const STORAGE_KEY = 'oopsmath-theme';
const LEGACY_STORAGE_KEY = 'numrush-theme';
const VALID_THEMES: ReadonlySet<string> = new Set(['light', 'dark', 'vibrant']);

export const THEME_SURFACE_COLOR: Record<ThemeMode, string> = {
  light: '#EDF1F5',
  dark: '#141416',
  vibrant: '#000000',
};

function isThemeMode(val: unknown): val is ThemeMode {
  return typeof val === 'string' && VALID_THEMES.has(val);
}

function getInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  const attr = document.documentElement.getAttribute('data-theme');
  if (isThemeMode(attr)) return attr;
  try {
    const saved = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_STORAGE_KEY);
    if (isThemeMode(saved)) return saved;
  } catch {
    // ignore storage errors
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/**
 * Recreate theme-color meta tag on switch so Android Chrome / WebViews
 * repaint edge-to-edge status and navigation bars immediately with zero seam.
 */
function syncSystemBarMeta(theme: ThemeMode) {
  const bg = THEME_SURFACE_COLOR[theme];
  const oldMeta = document.getElementById('meta-theme-color');
  if (oldMeta && oldMeta.parentNode) {
    const fresh = document.createElement('meta');
    fresh.name = 'theme-color';
    fresh.id = 'meta-theme-color';
    fresh.content = bg;
    oldMeta.parentNode.replaceChild(fresh, oldMeta);
  }
  const navMeta = document.getElementById('meta-navbutton-color');
  if (navMeta) {
    navMeta.setAttribute('content', bg);
  }
  document.documentElement.style.colorScheme = theme === 'light' ? 'light' : 'dark';
  document.documentElement.style.backgroundColor = bg;
  if (document.body) {
    document.body.style.backgroundColor = bg;
  }
}

export function applyTheme(theme: ThemeMode) {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-theme', theme);
  // Both 'dark' (Cobalt Dark) and 'vibrant' (Violet Pitch-Black) activate Tailwind dark: utilities
  document.documentElement.classList.toggle('dark', theme === 'dark' || theme === 'vibrant');
  syncSystemBarMeta(theme);
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // ignore storage errors
  }
  window.dispatchEvent(new CustomEvent('oopsmath-theme-change', { detail: theme }));
}

export function useTheme() {
  const [theme, setThemeState] = useState<ThemeMode>(getInitialTheme);

  useEffect(() => {
    const onChange = (e: Event) => {
      const next = (e as CustomEvent<ThemeMode>).detail;
      if (isThemeMode(next)) setThemeState(next);
    };
    window.addEventListener('oopsmath-theme-change', onChange);
    return () => window.removeEventListener('oopsmath-theme-change', onChange);
  }, []);

  const setTheme = (next: ThemeMode) => {
    setThemeState(next);
    applyTheme(next);
  };

  const toggle = () => {
    const order: ThemeMode[] = ['light', 'dark', 'vibrant'];
    const next = order[(order.indexOf(theme) + 1) % order.length];
    setTheme(next);
  };

  return {
    theme,
    isLight: theme === 'light',
    isDark: theme === 'dark' || theme === 'vibrant',
    isCobaltDark: theme === 'dark',
    isVibrant: theme === 'vibrant',
    setTheme,
    toggle,
  };
}
