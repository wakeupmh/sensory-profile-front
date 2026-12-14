/**
 * When to ask the carer "E você, como está hoje?". Never a daily nag:
 * at most once a day, only when Home opens, and "agora não" rests the
 * question for a few days. Everything lives in this device's storage.
 */
export const ASKED_ON_KEY = 'vela-carer-asked-on';
export const SNOOZE_UNTIL_KEY = 'vela-carer-snooze-until';
export const NUDGE_SHOWN_KEY = 'vela-carer-nudge-shown';
export const SNOOZE_DAYS = 3;

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const store = (): Store | null => {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
};

/** The device's own calendar day, YYYY-MM-DD. */
export function localDay(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function read(s: Store | null, key: string): string | null {
  try {
    return s?.getItem(key) ?? null;
  } catch {
    return null;
  }
}
function write(s: Store | null, key: string, value: string | null): void {
  try {
    if (value == null) s?.removeItem(key);
    else s?.setItem(key, value);
  } catch {
    /* storage unavailable: just ask less cleverly */
  }
}

export function shouldAskCarer(now: Date, checkedInToday: boolean, s: Store | null = store()): boolean {
  if (checkedInToday) return false;
  const today = localDay(now);
  if (read(s, ASKED_ON_KEY) === today) return false;
  const snooze = read(s, SNOOZE_UNTIL_KEY);
  if (snooze && today < snooze) return false;
  return true;
}

/** Called once the card is shown, so a second Home visit the same day stays quiet. */
export function markAsked(now: Date, s: Store | null = store()): void {
  write(s, ASKED_ON_KEY, localDay(now));
}

/** "Agora não": rest the question for a few days. */
export function snoozeCarer(now: Date, s: Store | null = store()): void {
  const until = new Date(now);
  until.setDate(until.getDate() + SNOOZE_DAYS);
  write(s, SNOOZE_UNTIL_KEY, localDay(until));
  markAsked(now, s);
}

/** Same rule the server uses: 3+ of the newest 5 are rough (1–2). */
export function shouldNudge(levelsNewestFirst: number[]): boolean {
  return levelsNewestFirst.slice(0, 5).filter((l) => l <= 2).length >= 3;
}

/** Would the nudge be shown now? Pure: reading it spends nothing. */
export function nudgeDue(nudge: boolean, s: Store | null = store()): boolean {
  return nudge && !read(s, NUDGE_SHOWN_KEY);
}

/**
 * The kind nudge is shown ONCE per rough stretch: when the rule stops
 * holding the flag resets, so a later stretch can be met again.
 */
export function takeNudge(nudge: boolean, s: Store | null = store()): boolean {
  if (!nudge) {
    write(s, NUDGE_SHOWN_KEY, null);
    return false;
  }
  if (!nudgeDue(nudge, s)) return false;
  write(s, NUDGE_SHOWN_KEY, '1');
  return true;
}
