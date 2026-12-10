import { useEffect, useState, type MutableRefObject } from 'react';
import { dailyReportApi } from '../services/api';
import type { DailyReport } from '../types/dailyReports';

/** Transcrever alguns minutos leva dezenas de segundos; 4s é o meio-termo. */
const POLL_INTERVAL_MS = 4000;
/** Teto do afastamento depois de falhas seguidas. */
const MAX_POLL_INTERVAL_MS = 60000;
/**
 * Depois disto o relato provavelmente travou no servidor. Transcrever alguns
 * minutos de áudio não leva cinco — insistir para sempre só gasta bateria e
 * requisição, e esconde do cuidador que algo deu errado.
 */
const POLL_TIMEOUT_MS = 5 * 60 * 1000;

export function useTranscriptionPolling(
  reports: DailyReport[],
  setReports: (update: (previous: DailyReport[]) => DailyReport[]) => void,
  getTokenRef: MutableRefObject<() => Promise<string | null>>,
): boolean {
  const [pollTimedOut, setPollTimedOut] = useState(false);

  // Enquanto houver relato transcrevendo, o backend só avança o estado quando
  // é consultado — por isso o polling vive aqui e não numa fila no servidor.
  const transcribingKey = reports
    .filter((r) => r.status === 'transcribing')
    .map((r) => r.id)
    .join(',');

  useEffect(() => {
    setPollTimedOut(false);
  }, [transcribingKey]);

  useEffect(() => {
    if (!transcribingKey) return;
    const ids = transcribingKey.split(',');
    let cancelled = false;
    let timer: number | undefined;
    const startedAt = Date.now();
    let consecutiveFailures = 0;

    const tick = async () => {
      if (cancelled) return;

      // Aba escondida não precisa de polling: num PWA instalado isto acordava
      // o rádio a cada 4 segundos, indefinidamente, com a tela apagada.
      if (document.visibilityState === 'hidden') return schedule(POLL_INTERVAL_MS);

      // Um relato que trava no servidor (job morto) fazia o cliente consultar
      // para sempre. Passado o teto, para e diz que parou.
      if (Date.now() - startedAt > POLL_TIMEOUT_MS) {
        if (!cancelled) setPollTimedOut(true);
        return;
      }

      try {
        const token = await getTokenRef.current();
        const updated = await Promise.all(ids.map((id) => dailyReportApi.get(token, id)));
        if (cancelled) return;
        consecutiveFailures = 0;
        setReports((prev) => {
          let changed = false;
          const next = prev.map((r) => {
            const fresh = updated.find((u) => u.id === r.id);
            if (!fresh || fresh.updatedAt === r.updatedAt) return r;
            changed = true;
            return fresh;
          });
          return changed ? next : prev;
        });
      } catch {
        consecutiveFailures += 1;
      }
      schedule(Math.min(POLL_INTERVAL_MS * 2 ** consecutiveFailures, MAX_POLL_INTERVAL_MS));
    };

    function schedule(delay: number) {
      if (!cancelled) timer = window.setTimeout(tick, delay);
    }

    schedule(POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [transcribingKey, getTokenRef, setReports]);

  return pollTimedOut;
}
