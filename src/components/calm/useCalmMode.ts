import { useCallback, useEffect, useReducer, useRef, useSyncExternalStore } from 'react';
import { useAuthContext } from '../../context/AuthContext';
import { notificationApi } from '../../services/api';
import {
  adoptServerCalm,
  calmUntilFrom,
  getCalmState,
  isCalmActive,
  isCalmExpired,
  markCalmSynced,
  setCalmUntil,
  subscribeCalm,
} from '../../utils/calmMode';

/**
 * The "dia difícil" switch for any screen. Local state first (it works
 * offline); the server copy is best-effort and never blocks the tap.
 */
export function useCalmMode() {
  const state = useSyncExternalStore(subscribeCalm, getCalmState, getCalmState);
  const { getToken } = useAuthContext();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const [, tick] = useReducer((n: number) => n + 1, 0);

  // Re-render when the calm day ends while the app stays open.
  useEffect(() => {
    if (!state.until) return;
    const ms = Date.parse(state.until) - Date.now();
    if (ms <= 0) return;
    const id = window.setTimeout(tick, Math.min(ms + 50, 2 ** 31 - 1));
    return () => window.clearTimeout(id);
  }, [state.until]);

  const now = new Date();
  const active = isCalmActive(state, now);
  const expired = isCalmExpired(state, now);

  const sync = useCallback((until: string | null) => {
    void getTokenRef
      .current()
      .then((token) => notificationApi.setCalmUntil(token, until))
      .then(() => markCalmSynced(until))
      .catch(() => undefined);
  }, []);

  /** Liga até amanhã às 06:00 (também serve de "Mais um dia"). */
  const turnOn = useCallback(() => {
    const until = calmUntilFrom(new Date()).toISOString();
    setCalmUntil(until);
    sync(until);
  }, [sync]);

  /** Desliga: volta ao normal. */
  const turnOff = useCallback(() => {
    setCalmUntil(null);
    sync(null);
  }, [sync]);

  return { until: state.until, active, expired, turnOn, turnOff, extend: turnOn };
}

/**
 * Mantém o modo igual em todos os aparelhos: ao abrir o app e ao voltar para
 * ele, envia o que ficou pendente aqui ou adota o que mudou em outro aparelho.
 * Montado uma vez (no CalmBanner, dentro do Layout).
 */
export function useCalmServerSync() {
  const { getToken, session } = useAuthContext();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const signedIn = Boolean(session);

  useEffect(() => {
    if (!signedIn) return;
    let cancelled = false;
    const run = async () => {
      try {
        const token = await getTokenRef.current();
        const pending = getCalmState();
        if (pending.pending) {
          await notificationApi.setCalmUntil(token, pending.until);
          if (!cancelled) markCalmSynced(pending.until);
          return;
        }
        const prefs = await notificationApi.getPreferences(token);
        if (cancelled) return;
        if (adoptServerCalm(prefs.calmUntil ?? null) === 'push') {
          const now = getCalmState();
          await notificationApi.setCalmUntil(token, now.until);
          if (!cancelled) markCalmSynced(now.until);
        }
      } catch {
        /* sem rede: o aparelho segue com o que tem e tenta de novo depois */
      }
    };
    void run();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void run();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [signedIn]);
}
