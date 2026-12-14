/**
 * "Modo dia difícil": one tap simplifies the app until tomorrow morning.
 * The device keeps its own copy (`vela.calmMode`) so the tap works offline;
 * the server's `calmUntil` is the shared truth across devices. A change made
 * here stays `pending` until the server confirms it, and a pending change is
 * never overwritten by what the server says.
 */
export const CALM_KEY = 'vela.calmMode';
export const CALM_EVENT = 'vela:calm-mode';
/** The hour the calm day ends: 06:00 local. */
export const CALM_END_HOUR = 6;

export interface CalmState {
  /** ISO instant the calm mode ends, or null when it is off. */
  until: string | null;
  /** Mudado neste aparelho e ainda não confirmado pelo servidor. */
  pending?: boolean;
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
    const parsed = JSON.parse(raw) as { until?: unknown; pending?: unknown };
    const pending = parsed.pending === true;
    if (typeof parsed.until === 'string' && !Number.isNaN(Date.parse(parsed.until))) return pending ? { until: parsed.until, pending } : { until: parsed.until };
    return pending ? { until: null, pending } : CALM_OFF;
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

function write(next: CalmState): CalmState {
  current = next;
  try {
    localStorage.setItem(CALM_KEY, JSON.stringify(next));
  } catch {
    /* sem armazenamento: vale só nesta sessão */
  }
  listeners.forEach((listener) => listener());
  return next;
}

/**
 * Liga (com um ISO) ou desliga (null) a partir de um toque neste aparelho:
 * fica pendente até o servidor confirmar. Devolve o estado gravado.
 */
export function setCalmUntil(until: string | null): CalmState {
  return write({ until, pending: true });
}

/** O servidor confirmou `until`: deixa de ser pendente (se nada mudou desde então). */
export function markCalmSynced(until: string | null): void {
  if (current.pending && current.until === until) write({ until });
}

/**
 * O que o servidor diz, vindo de outro aparelho. Uma mudança pendente daqui
 * ganha (será enviada); senão vale o servidor, inclusive um dia que já
 * terminou (para todos os aparelhos perguntarem "Como está hoje?").
 */
export function adoptServerCalm(serverUntil: string | null): 'push' | 'adopted' | 'same' {
  if (current.pending) return 'push';
  const until = serverUntil && !Number.isNaN(Date.parse(serverUntil)) ? new Date(serverUntil).toISOString() : null;
  const mine = current.until ? new Date(current.until).toISOString() : null;
  if (until === mine) return 'same';
  write({ until });
  return 'adopted';
}

/** Ao sair da conta: o próximo a entrar neste aparelho não herda o modo (nem um envio pendente). */
export function resetCalmState(): void {
  current = CALM_OFF;
  try {
    localStorage.removeItem(CALM_KEY);
  } catch {
    /* sem armazenamento */
  }
  listeners.forEach((listener) => listener());
}
