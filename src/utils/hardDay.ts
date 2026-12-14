/**
 * "Modo dia difícil": after a crisis log is saved, a calm moment opens.
 * The save path only fires an event AFTER the save resolved, so this can
 * never block or delay saving. "Anotar detalhes depois" keeps a reminder
 * on this device.
 */
export const HARD_DAY_EVENT = 'vela:hard-day';
export const HARD_DAY_REMINDERS_KEY = 'vela-hard-day-reminders';

export interface HardDayDetail {
  /** The saved log, when known (absent while it waits in the offline outbox). */
  logId?: string;
  /** The child the crisis was about, so the moment can offer what worked before. */
  childId?: string;
}

export interface HardDayReminder {
  logId?: string;
  at: string;
}

export function announceHardDay(detail: HardDayDetail = {}): void {
  if (typeof window === 'undefined') return;
  // Next tick: whatever the caller does after saving (close, toast) goes first.
  setTimeout(() => window.dispatchEvent(new CustomEvent<HardDayDetail>(HARD_DAY_EVENT, { detail })), 0);
}

export function readHardDayReminders(): HardDayReminder[] {
  try {
    const raw = localStorage.getItem(HARD_DAY_REMINDERS_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? (parsed as HardDayReminder[]) : [];
  } catch {
    return [];
  }
}

function writeReminders(list: HardDayReminder[]): void {
  try {
    if (list.length === 0) localStorage.removeItem(HARD_DAY_REMINDERS_KEY);
    else localStorage.setItem(HARD_DAY_REMINDERS_KEY, JSON.stringify(list.slice(-10)));
  } catch {
    /* storage unavailable */
  }
}

export function addHardDayReminder(logId: string | undefined, now: Date = new Date()): void {
  writeReminders([...readHardDayReminders().filter((r) => !logId || r.logId !== logId), { logId, at: now.toISOString() }]);
}

export function dismissHardDayReminder(at: string): void {
  writeReminders(readHardDayReminders().filter((r) => r.at !== at));
}
