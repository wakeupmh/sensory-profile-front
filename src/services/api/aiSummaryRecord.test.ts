import { describe, expect, it } from 'vitest';
import { toAISummaryRecord } from './ai';

describe('toAISummaryRecord', () => {
  it('maps the saved summary the API sends to what the history panel shows', () => {
    expect(
      toAISummaryRecord({
        id: 's1',
        childId: 'c1',
        periodFrom: '2026-09-17T03:00:00.000Z',
        periodTo: '2026-12-16T03:00:00.000Z',
        modelId: 'us.amazon.nova-lite-v1:0',
        content: 'Resumo do período.',
        createdAt: '2026-12-16T12:00:00.000Z',
      }),
    ).toEqual({
      id: 's1',
      childId: 'c1',
      periodDays: 90,
      model: 'us.amazon.nova-lite-v1:0',
      summary: 'Resumo do período.',
      createdAt: '2026-12-16T12:00:00.000Z',
    });
  });
});
