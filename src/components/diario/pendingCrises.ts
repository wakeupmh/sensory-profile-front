import type { AbcData, DailyLog } from '../../types/logs';
import { normalizeForMatch } from '../papeis/text';

/** Rótulos que o one-tap salva para uma crise sem detalhes (pt-BR e en-US). */
const CRISIS_BEHAVIORS = ['crise', 'meltdown'];
const NOT_INFORMED_ANTECEDENTS = ['nao informado', 'not provided'];

const DAY_MS = 24 * 60 * 60 * 1000;
export const PENDING_CRISES_MAX = 3;

/** Chave de comparação: sem acento, sem maiúscula, espaços colapsados. */
function labelKey(value: unknown): string {
  if (typeof value !== 'string') return '';
  return normalizeForMatch(value).replace(/\s+/g, ' ').trim();
}

/**
 * Uma crise "pendente" é um registro ABC salvo com um toque: o comportamento é a crise
 * e o antecedente ainda diz "não informado". Quem tem mais o que contar pode completar depois.
 */
export function isPendingCrisis(log: DailyLog): boolean {
  if (log.logType !== 'abc') return false;
  const data = log.data as Partial<AbcData> | null | undefined;
  if (!data || typeof data !== 'object') return false;
  return CRISIS_BEHAVIORS.includes(labelKey(data.behavior))
    && NOT_INFORMED_ANTECEDENTS.includes(labelKey(data.antecedent));
}

/**
 * Crises pendentes dos últimos `days` dias (até `now`), mais recentes primeiro,
 * no máximo três. `now` é um timestamp em milissegundos.
 */
export function pendingCrises(logs: DailyLog[], now: number, days = 7): DailyLog[] {
  const cutoff = now - days * DAY_MS;
  return logs
    .filter((log) => {
      if (!isPendingCrisis(log)) return false;
      const at = Date.parse(log.occurredAt);
      return Number.isFinite(at) && at >= cutoff && at <= now;
    })
    .sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt))
    .slice(0, PENDING_CRISES_MAX);
}
