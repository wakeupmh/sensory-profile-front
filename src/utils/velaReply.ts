import type { AbcData, DailyLog, FoodData, LogData, LogType, MoodData, SleepData } from '../types/logs';

/**
 * O que a Vela responde depois que alguém conta algo: um fato tirado dos
 * próprios registros, ou nada. Nada aqui é opinião, previsão ou cobrança, e
 * num dia difícil não se comemora outra coisa.
 */
export interface VelaReply {
  key: 'food' | 'ateAgain' | 'nights' | 'lighter' | 'betterNight' | 'foodAndSleep' | 'afterHard';
  params?: { food?: string; nights?: number; day?: string };
}

export type SaidLog = { logType: LogType; occurredAt: string; data: LogData };

/** Até onde a resposta olha para trás. */
export const REPLY_WINDOW_DAYS = 30;
const MIN_NIGHTS = 3;

const dayOf = (at: string | Date) => {
  const d = new Date(at);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
};
const dayBefore = (day: Date, n = 1) => new Date(day.getFullYear(), day.getMonth(), day.getDate() - n);
const same = (a: Date, b: Date) => a.getTime() === b.getTime();
const norm = (s: string) => s.trim().toLocaleLowerCase();

const quality = (l: SaidLog) => (l.logType === 'sleep' ? (l.data as SleepData | null)?.quality : undefined);
const level = (l: SaidLog) => (l.logType === 'mood' ? (l.data as MoodData | null)?.level : undefined);
const food = (l: SaidLog) => (l.logType === 'food' ? (l.data as FoodData | null) ?? undefined : undefined);
const refusedAny = (l: SaidLog) => Boolean(food(l)?.refused?.length) || food(l)?.amount === 1;
const isHard = (l: SaidLog) => (level(l) ?? 5) <= 2 || (l.logType === 'abc' && Boolean((l.data as AbcData | null)?.behavior));

export function velaReply(said: SaidLog[], history: Pick<DailyLog, 'logType' | 'occurredAt' | 'data'>[], now: Date = new Date()): VelaReply | null {
  const today = dayOf(now);
  // Contar algo de outro dia não é sobre hoje: as frases abaixo mentiriam.
  const fresh = said.filter((l) => same(dayOf(l.occurredAt), today));
  if (fresh.length === 0) return null;

  // O histórico pode já trazer o que acabou de ser guardado.
  const own = new Set(said.map((l) => `${l.logType}|${Date.parse(l.occurredAt)}`));
  const past = history
    .filter((l) => !own.has(`${l.logType}|${Date.parse(l.occurredAt)}`) && Date.parse(l.occurredAt) <= now.getTime())
    .sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt));
  const on = (day: Date) => past.filter((l) => same(dayOf(l.occurredAt), day));
  /** A noite daquele dia, se há uma só resposta para ela. */
  const nightOf = (day: Date) => {
    const all = [...new Set([...(same(day, today) ? fresh : []), ...on(day)].map(quality).filter((q) => q !== undefined))];
    return all.length === 1 ? all[0] : undefined;
  };
  const yesterday = dayBefore(today);

  if (!fresh.some(isHard)) {
    for (const item of fresh.flatMap((l) => food(l)?.accepted ?? [])) {
      const last = past.find((l) => [...(food(l)?.accepted ?? []), ...(food(l)?.refused ?? [])].some((f) => norm(f) === norm(item)));
      const wasRefused = last && food(last)?.refused?.some((f) => norm(f) === norm(item)) && !food(last)?.accepted?.some((f) => norm(f) === norm(item));
      if (wasRefused) return { key: 'food', params: { food: item.trim() } };
    }

    // Só vale a refeição anterior que disse quanto foi, e só se é recente.
    const lastMeal = past.find((l) => food(l)?.amount);
    if (fresh.some((l) => food(l)?.amount === 3) && lastMeal && food(lastMeal)?.amount === 1 && dayOf(lastMeal.occurredAt) >= yesterday) return { key: 'ateAgain' };

    if (fresh.some((l) => quality(l) === 3) && nightOf(today) === 3) {
      let nights = 1;
      while (nightOf(dayBefore(today, nights)) === 3) nights += 1;
      if (nights >= MIN_NIGHTS) return { key: 'nights', params: { nights } };
    }

    const before = on(yesterday).map(level).find((l) => l !== undefined);
    if (fresh.some((l) => (level(l) ?? 0) >= 4) && before !== undefined && before <= 2) return { key: 'lighter' };

    const lastNight = nightOf(yesterday);
    const tonight = nightOf(today);
    if (fresh.some((l) => quality(l)) && tonight && lastNight && tonight > lastNight) return { key: 'betterNight' };
  }

  if (fresh.some(refusedAny) && nightOf(today) === 1) {
    const last = past.find((l) => refusedAny(l) && !same(dayOf(l.occurredAt), today));
    if (last && nightOf(dayOf(last.occurredAt)) === 1) return { key: 'foodAndSleep' };
  }

  if (fresh.some(isHard)) {
    const hard = past.find((l) => isHard(l) && dayOf(l.occurredAt) < yesterday);
    const recent = past.find((l) => isHard(l) && !same(dayOf(l.occurredAt), today));
    if (hard && hard === recent) {
      const day = dayOf(hard.occurredAt);
      const next = on(dayBefore(day, -1));
      const mood = next.map(level).find((l) => l !== undefined);
      if (mood !== undefined && mood >= 3 && !next.some(isHard)) return { key: 'afterHard', params: { day: hard.occurredAt } };
    }
  }
  return null;
}
