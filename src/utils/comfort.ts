import { useSyncExternalStore } from 'react';
import i18n, { baseTranslations, SUPPORTED_LANGUAGES } from '../i18n';
import ptLiteral from '../i18n/locales/literal/literal.pt-BR.json';
import enLiteral from '../i18n/locales/literal/literal.en-US.json';

/**
 * "Conforto": three switches the carer turns on once, kept on this device.
 * - calmColors: error/warning colours become neutral ink (see styles/comfort.css).
 * - silent: no vibration and no spoken or sound cues.
 * - literal: plain wording instead of figurative wording (i18n overlay).
 */
export const COMFORT_KEY = 'vela.comfort';
export const COMFORT_EVENT = 'vela:comfort';

export interface ComfortPrefs {
  calmColors: boolean;
  silent: boolean;
  literal: boolean;
}

export const DEFAULT_COMFORT: ComfortPrefs = { calmColors: false, silent: false, literal: false };

type Dict = Record<string, unknown>;
const LITERAL: Record<string, Dict> = {
  'pt-BR': ptLiteral as Dict,
  'en-US': enLiteral as Dict,
};

function readStorage(): ComfortPrefs {
  try {
    const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(COMFORT_KEY);
    const parsed = raw ? (JSON.parse(raw) as Partial<ComfortPrefs>) : {};
    return {
      calmColors: parsed.calmColors === true,
      silent: parsed.silent === true,
      literal: parsed.literal === true,
    };
  } catch {
    return { ...DEFAULT_COMFORT };
  }
}

// Cópia em memória: o useSyncExternalStore precisa de um valor estável entre renders.
let current: ComfortPrefs = readStorage();

export function getComfort(): ComfortPrefs {
  return current;
}

/** Só a leitura do que está salvo: usado por haptics e áudio, sem depender de React. */
export function isComfortSilent(): boolean {
  return readStorage().silent;
}

// ─── Linguagem literal (overlay de i18n) ─────────────────────────────

let overlayOn = false;
let applyingOverlay = false;
let listening = false;

function applyLiteralFor(lng: string): void {
  const dict = LITERAL[lng];
  if (!dict) return;
  applyingOverlay = true;
  try {
    // Ligado: textos literais por cima. Desligado: os originais (principal + extras).
    i18n.addResourceBundle(lng, 'translation', overlayOn ? dict : baseTranslations(lng), true, true);
  } finally {
    applyingOverlay = false;
  }
}

function applyLiteralAll(): void {
  for (const lng of SUPPORTED_LANGUAGES) applyLiteralFor(lng);
}

/**
 * Um extra carregado depois (loadAppStrings) sobrescreve as chaves do overlay;
 * e trocar de idioma traz o idioma novo. Nos dois casos o overlay volta a valer.
 */
function listenForLiteral(): void {
  if (listening) return;
  listening = true;
  i18n.on('added', (lng: string) => {
    if (overlayOn && !applyingOverlay) applyLiteralFor(lng);
  });
  i18n.on('languageChanged', (lng: string) => {
    if (overlayOn) applyLiteralFor(lng);
  });
}

export function setLiteralOverlay(on: boolean): void {
  // Desligado e já desligado: nada a restaurar, e o boot não copia os textos à toa.
  if (!on && !overlayOn) return;
  overlayOn = on;
  listenForLiteral();
  applyLiteralAll();
}

// ─── Aplicar no <html> ───────────────────────────────────────────────

export function applyComfortAttributes(prefs: ComfortPrefs, root: HTMLElement | null = typeof document !== 'undefined' ? document.documentElement : null): void {
  if (!root) return;
  if (prefs.calmColors) root.setAttribute('data-comfort-calm-colors', '');
  else root.removeAttribute('data-comfort-calm-colors');
  if (prefs.silent) root.setAttribute('data-comfort-silent', '');
  else root.removeAttribute('data-comfort-silent');
  if (prefs.literal) root.setAttribute('data-comfort-literal', '');
  else root.removeAttribute('data-comfort-literal');
}

/** Lê o que está salvo, aplica no <html> e na linguagem. Chamado no boot e a cada mudança. */
export function applyComfort(prefs: ComfortPrefs = readStorage()): void {
  current = { ...prefs };
  applyComfortAttributes(current);
  setLiteralOverlay(current.literal);
}

export function writeComfort(patch: Partial<ComfortPrefs>): ComfortPrefs {
  const next: ComfortPrefs = { ...current, ...patch };
  try {
    localStorage.setItem(COMFORT_KEY, JSON.stringify(next));
  } catch {
    /* sem armazenamento: vale só nesta sessão */
  }
  applyComfort(next);
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(COMFORT_EVENT));
  return current;
}

function subscribe(onChange: () => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  window.addEventListener(COMFORT_EVENT, onChange);
  return () => window.removeEventListener(COMFORT_EVENT, onChange);
}

export function useComfort(): ComfortPrefs {
  return useSyncExternalStore(subscribe, getComfort, getComfort);
}
