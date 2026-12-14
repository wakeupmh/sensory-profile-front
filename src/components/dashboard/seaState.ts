import type { DailyLog, LogType } from '../../types/logs';

/**
 * The sea on the home sky reflects the child's last week, quietly.
 *
 * Only two kinds of log count: mood (1–5) and ABC/crisis entries. Everything
 * else (sleep, food, toileting) says nothing about the sea.
 *
 * Rules, in order:
 * 1. Days: a calendar day (local time) counts when it has at least one mood
 *    or ABC log inside the last SEA_WINDOW_DAYS days, today included.
 * 2. Thin data: fewer than MIN_SAMPLE_DAYS such days → 'steady'. No
 *    judgement on a week we barely saw.
 * 3. Otherwise, with `avg` the mean mood level (NEUTRAL_MOOD when the week
 *    has no mood logs, so only crises can move the sea) and `crises` the
 *    number of ABC logs in the window:
 *      - rough:  avg < 2.25, or crises >= 4
 *      - choppy: avg < 3, or crises >= 2
 *      - calm:   avg >= 4 and no crises
 *      - steady: everything else (a neutral week of 3s is steady, not choppy)
 *
 * A failed request is handled by the caller: it keeps 'steady'.
 */

export type SeaState = 'calm' | 'steady' | 'choppy' | 'rough';

export interface SeaReading {
  state: SeaState;
  /** Distinct local days with a mood or ABC log in the window. */
  sampleDays: number;
}

export const SEA_WINDOW_DAYS = 7;
export const MIN_SAMPLE_DAYS = 3;
export const NEUTRAL_MOOD = 3;

const COUNTED: ReadonlySet<LogType> = new Set<LogType>(['mood', 'abc']);

/** Local calendar day as YYYY-MM-DD, so a log is bucketed by the caregiver's day. */
export const localDayKey = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

/** ISO instant of local midnight, SEA_WINDOW_DAYS - 1 days before `now`: the window's start. */
export const seaWindowFrom = (now: Date): string => {
  const d = new Date(now);
  d.setDate(d.getDate() - (SEA_WINDOW_DAYS - 1));
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
};

const moodLevelOf = (log: DailyLog): number | null => {
  if (log.logType !== 'mood') return null;
  const level = (log.data as { level?: unknown }).level;
  return typeof level === 'number' && level >= 1 && level <= 5 ? level : null;
};

export function computeSeaState(logs: readonly DailyLog[], now: Date = new Date()): SeaReading {
  const windowStart = new Date(seaWindowFrom(now)).getTime();
  const nowMs = now.getTime();

  const days = new Set<string>();
  const moods: number[] = [];
  let crises = 0;

  for (const log of logs) {
    if (!COUNTED.has(log.logType)) continue;
    const at = new Date(log.occurredAt);
    const ms = at.getTime();
    if (Number.isNaN(ms) || ms < windowStart || ms > nowMs) continue;
    days.add(localDayKey(at));
    if (log.logType === 'abc') crises += 1;
    const level = moodLevelOf(log);
    if (level !== null) moods.push(level);
  }

  const sampleDays = days.size;
  if (sampleDays < MIN_SAMPLE_DAYS) return { state: 'steady', sampleDays };

  const avg = moods.length > 0 ? moods.reduce((a, b) => a + b, 0) / moods.length : NEUTRAL_MOOD;

  let state: SeaState;
  if (avg < 2.25 || crises >= 4) state = 'rough';
  else if (avg < 3 || crises >= 2) state = 'choppy';
  else if (avg >= 4 && crises === 0) state = 'calm';
  else state = 'steady';

  return { state, sampleDays };
}
