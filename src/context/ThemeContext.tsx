/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Theme } from '@radix-ui/themes';

export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';
export type VisualStyle = 'calm' | 'playful';
export type AccentPalette = 'teal' | 'lavender' | 'ocean' | 'sage' | 'amber';
export type TextScale = 'normal' | 'large';

export interface AppearancePreferences {
  visualStyle: VisualStyle;
  accent: AccentPalette;
  textScale: TextScale;
  reducedMotion: boolean;
}

export const THEME_STORAGE_KEY = 'sensory-profile-theme';
export const APPEARANCE_STORAGE_KEY = 'sensory-profile-appearance';

export const DEFAULT_APPEARANCE: AppearancePreferences = {
  visualStyle: 'calm',
  accent: 'teal',
  textScale: 'normal',
  reducedMotion: false,
};

export const ACCENT_RADIX_MAP: Record<AccentPalette, 'teal' | 'violet' | 'sky' | 'jade' | 'amber'> = {
  teal: 'teal',
  lavender: 'violet',
  ocean: 'sky',
  sage: 'jade',
  amber: 'amber',
};

const VALID_VISUAL_STYLES: readonly VisualStyle[] = ['calm', 'playful'];
const VALID_ACCENTS: readonly AccentPalette[] = ['teal', 'lavender', 'ocean', 'sage', 'amber'];
const VALID_TEXT_SCALES: readonly TextScale[] = ['normal', 'large'];

const LIGHT_THEME_COLOR = '#FFFEF5';
const DARK_THEME_COLOR = '#0E1015';

export function resolveTheme(preference: ThemePreference, systemPrefersDark: boolean): ResolvedTheme {
  if (preference === 'system') return systemPrefersDark ? 'dark' : 'light';
  return preference;
}

export function readStoredThemePreference(storage: Pick<Storage, 'getItem'> = localStorage): ThemePreference {
  try {
    const stored = storage.getItem(THEME_STORAGE_KEY);
    return stored === 'light' || stored === 'dark' || stored === 'system' ? stored : 'system';
  } catch {
    return 'system';
  }
}

export function readStoredAppearance(storage: Pick<Storage, 'getItem'> = localStorage): AppearancePreferences {
  try {
    const raw = storage.getItem(APPEARANCE_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_APPEARANCE };
    const parsed = JSON.parse(raw) as Partial<Record<keyof AppearancePreferences, unknown>>;
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_APPEARANCE };

    const visualStyle =
      typeof parsed.visualStyle === 'string' && (VALID_VISUAL_STYLES as readonly string[]).includes(parsed.visualStyle)
        ? (parsed.visualStyle as VisualStyle)
        : DEFAULT_APPEARANCE.visualStyle;

    const accent =
      typeof parsed.accent === 'string' && (VALID_ACCENTS as readonly string[]).includes(parsed.accent)
        ? (parsed.accent as AccentPalette)
        : DEFAULT_APPEARANCE.accent;

    const textScale =
      typeof parsed.textScale === 'string' && (VALID_TEXT_SCALES as readonly string[]).includes(parsed.textScale)
        ? (parsed.textScale as TextScale)
        : DEFAULT_APPEARANCE.textScale;

    const reducedMotion =
      typeof parsed.reducedMotion === 'boolean'
        ? parsed.reducedMotion
        : DEFAULT_APPEARANCE.reducedMotion;

    return { visualStyle, accent, textScale, reducedMotion };
  } catch {
    return { ...DEFAULT_APPEARANCE };
  }
}

export function persistAppearance(
  appearance: AppearancePreferences,
  storage: Pick<Storage, 'setItem'> = localStorage,
): void {
  try {
    storage.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify(appearance));
  } catch {
    // Ignore storage quota/private-mode errors
  }
}

export function applyThemeAttributes(
  root: HTMLElement,
  resolvedTheme: ResolvedTheme,
  appearance: AppearancePreferences,
): void {
  root.dataset.theme = resolvedTheme;
  root.dataset.style = appearance.visualStyle;
  root.dataset.accent = appearance.accent;
  root.dataset.textScale = appearance.textScale;
  root.dataset.reducedMotion = appearance.reducedMotion ? 'true' : 'false';
}

