import { describe, expect, it } from 'vitest';
import {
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
});
