import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import ptBR from './locales/pt-BR.json';
import enUS from './locales/en-US.json';

// Traduções extras por área do app (locales/extra/<área>.<idioma>.json),
// mescladas por cima dos arquivos principais. Cada área usa chaves de topo
// próprias, então os arquivos não colidem. Só as telas internas as usam, então
// elas baixam sob demanda (loadAppStrings) e "/", login e páginas legais abrem
// só com os arquivos principais. O que aparece antes de qualquer tela interna
// (ErrorBoundary, LoadingSpinner, toasts) tem de estar nos arquivos principais.
type Dict = Record<string, unknown>;
const extras = import.meta.glob<Dict>('./locales/extra/*.json', { import: 'default' });
const loaded = new Map<string, Promise<void>>();
// Os extras já carregados por idioma: o modo "linguagem literal" precisa
// devolver os textos originais sem recarregar a página.
const loadedExtras = new Map<string, Dict[]>();
// i18next guarda os objetos importados por referência e os altera ao acrescentar
// textos. Passamos cópias ao i18next para manter ptBR/enUS intactos como fonte
// dos textos originais sem serializar/parsear JSON inteiro no boot.
function cloneValue<T>(value: T): T {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(cloneValue) as unknown as T;
  const out: Dict = {};
  for (const [k, v] of Object.entries(value as Dict)) {
    out[k] = cloneValue(v);
  }
  return out as T;
}

const PRISTINE: Record<string, Dict> = {
  'pt-BR': ptBR as Dict,
  'en-US': enUS as Dict,
};

function deepMerge(target: Dict, source: Dict): Dict {
  for (const [key, value] of Object.entries(source)) {
    const current = target[key];
    if (value && typeof value === 'object' && !Array.isArray(value) && current && typeof current === 'object' && !Array.isArray(current)) {
      deepMerge(current as Dict, value as Dict);
    } else {
      target[key] = cloneValue(value);
    }
  }
  return target;
}

/** Os textos originais de um idioma (arquivo principal + extras já carregados). */
export function baseTranslations(lang: string): Dict {
  const merged = deepMerge({}, PRISTINE[lang] ?? PRISTINE['pt-BR']);
  for (const dict of loadedExtras.get(lang) ?? []) deepMerge(merged, dict);
  return merged;
}

function loadExtras(lang: string): Promise<void> {
  let done = loaded.get(lang);
  if (!done) {
    const files = Object.entries(extras).filter(([path]) => path.endsWith(`.${lang}.json`));
    done = Promise.all(files.map(([, load]) => load()))
      .then((dicts) => {
        // Mescla todos os arquivos extras em um único bundle antes de chamar
        // addResourceBundle — dispara 1 evento 'added' (1 re-render e 1 passe
        // do overlay literal) em vez de 34+.
        const merged: Dict = {};
        for (const dict of dicts) deepMerge(merged, dict);
        loadedExtras.set(lang, [...(loadedExtras.get(lang) ?? []), cloneValue(merged)]);
        i18n.addResourceBundle(lang, 'translation', merged, true, true);
      })
      .catch((err) => {
        loaded.delete(lang);
        throw err;
      });
    loaded.set(lang, done);
  }
  return done;
}

/**
 * Carrega os textos das telas internas apenas para o idioma ativo por padrão.
 * Trocar de idioma depois já aciona o carregamento do novo idioma no listener
 * `languageChanged` abaixo.
 */
export function loadAppStrings(
  langs: readonly string[] = [normalizeSupportedLanguage(i18n.resolvedLanguage ?? detectBrowserLanguage())],
): Promise<void> {
  return Promise.all([...new Set(langs)].map(loadExtras)).then(() => undefined);
}

export const SUPPORTED_LANGUAGES = ['pt-BR', 'en-US'] as const;
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

export const LANGUAGE_OVERRIDE_KEY = 'vela-language-override';

export function normalizeSupportedLanguage(lng: string | undefined | null): SupportedLanguage {
  if (typeof lng === 'string' && lng.toLowerCase().startsWith('en')) return 'en-US';
  return 'pt-BR';
}

export function detectBrowserLanguage(nav: Pick<Navigator, 'languages' | 'language'> | undefined = typeof navigator !== 'undefined' ? navigator : undefined): SupportedLanguage {
  if (!nav) return 'pt-BR';
  const candidate = (Array.isArray(nav.languages) && nav.languages[0]) || nav.language;
  return normalizeSupportedLanguage(candidate);
}

export function getExplicitLanguageOverride(storage: Pick<Storage, 'getItem'> | undefined = typeof localStorage !== 'undefined' ? localStorage : undefined): SupportedLanguage | null {
  try {
    const raw = storage?.getItem(LANGUAGE_OVERRIDE_KEY);
    return raw === 'pt-BR' || raw === 'en-US' ? raw : null;
  } catch {
    return null;
  }
}

export function setExplicitLanguageOverride(lang: SupportedLanguage | 'auto'): void {
  try {
    if (lang === 'auto') {
      localStorage.removeItem(LANGUAGE_OVERRIDE_KEY);
      localStorage.removeItem('sensory-profile-language');
    } else {
      localStorage.setItem(LANGUAGE_OVERRIDE_KEY, lang);
    }
  } catch {
    // ignore storage errors
  }
  const target = lang === 'auto' ? detectBrowserLanguage() : lang;
  void i18n.changeLanguage(target);
}

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      'pt-BR': { translation: cloneValue(ptBR as Dict) },
      'en-US': { translation: cloneValue(enUS as Dict) },
    },
    fallbackLng: 'pt-BR',
    supportedLngs: SUPPORTED_LANGUAGES,
    interpolation: { escapeValue: false },
    // Re-renderiza quando loadAppStrings acrescenta textos.
    react: { bindI18nStore: 'added' },
    detection: {
      order: ['localStorage', 'navigator'],
      caches: [],
      lookupLocalStorage: LANGUAGE_OVERRIDE_KEY,
      convertDetectedLanguage: normalizeSupportedLanguage,
    },
  });

// Mantém o atributo lang do <html> em sincronia — importa para leitores de
// tela e para o navegador escolher a ortografia/tradução corretas.
i18n.on('languageChanged', (lng) => {
  if (typeof document !== 'undefined') {
    document.documentElement.lang = normalizeSupportedLanguage(lng);
  }
  // Trocar de idioma dentro do app traz os textos do novo idioma.
  if (loaded.size > 0) void loadAppStrings([normalizeSupportedLanguage(lng)]);
});
if (typeof document !== 'undefined') {
  document.documentElement.lang = normalizeSupportedLanguage(i18n.resolvedLanguage ?? i18n.language);
}

export default i18n;
