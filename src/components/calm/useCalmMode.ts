import { useCallback, useEffect, useReducer, useRef, useSyncExternalStore } from 'react';
import { useAuthContext } from '../../context/AuthContext';
import { notificationApi } from '../../services/api';
import {
  calmUntilFrom,
  getCalmState,
  isCalmActive,
  isCalmExpired,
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
