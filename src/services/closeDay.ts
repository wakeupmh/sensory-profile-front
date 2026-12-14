/** "Fechar o dia": uma marca por criança e por dia local (vela.closeday.<childId> = YYYY-MM-DD). */
export const CLOSE_DAY_KEY_PREFIX = 'vela.closeday.';

/** Data local no formato YYYY-MM-DD (não UTC: "hoje" é o dia de quem olha). */
export function localDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Antes das 6h ainda é a noite de ontem: fechar à 00:30 fecha o dia que acabou. */
export const DAY_ROLLOVER_HOUR = 6;

/** O dia que está sendo fechado: hoje, ou ontem se ainda for madrugada. */
export function closingDayKey(now: Date): string {
  if (now.getHours() >= DAY_ROLLOVER_HOUR) return localDateKey(now);
  const d = new Date(now.getTime());
  d.setDate(d.getDate() - 1);
  return localDateKey(d);
}

export function isDayClosed(childId: string, now: Date = new Date()): boolean {
  try {
    return localStorage.getItem(CLOSE_DAY_KEY_PREFIX + childId) === closingDayKey(now);
  } catch {
    return false;
  }
}

export function markDayClosed(childId: string, now: Date = new Date()): void {
  try {
    localStorage.setItem(CLOSE_DAY_KEY_PREFIX + childId, closingDayKey(now));
  } catch {
    // Sem armazenamento a marca some; a Home só repete o convite.
  }
}

/**
 * O horário de dormir mais recente às HH:MM locais: hoje, ou ontem quando
 * hoje ainda não chegou nesse horário (fechar à 00:30 um sono das 21:00).
 */
export function todayAt(hhmm: string, now: Date = new Date()): Date {
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date(now.getTime());
  d.setHours(h, m, 0, 0);
  if (d.getTime() > now.getTime()) d.setDate(d.getDate() - 1);
  return d;
}
