/**
 * Prática da semana: uma sugestão de interação do dia a dia, em rodízio.
 * Os textos ficam em i18n (diarioExtras.practice.items.<id>).
 */
export const PRACTICES = [
  'wait',
  'imitate',
  'name',
  'choice',
  'followLead',
  'routineSong',
  'visualNext',
  'praiseTry',
] as const;

export type PracticeId = (typeof PRACTICES)[number];

export interface PracticeTries {
  worked: number;
  some: number;
  notYet: number;
}

export type TryKind = keyof PracticeTries;

export interface PracticeState {
  /** Semana ISO em que o estado foi gravado, ex.: "2026-W51". */
  week: string;
  /** Quantas vezes "Trocar" foi usado nesta semana. */
  offset: number;
  tries: PracticeTries;
}

const STORAGE_PREFIX = 'vela.practice.';

const emptyTries = (): PracticeTries => ({ worked: 0, some: 0, notYet: 0 });

/** Semana ISO 8601 da data (calendário local), ex.: "2026-W51". */
export function weekKey(date: Date): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const isoDay = d.getUTCDay() || 7; // domingo = 7
  d.setUTCDate(d.getUTCDate() + 4 - isoDay); // a quinta-feira da semana decide o ano
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((d.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

/** Prática da semana, em rodízio determinístico: semanas seguidas trocam, e `offset` avança. */
export function practiceForWeek(week: string, offset: number): PracticeId {
  const seed = Number(week.replace(/\D/g, '')) || 0;
  const count = PRACTICES.length;
  const index = (((seed + offset) % count) + count) % count;
  return PRACTICES[index];
}

function freshState(week: string): PracticeState {
  return { week, offset: 0, tries: emptyTries() };
}

function isTries(value: unknown): value is PracticeTries {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return ['worked', 'some', 'notYet'].every((k) => typeof v[k] === 'number' && Number.isFinite(v[k]));
}

/**
 * Estado da criança para a semana de `now`. Se o que está gravado é de outra
 * semana, começa do zero: as contagens e o rodízio são da semana.
 */
export function loadPracticeState(childId: string, now: Date = new Date()): PracticeState {
  const week = weekKey(now);
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + childId);
    if (!raw) return freshState(week);
    const parsed = JSON.parse(raw) as Partial<PracticeState>;
    if (
      parsed.week !== week
      || typeof parsed.offset !== 'number'
      || !Number.isFinite(parsed.offset)
      || !isTries(parsed.tries)
    ) {
      return freshState(week);
    }
    return { week, offset: parsed.offset, tries: { ...parsed.tries } };
  } catch {
    return freshState(week);
  }
}

export function savePracticeState(childId: string, state: PracticeState): void {
  try {
    localStorage.setItem(STORAGE_PREFIX + childId, JSON.stringify(state));
  } catch {
    // Armazenamento cheio ou bloqueado: a tela segue funcionando sem gravar.
  }
}
