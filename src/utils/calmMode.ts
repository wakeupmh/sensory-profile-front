/**
 * "Modo dia difícil": one tap simplifies the app until tomorrow morning.
 * State lives on this device (`vela.calmMode`); the server gets the same
 * `calmUntil` best-effort so the daily digest holds back everything but
 * medication while it is on.
 */
export const CALM_KEY = 'vela.calmMode';
export const CALM_EVENT = 'vela:calm-mode';
/** The hour the calm day ends: 06:00 local. */
export const CALM_END_HOUR = 6;

export interface CalmState {
  /** ISO instant the calm mode ends, or null when it is off. */
  until: string | null;
}

export const CALM_OFF: CalmState = { until: null };

/**
 * The next 06:00 after `now`, in the device's own time zone. Turning on at
 * 23:00 gives 7 hours; turning on at 05:00 gives 25. Always under the 48h
 * ceiling the server accepts.
 */
export function calmUntilFrom(now: Date): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, CALM_END_HOUR, 0, 0, 0);
}

export function isCalmActive(state: CalmState, now: Date): boolean {
  return state.until !== null && Date.parse(state.until) > now.getTime();
}

/** The calm day has ended: the app asks once how today is. */
export function isCalmExpired(state: CalmState, now: Date): boolean {
  return state.until !== null && Date.parse(state.until) <= now.getTime();
}

function readStorage(): CalmState {
  try {
    const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(CALM_KEY);
    if (!raw) return CALM_OFF;
    const parsed = JSON.parse(raw) as { until?: unknown };
    return typeof parsed.until === 'string' && !Number.isNaN(Date.parse(parsed.until)) ? { until: parsed.until } : CALM_OFF;
  } catch {
    return CALM_OFF;
  }
}

// Cópia em memória para o useSyncExternalStore: o mesmo objeto enquanto nada muda.
let current: CalmState = readStorage();
const listeners = new Set<() => void>();

export function getCalmState(): CalmState {
  return current;
}

export function subscribeCalm(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Liga (com um ISO) ou desliga (null). Devolve o estado gravado. */
export function setCalmUntil(until: string | null): CalmState {
  const next: CalmState = until ? { until } : CALM_OFF;
  current = next;
  try {
    localStorage.setItem(CALM_KEY, JSON.stringify(next));
  } catch {
    /* sem armazenamento: vale só nesta sessão */
  }
  listeners.forEach((listener) => listener());
  return next;
}
