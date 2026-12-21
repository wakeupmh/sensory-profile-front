/** "Agora não": a garrafa da praia espera uma semana, só neste aparelho. */
const KEY = 'vela-bottle-snooze';
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export function isBottleSnoozed(now = Date.now()): boolean {
  try {
    return Number(localStorage.getItem(KEY) ?? 0) > now;
  } catch {
    return false;
  }
}

export function snoozeBottle(now = Date.now()): void {
  try {
    localStorage.setItem(KEY, String(now + WEEK_MS));
  } catch {
    /* storage unavailable */
  }
}
