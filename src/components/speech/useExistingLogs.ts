import { useEffect, useRef, useState, type RefObject } from 'react';
import { logApi } from '../../services/api';
import type { DailyLog } from '../../types/logs';
import type { Draft } from './speechDraft';

/** Sono e humor contam para a média do dia; comida e banheiro se repetem mesmo. */
function dayKey(draft: Draft): string | null {
  const { item } = draft;
  if (item.kind !== 'log' || (item.logType !== 'sleep' && item.logType !== 'mood')) return null;
  return [draft.childId, item.logType, item.date].join('|');
}

/**
 * O que o dia já tinha de sono ou humor, para avisar antes de repetir.
 * Acompanha a troca de dia ou de criança no cartão. Cada dia é consultado uma
 * vez só, antes de guardar: o registro recém-guardado não vira "já tinha".
 * Se a consulta falhar não há aviso, e guardar continua possível.
 */
export function useExistingLogs(drafts: Draft[], getTokenRef: RefObject<() => Promise<string | null>>) {
  const [found, setFound] = useState<Record<string, DailyLog>>({});
  const asked = useRef(new Set<string>());

  useEffect(() => {
    for (const draft of drafts) {
      const key = dayKey(draft);
      if (!key || draft.status !== 'idle' || asked.current.has(key)) continue;
      asked.current.add(key);
      const [childId, logType, day] = key.split('|');
      void (async () => {
        try {
          const page = await logApi.getLogs(await getTokenRef.current(), {
            childId,
            logType: logType as DailyLog['logType'],
            from: new Date(`${day}T00:00:00`).toISOString(),
            to: new Date(`${day}T23:59:59.999`).toISOString(),
            limit: 1,
          });
          const latest = page.data?.[0];
          if (latest) setFound((prev) => ({ ...prev, [key]: latest }));
        } catch {
          /* sem o aviso, o registro continua possível */
        }
      })();
    }
  }, [drafts, getTokenRef]);

  return {
    existingFor: (draft: Draft): DailyLog | null => found[dayKey(draft) ?? ''] ?? null,
    /** Outra fala, outra consulta: o dia pode ter mudado desde então. */
    reset: () => {
      asked.current.clear();
      setFound({});
    },
  };
}
