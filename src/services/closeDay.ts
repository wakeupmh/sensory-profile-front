/** "Fechar o dia": uma marca por criança e por dia local (vela.closeday.<childId> = YYYY-MM-DD). */
export const CLOSE_DAY_KEY_PREFIX = 'vela.closeday.';

/** Data local no formato YYYY-MM-DD (não UTC: "hoje" é o dia de quem olha). */
export function localDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isDayClosed(childId: string, now: Date = new Date()): boolean {
  try {
    return localStorage.getItem(CLOSE_DAY_KEY_PREFIX + childId) === localDateKey(now);
  } catch {
    return false;
  }
}

export function markDayClosed(childId: string, now: Date = new Date()): void {
  try {
    localStorage.setItem(CLOSE_DAY_KEY_PREFIX + childId, localDateKey(now));
  } catch {
    // Sem armazenamento a marca some; a Home só repete o convite.
  }
}

/** Hoje, às HH:MM locais (horário de dormir). */
export function todayAt(hhmm: string, now: Date = new Date()): Date {
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date(now.getTime());
  d.setHours(h, m, 0, 0);
  return d;
}
