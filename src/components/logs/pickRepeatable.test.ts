import { describe, expect, it } from 'vitest';
import { pickRepeatable } from './OneTapLogSheet';
import type { DailyLog, LogType } from '../../types/logs';

let seq = 0;
function log(logType: LogType, occurredAt: string, data: Record<string, unknown> = {}): DailyLog {
  seq += 1;
  return {
    id: `log-${seq}`,
    childId: 'c1',
    logType,
    occurredAt,
    data: data as DailyLog['data'],
    notes: null,
    createdAt: occurredAt,
    updatedAt: occurredAt,
  };
}

describe('pickRepeatable', () => {
  it('returns the latest sleep and the latest food entry that have details, sleep first', () => {
    const logs = [
      log('food', '2026-12-13T12:00:00Z', { meal: 'almoco', accepted: ['arroz'] }),
      log('sleep', '2026-12-13T21:00:00Z', { bedtime: '20:30', waketime: '07:00' }),
      log('sleep', '2026-12-14T07:00:00Z', { bedtime: '21:00', waketime: '06:45' }),
      log('food', '2026-12-14T12:30:00Z', { meal: 'almoco', refused: ['brócolis'] }),
    ];
    const picked = pickRepeatable(logs);
    expect(picked.map((l) => l.logType)).toEqual(['sleep', 'food']);
    expect(picked[0].occurredAt).toBe('2026-12-14T07:00:00Z');
    expect(picked[1].occurredAt).toBe('2026-12-14T12:30:00Z');
  });

  it('ignores the newest entry when it has no details and falls back to an older one that does', () => {
    const logs = [
      log('sleep', '2026-12-14T07:00:00Z', {}),
      log('sleep', '2026-12-13T07:00:00Z', { quality: 2 }),
      log('food', '2026-12-14T12:00:00Z', { accepted: [], refused: [] }),
      log('food', '2026-12-13T12:00:00Z', { meal: 'lanche', accepted: ['banana'] }),
    ];
    const picked = pickRepeatable(logs);
    expect(picked.map((l) => l.id)).toEqual([logs[1].id, logs[3].id]);
  });

  it('ignores other kinds of log, even when they are the most recent and have data', () => {
    const logs = [
      log('mood', '2026-12-14T18:00:00Z', { level: 4 }),
      log('abc', '2026-12-14T17:00:00Z', { antecedent: 'a', behavior: 'b', consequence: 'c' }),
      log('toileting', '2026-12-14T16:00:00Z', { type: 'urina' }),
      log('sleep', '2026-12-13T07:00:00Z', { wakings: 1 }),
    ];
    const picked = pickRepeatable(logs);
    expect(picked).toHaveLength(1);
    expect(picked[0].logType).toBe('sleep');
  });

  it('returns nothing when no sleep or food entry has details', () => {
    expect(pickRepeatable([])).toEqual([]);
    expect(
      pickRepeatable([
        log('sleep', '2026-12-14T07:00:00Z', {}),
        log('food', '2026-12-14T12:00:00Z', { meal: null, accepted: [], refused: [] }),
        log('food', '2026-12-14T13:00:00Z', { meal: '' }),
      ]),
    ).toEqual([]);
  });

  it('treats a food entry with only a meal name as having details', () => {
    const food = log('food', '2026-12-14T12:00:00Z', { meal: 'jantar' });
    expect(pickRepeatable([food])).toEqual([food]);
  });
});
