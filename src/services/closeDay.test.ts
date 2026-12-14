import { describe, expect, it, beforeEach } from 'vitest';
import { closingDayKey, isDayClosed, markDayClosed, todayAt } from './closeDay';

const at = (y: number, mo: number, d: number, h: number, mi = 0) => new Date(y, mo - 1, d, h, mi);

describe('closeDay after midnight', () => {
  beforeEach(() => localStorage.clear());

  it('before 6:00 the day being closed is yesterday', () => {
    expect(closingDayKey(at(2026, 12, 15, 0, 30))).toBe('2026-12-14');
    expect(closingDayKey(at(2026, 12, 14, 22, 0))).toBe('2026-12-14');
  });

  it('closing at 00:30 counts for the evening that just ended', () => {
    markDayClosed('c1', at(2026, 12, 15, 0, 30));
    expect(isDayClosed('c1', at(2026, 12, 14, 23, 0))).toBe(true);
    expect(isDayClosed('c1', at(2026, 12, 15, 21, 0))).toBe(false);
  });

  it('a bedtime later than now is last night, never the future', () => {
    const now = at(2026, 12, 15, 0, 30);
    expect(todayAt('21:00', now).getTime()).toBe(at(2026, 12, 14, 21, 0).getTime());
    expect(todayAt('20:00', at(2026, 12, 14, 22, 0)).getTime()).toBe(at(2026, 12, 14, 20, 0).getTime());
  });
});
