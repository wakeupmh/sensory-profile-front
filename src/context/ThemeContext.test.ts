import { describe, expect, it, beforeEach } from 'vitest';
import {
  resolveTheme,
  readStoredThemePreference,
  readStoredAppearance,
  persistAppearance,
  applyThemeAttributes,
  THEME_STORAGE_KEY,
  APPEARANCE_STORAGE_KEY,
  DEFAULT_APPEARANCE,
  ACCENT_RADIX_MAP,
  type AppearancePreferences,
} from './ThemeContext';

describe('resolveTheme', () => {
  it('returns light/dark as-is when preference is explicit, ignoring system', () => {
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });

  it('follows the system preference when set to "system"', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
  });
});

describe('readStoredThemePreference', () => {
  it('defaults to "system" when nothing is stored', () => {
    const storage = { getItem: () => null };
    expect(readStoredThemePreference(storage)).toBe('system');
  });

  it('defaults to "system" for an unrecognized stored value (corrupted/old data)', () => {
    const storage = { getItem: () => 'sepia' };
    expect(readStoredThemePreference(storage)).toBe('system');
  });

  it('returns the stored preference when it is a valid value', () => {
    expect(readStoredThemePreference({ getItem: () => 'light' })).toBe('light');
    expect(readStoredThemePreference({ getItem: () => 'dark' })).toBe('dark');
    expect(readStoredThemePreference({ getItem: () => 'system' })).toBe('system');
  });

  it('reads from real localStorage by default', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    expect(readStoredThemePreference()).toBe('dark');
    localStorage.removeItem(THEME_STORAGE_KEY);
  });
});

describe('THEME_STORAGE_KEY', () => {
  beforeEach(() => localStorage.clear());

  it('is the key ThemeProvider persists to, kept stable for existing users\' saved preference', () => {
    expect(THEME_STORAGE_KEY).toBe('sensory-profile-theme');
  });
});

describe('readStoredAppearance & persistAppearance', () => {
  beforeEach(() => localStorage.clear());

  it('returns DEFAULT_APPEARANCE when nothing is stored', () => {
    expect(readStoredAppearance({ getItem: () => null })).toEqual(DEFAULT_APPEARANCE);
  });

  it('falls back to DEFAULT_APPEARANCE on invalid JSON', () => {
    expect(readStoredAppearance({ getItem: () => '{bad-json' })).toEqual(DEFAULT_APPEARANCE);
  });

  it('falls back per-field when stored values are unrecognized', () => {
    const storage = {
      getItem: () =>
        JSON.stringify({
          visualStyle: 'retro',
          accent: 'lavender',
          textScale: 'huge',
          reducedMotion: true,
        }),
    };
    expect(readStoredAppearance(storage)).toEqual({
      visualStyle: DEFAULT_APPEARANCE.visualStyle,
      accent: 'lavender',
      textScale: DEFAULT_APPEARANCE.textScale,
      reducedMotion: true,
    });
  });

  it('persists and restores a full AppearancePreferences object in localStorage', () => {
    const custom: AppearancePreferences = {
      visualStyle: 'playful',
      accent: 'ocean',
      textScale: 'large',
      reducedMotion: true,
    };
    persistAppearance(custom);
    expect(localStorage.getItem(APPEARANCE_STORAGE_KEY)).toBe(JSON.stringify(custom));
    expect(readStoredAppearance()).toEqual(custom);
  });
});

describe('applyThemeAttributes', () => {
  it('writes all theme & customization data attributes to the root element', () => {
    const el = document.createElement('html');
    applyThemeAttributes(el, 'dark', {
      visualStyle: 'calm',
      accent: 'sage',
      textScale: 'large',
      reducedMotion: true,
    });

    expect(el.dataset.theme).toBe('dark');
    expect(el.dataset.style).toBe('calm');
    expect(el.dataset.accent).toBe('sage');
    expect(el.dataset.textScale).toBe('large');
    expect(el.dataset.reducedMotion).toBe('true');
  });

  it('sets data-reduced-motion to "false" when disabled', () => {
    const el = document.createElement('html');
    applyThemeAttributes(el, 'light', {
      visualStyle: 'playful',
      accent: 'amber',
      textScale: 'normal',
      reducedMotion: false,
    });

    expect(el.dataset.theme).toBe('light');
    expect(el.dataset.style).toBe('playful');
    expect(el.dataset.accent).toBe('amber');
    expect(el.dataset.textScale).toBe('normal');
    expect(el.dataset.reducedMotion).toBe('false');
  });
});

describe('ACCENT_RADIX_MAP', () => {
  it('maps every supported accent palette to a valid Radix accentColor', () => {
    expect(ACCENT_RADIX_MAP).toEqual({
      teal: 'teal',
      lavender: 'violet',
      ocean: 'sky',
      sage: 'jade',
      amber: 'amber',
    });
  });
});
