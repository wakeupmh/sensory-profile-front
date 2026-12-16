import { describe, expect, it } from 'vitest';
import { overallProgress, runWithConcurrency } from './parseProgress';

describe('overallProgress', () => {
  it('moves forward across stages and stays within 0–100', () => {
    const values = [
      overallProgress({ stage: 'uploading', uploadedPages: 0, parsedPages: 0, totalPages: 10 }),
      overallProgress({ stage: 'uploading', uploadedPages: 10, parsedPages: 0, totalPages: 10 }),
      overallProgress({ stage: 'identifying', parsedPages: 5, totalPages: 10 }),
      overallProgress({ stage: 'identifying', parsedPages: 10, totalPages: 10 }),
      overallProgress({ stage: 'translating', parsedPages: 10, totalPages: 10, compiledFields: 40, totalFields: 80 }),
      overallProgress({ stage: 'prefilling', parsedPages: 10, totalPages: 10 }),
    ];
    expect(values[0]).toBe(0);
    expect(values[values.length - 1]).toBe(95);
    for (let i = 1; i < values.length; i += 1) expect(values[i]).toBeGreaterThanOrEqual(values[i - 1]);
  });

  it('treats a missing total as the start of the stage', () => {
    expect(overallProgress({ stage: 'translating', parsedPages: 3, totalPages: 3 })).toBe(70);
  });
});

describe('runWithConcurrency', () => {
  it('never runs more than the limit at once and reports each finish', async () => {
    let inFlight = 0;
    let peak = 0;
    const seen: number[] = [];
    const done: number[] = [];
    await runWithConcurrency(
      [1, 2, 3, 4, 5],
      2,
      async (n) => {
        inFlight += 1;
        peak = Math.max(peak, inFlight);
        await new Promise((r) => setTimeout(r, 5));
        seen.push(n);
        inFlight -= 1;
      },
      (count) => done.push(count),
    );
    expect(peak).toBe(2);
    expect(seen.sort()).toEqual([1, 2, 3, 4, 5]);
    expect(done).toEqual([1, 2, 3, 4, 5]);
  });

  it('rejects on a failure and starts nothing new afterwards', async () => {
    const started: number[] = [];
    await expect(
      runWithConcurrency([1, 2, 3, 4], 1, async (n) => {
        started.push(n);
        if (n === 2) throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    expect(started).toEqual([1, 2]);
  });
});
