import { useCallback, useEffect, useRef, useState } from 'react';
import { logApi } from '../services/api';
import { useAuthContext } from '../context/AuthContext';
import { getDelegateChildId } from '../services/delegateChild';
import {
  belongsTo,
  getQueuedLogs,
  isPermanentRejection,
  pruneOwnerlessLogs,
  queueLog,
  removeQueuedLog,
  subscribeToLogQueue,
  type QueuedLog,
} from '../services/offlineLogQueue';
import type { CreateLogPayload } from '../types/logs';

async function withCrossTabLock(fn: () => Promise<void>): Promise<void> {
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
  if (locks?.request) {
    await locks.request('offline-log-queue-flush', { ifAvailable: true }, async (lock) => {
      if (!lock) return;
      await fn();
    });
    return;
  }
  await fn();
}

/**
 * Mantém a fila de registros criados offline sincronizada: tenta reenviar
 * ao montar, quando a sessão resolve e sempre que a conexão volta (evento "online"),
 * em ordem, um de cada vez, e só os feitos por esta conta neste mesmo modo (cuidador ou não).
 *
 * - Falha passageira (rede, 5xx, 401/408/429): para e tenta de novo depois.
 * - Recusa definitiva do servidor: descarta aquele registro, segue a fila e
 *   avisa por `onRejected` — antes um registro assim travava todos os outros.
 */
export function useOfflineLogQueue({ onRejected }: { onRejected?: (count: number) => void } = {}) {
  const { getToken, session } = useAuthContext();
  const userId = session?.user?.id ?? null;
  const userIdRef = useRef(userId);
  userIdRef.current = userId;
  const onRejectedRef = useRef(onRejected);
  onRejectedRef.current = onRejected;
  const [queue, setQueue] = useState<QueuedLog[]>(() => getQueuedLogs());
  const [syncing, setSyncing] = useState(false);
  // Guarda em ref: o listener de "online" é registrado uma única vez e enxergava
  // sempre `syncing === false`, então dois envios simultâneos criavam o mesmo
  // registro duas vezes no servidor.
  const syncingRef = useRef(false);
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;

  useEffect(() => subscribeToLogQueue(() => setQueue(getQueuedLogs())), []);

  const flush = useCallback(async () => {
    const currentUser = userIdRef.current;
    if (syncingRef.current || !currentUser) return;
    pruneOwnerlessLogs();
    const owner = { userId: currentUser, delegateChildId: getDelegateChildId() };
    const pending = getQueuedLogs().filter((entry) => belongsTo(entry, owner));
    if (pending.length === 0) return;
    syncingRef.current = true;
    setSyncing(true);
    try {
      await withCrossTabLock(async () => {
        const freshPending = getQueuedLogs().filter((entry) => belongsTo(entry, owner));
        if (freshPending.length === 0) return;
        const token = await getTokenRef.current();
        let rejected = 0;
        for (const entry of freshPending) {
          try {
            await logApi.createLog(
              token,
              entry.payload,
              entry.idempotencyKey ? { idempotencyKey: entry.idempotencyKey } : undefined,
            );
            removeQueuedLog(entry.id);
          } catch (err) {
            if (!isPermanentRejection(err)) break;
            removeQueuedLog(entry.id);
            rejected++;
          }
        }
        if (rejected > 0) onRejectedRef.current?.(rejected);
      });
    } finally {
      syncingRef.current = false;
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    if (userId) flush();
  }, [userId, flush]);

  useEffect(() => {
    window.addEventListener('online', flush);
    return () => window.removeEventListener('online', flush);
  }, [flush]);

  const enqueue = useCallback((payload: CreateLogPayload): QueuedLog | null => {
    const currentUser = userIdRef.current;
    if (!currentUser) return null;
    return queueLog(payload, { userId: currentUser, delegateChildId: getDelegateChildId() });
  }, []);

  const pendingHere = userId
    ? queue.filter((entry) => belongsTo(entry, { userId, delegateChildId: getDelegateChildId() })).length
    : 0;

  return { queuedCount: pendingHere, syncing, flush, enqueue };
}
