import { describe, expect, it, vi } from 'vitest';
import i18n, {
  baseTranslations,
  detectBrowserLanguage,
  getExplicitLanguageOverride,
  LANGUAGE_OVERRIDE_KEY,
  normalizeSupportedLanguage,
} from './index';

describe('i18n browser language auto-detection', () => {
  it('maps en* languages to en-US and pt* or other/missing languages to pt-BR', () => {
    expect(normalizeSupportedLanguage('en')).toBe('en-US');
    expect(normalizeSupportedLanguage('en-GB')).toBe('en-US');
    expect(normalizeSupportedLanguage('en-US')).toBe('en-US');
    expect(normalizeSupportedLanguage('pt')).toBe('pt-BR');
    expect(normalizeSupportedLanguage('pt-BR')).toBe('pt-BR');
    expect(normalizeSupportedLanguage('pt-PT')).toBe('pt-BR');
    expect(normalizeSupportedLanguage('es-ES')).toBe('pt-BR');
    expect(normalizeSupportedLanguage(undefined)).toBe('pt-BR');
  });

  it('detects from navigator.languages[0] first, then navigator.language', () => {
    expect(detectBrowserLanguage({ languages: ['en-GB', 'pt-BR'], language: 'pt-BR' })).toBe('en-US');
    expect(detectBrowserLanguage({ languages: ['pt-PT', 'en-US'], language: 'en-US' })).toBe('pt-BR');
    expect(detectBrowserLanguage({ languages: [], language: 'en' })).toBe('en-US');
    expect(detectBrowserLanguage({ languages: [], language: 'fr-FR' })).toBe('pt-BR');
  });

  it('reads only explicit language overrides from storage', () => {
    const mockStorage = {
      getItem: (key: string) => (key === LANGUAGE_OVERRIDE_KEY ? 'en-US' : null),
    };
    expect(getExplicitLanguageOverride(mockStorage)).toBe('en-US');
    expect(getExplicitLanguageOverride({ getItem: () => 'invalid' })).toBeNull();
    expect(getExplicitLanguageOverride({ getItem: () => null })).toBeNull();
  });

  it('loads only the active language extras by default and emits a single added event', async () => {
    vi.resetModules();
    const fresh = await import('./index');
    await fresh.default.changeLanguage('pt-BR');
    const addedLangs: string[] = [];
    const onAdded = (lng: string) => {
      addedLangs.push(lng);
    };
    fresh.default.store.on('added', onAdded);
    try {
      await fresh.loadAppStrings();
    } finally {
      fresh.default.store.off('added', onAdded);
    }

    expect(addedLangs).toEqual(['pt-BR']);
    expect(fresh.default.hasResourceBundle('pt-BR', 'translation')).toBe(true);
    expect(fresh.default.t('carer.hint', { lng: 'pt-BR' })).not.toBe('carer.hint');
    // Inactive language extras were NOT eagerly loaded.
    expect(fresh.default.exists('carer.hint', { lng: 'en-US', fallbackLng: false })).toBe(false);
    // Original baseTranslations stays intact without mutating the imported JSON.
    const base = fresh.baseTranslations('pt-BR') as { sky?: { hint?: string } };
    expect(base.sky?.hint).toBe('Arraste a vela ou toque no mar');
  });

  it('exposes baseTranslations with loaded extras without mutating pristine base', () => {
    const base = baseTranslations('pt-BR') as { sky?: { hint?: string }; carer?: { hint?: string } };
    expect(base.sky?.hint).toBe('Arraste a vela ou toque no mar');
    expect(base.carer?.hint).toBeDefined();
    expect(i18n.isInitialized).toBe(true);
  });
});
