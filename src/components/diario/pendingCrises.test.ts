import { describe, expect, it } from 'vitest';
import type { DailyLog } from '../../types/logs';
import { isPendingCrisis, pendingCrises } from './pendingCrises';

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.parse('2026-12-15T12:00:00Z');

function abc(id: string, occurredAt: string, data: Record<string, unknown>, logType = 'abc'): DailyLog {
  return {
    id,
    childId: 'child-1',
    logType: logType as DailyLog['logType'],
    occurredAt,
    data: data as unknown as DailyLog['data'],
    createdAt: occurredAt,
    updatedAt: occurredAt,
  };
}

const pending = (id: string, daysAgo: number) =>
  abc(id, new Date(NOW - daysAgo * DAY).toISOString(), { antecedent: 'Não informado', behavior: 'Crise' });

describe('isPendingCrisis', () => {
  it('accepts a one-tap crisis in pt-BR', () => {
    expect(isPendingCrisis(pending('a', 1))).toBe(true);
  });

  it('accepts the en-US labels', () => {
    const log = abc('a', '2026-12-14T10:00:00Z', { antecedent: 'Not provided', behavior: 'Meltdown' });
    expect(isPendingCrisis(log)).toBe(true);
  });

  it('ignores case and extra spaces', () => {
    const log = abc('a', '2026-12-14T10:00:00Z', { antecedent: '  NÃO   informado ', behavior: ' crise ' });
    expect(isPendingCrisis(log)).toBe(true);
  });

  it('rejects an antecedent that was filled in', () => {
    const log = abc('a', '2026-12-14T10:00:00Z', { antecedent: 'Barulho', behavior: 'Crise' });
    expect(isPendingCrisis(log)).toBe(false);
  });

  it('rejects a behavior that is not a crisis label', () => {
    const log = abc('a', '2026-12-14T10:00:00Z', { antecedent: 'Não informado', behavior: 'Choro' });
    expect(isPendingCrisis(log)).toBe(false);
  });

  it('rejects logs that are not abc', () => {
    const log = abc('a', '2026-12-14T10:00:00Z', { antecedent: 'Não informado', behavior: 'Crise' }, 'mood');
    expect(isPendingCrisis(log)).toBe(false);
  });

  it('rejects a missing or malformed data object', () => {
    expect(isPendingCrisis(abc('a', '2026-12-14T10:00:00Z', null as unknown as Record<string, unknown>))).toBe(false);
    expect(isPendingCrisis(abc('a', '2026-12-14T10:00:00Z', {}))).toBe(false);
  });
});

describe('pendingCrises', () => {
  it('keeps only pending crises from the last 7 days, newest first', () => {
    const logs = [
      pending('old', 8),
      pending('older-in-window', 5),
      pending('newest', 1),
      abc('answered', '2026-12-14T10:00:00Z', { antecedent: 'Barulho', behavior: 'Crise' }),
    ];
    expect(pendingCrises(logs, NOW).map((log) => log.id)).toEqual(['newest', 'older-in-window']);
  });

  it('returns at most three', () => {
    const logs = [pending('a', 1), pending('b', 2), pending('c', 3), pending('d', 4)];
    expect(pendingCrises(logs, NOW).map((log) => log.id)).toEqual(['a', 'b', 'c']);
  });

  it('honours a custom window', () => {
    const logs = [pending('a', 1), pending('b', 3)];
    expect(pendingCrises(logs, NOW, 2).map((log) => log.id)).toEqual(['a']);
  });

  it('drops entries with an invalid date', () => {
    const logs = [abc('bad', 'not-a-date', { antecedent: 'Não informado', behavior: 'Crise' })];
    expect(pendingCrises(logs, NOW)).toEqual([]);
  });
});
