import type { TFunction } from 'i18next';
import type { DailyLog } from '../types/logs';
import { formatLocalDate, todayLocal } from './date';

/** Registros juntos pelo dia do aparelho, na ordem em que a lista já veio. */
export function groupByDay<T extends Pick<DailyLog, 'occurredAt'>>(logs: T[]): { day: string; logs: T[] }[] {
  const days = new Map<string, T[]>();
  for (const log of logs) {
    const day = todayLocal(new Date(log.occurredAt));
    const same = days.get(day);
    if (same) same.push(log);
    else days.set(day, [log]);
  }
  return [...days].map(([day, ofDay]) => ({ day, logs: ofDay }));
}

/** "Hoje", "Ontem", ou "segunda-feira, 21 de dezembro" (com o ano, se for outro). */
export function dayLabel(day: string, lang: string, t: TFunction, now: Date = new Date()): string {
  const today = todayLocal(now);
  if (day === today) return t('tell.days.today');
  if (day === todayLocal(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1))) return t('tell.days.yesterday');
  return formatLocalDate(day, lang, {
    weekday: 'long', day: 'numeric', month: 'long', ...(day.slice(0, 4) === today.slice(0, 4) ? {} : { year: 'numeric' }),
  });
}
