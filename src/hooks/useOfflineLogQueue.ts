import { useCallback, useEffect, useRef, useState } from 'react';
import { logApi } from '../services/api';
import { useAuthContext } from '../context/AuthContext';
import { getDelegateChildId } from '../services/delegateChild';
import {
  belongsTo,
  enqueueOutbox,
  flushOutbox,
  getOutboxEntries,
  isNetworkError,
  LOG_KIND,
  isOutboxHydrated,
  outboxReady,
  registerOutboxSender,
  removeQueuedLog,
  retryOutboxEntry,
  subscribeToLogQueue,
  type OutboxEntry,
  type QueuedLog,
} from '../services/offlineLogQueue';
import type { CreateLogPayload } from '../types/logs';

registerOutboxSender(LOG_KIND, (token, payload, options) =>
  logApi.createLog(token, payload as CreateLogPayload, options),
);

const SYNC_INTERVAL_MS = 30_000;

function isOnline(): boolean {
  return typeof navigator === 'undefined' || navigator.onLine !== false;
}

/**
 * Caixa de saída offline, para qualquer criação (registro diário hoje; um
 * registro rápido ou outro tipo amanhã, com registerOutboxSender).
 *
 * Sincroniza sozinha ao montar, quando a sessão resolve, quando a conexão
 * volta, quando o app volta ao foco e a cada 30 s (respeitando o backoff de
 * cada entrada). Só envia o que esta conta fez neste mesmo modo.
 *
 * - Falha passageira (rede, 5xx, 401/408/429): espera e tenta de novo.
 * - Recusa definitiva: a entrada fica, marcada como falha; a pessoa tenta de
 *   novo (`retry`) ou descarta (`discard`). `onRejected` avisa.
 */
export function useOfflineLogQueue({ onRejected }: { onRejected?: (count: number) => void } = {}) {
  const { getToken, session } = useAuthContext();
  const userId = session?.user?.id ?? null;
  const userIdRef = useRef(userId);
  userIdRef.current = userId;
  const onRejectedRef = useRef(onRejected);
  onRejectedRef.current = onRejected;
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const [entries, setEntries] = useState<OutboxEntry[]>(() => getOutboxEntries());
  const [syncing, setSyncing] = useState(false);
  const [online, setOnline] = useState(isOnline);

  useEffect(() => subscribeToLogQueue(() => setEntries(getOutboxEntries())), []);

  const ownerNow = () => {
    const current = userIdRef.current;
    return current ? { userId: current, delegateChildId: getDelegateChildId() } : null;
  };

  const runFlush = useCallback(async (force: boolean) => {
    const owner = ownerNow();
    if (!owner) return;
    setSyncing(true);
    try {
      const { failed } = await flushOutbox(owner, () => getTokenRef.current(), { force });
      if (failed > 0) onRejectedRef.current?.(failed);
    } catch {
      // Sem token ou rede no meio: os registros continuam na fila e a
      // próxima tentativa (online, foco, intervalo) leva de novo.
    } finally {
      setSyncing(false);
    }
  }, []);

  /** Sincroniza já, ignorando o backoff (botão "Sincronizar agora"). */
  const flush = useCallback(() => runFlush(true), [runFlush]);
  const autoFlush = useCallback(() => {
    if (isOnline()) void runFlush(false);
  }, [runFlush]);

  useEffect(() => {
    if (!userId) return;
    void runFlush(false);
    if (isOutboxHydrated()) return;
    // IndexedDB carrega depois da montagem: sincroniza o que ele trouxer.
    let active = true;
    void outboxReady().then(() => {
      if (active) void runFlush(false);
    });
    return () => {
      active = false;
    };
  }, [userId, runFlush]);

  useEffect(() => {
    const onOnline = () => {
      setOnline(true);
      void runFlush(true);
    };
    const onOffline = () => setOnline(false);
    const onVisible = () => {
      if (document.visibilityState === 'visible') autoFlush();
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('focus', autoFlush);
    document.addEventListener('visibilitychange', onVisible);
    const timer = window.setInterval(autoFlush, SYNC_INTERVAL_MS);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('focus', autoFlush);
      document.removeEventListener('visibilitychange', onVisible);
      window.clearInterval(timer);
    };
  }, [runFlush, autoFlush]);

  /** Guarda uma criação de qualquer tipo na caixa de saída. */
  const enqueueKind = useCallback(
    <P,>(kind: string, payload: P, options?: { idempotencyKey?: string }): OutboxEntry<P> | null => {
      const owner = ownerNow();
      return owner ? enqueueOutbox(kind, payload, owner, options) : null;
    },
    [],
  );

  const enqueue = useCallback(
    (payload: CreateLogPayload) => enqueueKind(LOG_KIND, payload) as QueuedLog | null,
    [enqueueKind],
  );

  /**
   * Tenta criar agora; sem rede, guarda na caixa de saída e devolve
   * `{ queued }`. Outros erros sobem. O `sender` do tipo precisa estar registrado.
   */
  const submit = useCallback(
    async <P, R>(
      kind: string,
      payload: P,
      send: (token: string | null) => Promise<R>,
      options?: { idempotencyKey?: string },
    ) => {
      try {
        const token = await getTokenRef.current();
        return { queued: null, result: await send(token) } as const;
      } catch (err) {
        if (!isNetworkError(err)) throw err;
        const queued = enqueueKind(kind, payload, options);
        if (!queued) throw err;
        return { queued, result: null } as const;
      }
    },
    [enqueueKind],
  );

  const owner = userId ? { userId, delegateChildId: getDelegateChildId() } : null;
  const mine = owner ? entries.filter((entry) => belongsTo(entry, owner)) : [];
  const failedCount = mine.filter((e) => e.status === 'failed').length;

  return {
    /** Entradas desta conta (pendentes e recusadas). */
    entries: mine,
    queuedCount: mine.length - failedCount,
    failedCount,
    online,
    syncing,
    flush,
    enqueue,
    enqueueKind,
    submit,
    retry: useCallback((id: string) => {
      retryOutboxEntry(id);
      void runFlush(true);
    }, [runFlush]),
    discard: useCallback((id: string) => removeQueuedLog(id), []),
  };
}

/** Nome genérico para outros recursos (ex.: registro rápido). */
export const useOutbox = useOfflineLogQueue;
