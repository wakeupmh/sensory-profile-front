/**
 * The guide's "sense" of the caregiver: small, on-device signals that let the
 * conversation adapt (pace, a pause offer, help when stuck). Nothing here
 * leaves the browser; what it learns is kept in localStorage.
 */

export type DayPart = 'dawn' | 'day' | 'dusk' | 'night';

export function dayPart(date: Date): DayPart {
  const h = date.getHours();
  if (h >= 5 && h < 8) return 'dawn';
  if (h >= 8 && h < 17) return 'day';
  if (h >= 17 && h < 20) return 'dusk';
  return 'night';
}

/** Greeting that matches the caregiver's clock. */
export function greetingKey(date: Date): 'morning' | 'afternoon' | 'evening' {
  const h = date.getHours();
  if (h >= 5 && h < 12) return 'morning';
  if (h >= 12 && h < 18) return 'afternoon';
  return 'evening';
}

export type Nudge = 'stuck' | 'confused' | 'offerVoice' | 'rest';

export interface CompanionSignals {
  /** Seconds the caregiver took on each answered question, most recent last. */
  durations: number[];
  /** Questions answered since the session started or the last rest. */
  answeredSinceRest: number;
  skipsInRow: number;
  /** Times "Ouvir a pergunta" was tapped. */
  listens: number;
  autoRead: boolean;
  /** Nudges already shown this session: each appears at most once. */
  shown: Nudge[];
}

export const STUCK_AFTER_MS = 25_000;
export const REST_EVERY = 20;

/** The nudge to show after an answer or skip, if any (most caring first). */
export function nudgeAfterTurn(s: CompanionSignals): Nudge | null {
  const free = (n: Nudge) => !s.shown.includes(n);
  if (s.skipsInRow >= 3 && free('confused')) return 'confused';
  if (s.answeredSinceRest >= REST_EVERY && free('rest')) return 'rest';
  if (s.listens >= 2 && !s.autoRead && free('offerVoice')) return 'offerVoice';
  return null;
}

export type Pace = 'quick' | 'steady' | 'unhurried';

/** How the caregiver is moving, from the median of their last answers. */
export function paceOf(durations: number[]): Pace {
  const recent = durations.slice(-6);
  if (recent.length < 3) return 'steady';
  const sorted = [...recent].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  if (median < 4) return 'quick';
  if (median > 15) return 'unhurried';
  return 'steady';
}

/** The guide "types" less for someone moving fast, and takes its time otherwise. */
export function typingMs(pace: Pace): number {
  return pace === 'quick' ? 250 : pace === 'unhurried' ? 750 : 500;
}

/** A short, warm acknowledgement every few answers, so the guide feels present. */
export const ACK_EVERY = 5;
export function isAckTurn(answered: number): boolean {
  return answered > 0 && answered % ACK_EVERY === 0;
}

/**
 * Picks one of `count` phrasings, avoiding the ones used most recently, so a
 * long questionnaire doesn't hear the same line twice in a row.
 */
export function nextVariant(count: number, history: number[], rand: () => number = Math.random): number {
  if (count <= 1) return 0;
  const recent = new Set(history.slice(-Math.min(count - 1, 6)));
  const options = Array.from({ length: count }, (_, i) => i).filter((i) => !recent.has(i));
  return options[Math.min(options.length - 1, Math.floor(rand() * options.length))];
}

export interface CompanionMemory {
  pace: Pace;
  visits: number;
}

const MEMORY_KEY = 'vela.companion';

export function loadMemory(): CompanionMemory {
  try {
    const raw = JSON.parse(localStorage.getItem(MEMORY_KEY) ?? '{}');
    return {
      pace: ['quick', 'steady', 'unhurried'].includes(raw.pace) ? raw.pace : 'steady',
      visits: Number.isInteger(raw.visits) && raw.visits >= 0 ? raw.visits : 0,
    };
  } catch {
    return { pace: 'steady', visits: 0 };
  }
}

const SESSION_KEY = 'vela.companion.visitsBefore';

/**
 * Counts this visit once per browser session (remounts and reloads don't
 * count again) and returns how many visits came before it.
 */
export function beginVisit(): CompanionMemory {
  const memory = loadMemory();
  try {
    const before = sessionStorage.getItem(SESSION_KEY);
    if (before !== null && /^\d+$/.test(before)) return { ...memory, visits: Number(before) };
    sessionStorage.setItem(SESSION_KEY, String(memory.visits));
  } catch {
    return memory;
  }
  saveMemory({ ...memory, visits: memory.visits + 1 });
  return memory;
}

export function saveMemory(m: CompanionMemory): void {
  try {
    localStorage.setItem(MEMORY_KEY, JSON.stringify(m));
  } catch {
    /* storage is optional */
  }
}