interface ThemeApi {
  theme: ThemePreference;
  resolvedTheme: ResolvedTheme;
  setTheme: (theme: ThemePreference) => void;
  visualStyle: VisualStyle;
  setVisualStyle: (style: VisualStyle) => void;
  accent: AccentPalette;
  setAccent: (accent: AccentPalette) => void;
  textScale: TextScale;
  setTextScale: (scale: TextScale) => void;
  reducedMotion: boolean;
  setReducedMotion: (enabled: boolean) => void;
  resetAppearance: () => void;
}

const ThemeContext = createContext<ThemeApi | null>(null);

export function useTheme(): ThemeApi {
  const api = useContext(ThemeContext);
  if (!api) throw new Error('useTheme deve ser usado dentro de <ThemeProvider>');
  return api;
}

export function useOptionalTheme(): ThemeApi | null {
  return useContext(ThemeContext);
}

/**
 * Fonte única de verdade para aparência (tema claro/escuro/sistema, estilo
 * visual calmo/vibrante, paleta de destaque, tamanho de texto e redução de
 * movimento): grava data-* no <html> (consumidos por src/index.css) e
 * sincroniza o Radix Theme para manter todos os componentes em harmonia.
 */
export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<ThemePreference>(() => readStoredThemePreference());
  const [appearance, setAppearance] = useState<AppearancePreferences>(() => readStoredAppearance());
  const [systemPrefersDark, setSystemPrefersDark] = useState(
    () => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches,
  );

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);

  const resolvedTheme = resolveTheme(theme, systemPrefersDark);

  useEffect(() => {
    applyThemeAttributes(document.documentElement, resolvedTheme, appearance);
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', resolvedTheme === 'dark' ? DARK_THEME_COLOR : LIGHT_THEME_COLOR);
  }, [resolvedTheme, appearance]);

  const setTheme = useCallback((next: ThemePreference) => {
    setThemeState(next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const updateAppearance = useCallback((patch: Partial<AppearancePreferences>) => {
    setAppearance((prev) => {
      const next = { ...prev, ...patch };
      persistAppearance(next);
      return next;
    });
  }, []);

  const setVisualStyle = useCallback(
    (visualStyle: VisualStyle) => updateAppearance({ visualStyle }),
    [updateAppearance],
  );

  const setAccent = useCallback(
    (accent: AccentPalette) => updateAppearance({ accent }),
    [updateAppearance],
  );

  const setTextScale = useCallback(
    (textScale: TextScale) => updateAppearance({ textScale }),
    [updateAppearance],
  );

  const setReducedMotion = useCallback(
    (reducedMotion: boolean) => updateAppearance({ reducedMotion }),
    [updateAppearance],
  );

  const resetAppearance = useCallback(() => {
    setTheme('system');
    setAppearance({ ...DEFAULT_APPEARANCE });
    persistAppearance(DEFAULT_APPEARANCE);
  }, [setTheme]);

  const api = useMemo<ThemeApi>(
    () => ({
      theme,
      resolvedTheme,
      setTheme,
      visualStyle: appearance.visualStyle,
      setVisualStyle,
      accent: appearance.accent,
      setAccent,
      textScale: appearance.textScale,
      setTextScale,
      reducedMotion: appearance.reducedMotion,
      setReducedMotion,
      resetAppearance,
    }),
    [
      theme,
      resolvedTheme,
      setTheme,
      appearance,
      setVisualStyle,
      setAccent,
      setTextScale,
      setReducedMotion,
      resetAppearance,
    ],
  );

  return (
    <ThemeContext.Provider value={api}>
      <Theme
        accentColor={ACCENT_RADIX_MAP[appearance.accent]}
        grayColor={resolvedTheme === 'dark' ? 'slate' : 'sand'}
        radius="large"
        scaling={appearance.textScale === 'large' ? '110%' : '100%'}
        appearance={resolvedTheme}
      >
        {children}
      </Theme>
    </ThemeContext.Provider>
  );
};
