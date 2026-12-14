import { localDay } from '../../utils/carerCheckIn';

/**
 * "Cuidar de quem cuida": the last few days of the carer's own check-ins have
 * been heavy. Pure: the same entries and `now` always give the same answer.
 * Level 1 = rough sea, 5 = calm. Heavy when at least 3 of the last 4 check-in
 * days (all within the last 5 days) are level 2 or lower.
 */
export const HEAVY_LEVEL_MAX = 2;
export const HEAVY_MIN_DAYS = 3;
export const RECENT_DAYS = 4;
export const WINDOW_DAYS = 5;
export const SNOOZE_DAYS = 7;
export const HEAVY_SNOOZE_KEY = 'vela.carerHeavy.snoozeUntil';

export interface CarerEntryLike {
  level: number;
  createdAt: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function isHeavyStretch(entries: readonly CarerEntryLike[], now: Date): boolean {
  const end = now.getTime();
  const start = end - WINDOW_DAYS * DAY_MS;
  const inWindow = entries
    .map((e) => ({ level: e.level, at: Date.parse(e.createdAt) }))
    .filter((e) => !Number.isNaN(e.at) && e.at <= end && e.at >= start)
    .sort((a, b) => b.at - a.at);

  // Um registro por dia: o mais recente de cada dia do calendário do aparelho.
  const seenDays = new Set<string>();
  const levels: number[] = [];
  for (const entry of inWindow) {
    const day = localDay(new Date(entry.at));
    if (seenDays.has(day)) continue;
    seenDays.add(day);
    levels.push(entry.level);
    if (levels.length === RECENT_DAYS) break;
  }
  return levels.filter((level) => level <= HEAVY_LEVEL_MAX).length >= HEAVY_MIN_DAYS;
}

type Store = Pick<Storage, 'getItem' | 'setItem'>;

const defaultStore = (): Store | null => {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
};

/** "Agora não": o cartão some por 7 dias. */
export function snoozeHeavyCard(now: Date, store: Store | null = defaultStore()): void {
  try {
    store?.setItem(HEAVY_SNOOZE_KEY, new Date(now.getTime() + SNOOZE_DAYS * DAY_MS).toISOString());
  } catch {
    /* sem armazenamento: o cartão volta na próxima vez */
  }
}

export function isHeavyCardSnoozed(now: Date, store: Store | null = defaultStore()): boolean {
  try {
    const until = Date.parse(store?.getItem(HEAVY_SNOOZE_KEY) ?? '');
    return !Number.isNaN(until) && now.getTime() < until;
  } catch {
    return false;
  }
}
