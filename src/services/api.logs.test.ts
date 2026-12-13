import { describe, expect, it, vi, beforeEach } from 'vitest';

/**
 * Regression coverage for the bug found while wiring up log photo
 * attachments: jsonResponse on the backend always nests the payload under
 * `data` (`{success, data, timestamp}`). getLogs (list) happens to survive
 * casting the raw envelope directly to PaginatedLogs because its meta
 * fields (total/page/limit) sit alongside `data` at the top level and
 * PaginatedLogs expects exactly that shape — but a single-object response
 * only has `id` etc. nested one level deeper, under `.data`. createLog/
 * getLog/updateLog used to skip that unwrap, so `log.id` (and everything
 * else) was silently `undefined` after creating a log. Nothing read that
 * return value until the attachment-upload flow needed the real id.
 */

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPut = vi.fn();
const mockPatch = vi.fn();
const mockDelete = vi.fn();

vi.mock('axios', () => {
  const instance = {
    get: mockGet,
    post: mockPost,
    put: mockPut,
    patch: mockPatch,
    delete: mockDelete,
    interceptors: {
      request: { use: vi.fn() },
      response: { use: vi.fn() },
    },
  };
  return {
    default: {
      create: vi.fn(() => instance),
      put: vi.fn(),
      isCancel: vi.fn(() => false),
      isAxiosError: vi.fn(() => false),
    },
  };
});

const { logApi, behaviorInsightsApi } = await import('./api');

beforeEach(() => {
  mockGet.mockReset();
  mockPost.mockReset();
  mockPatch.mockReset();
});

const ENVELOPE = (data: unknown) => ({ data: { success: true, data, timestamp: '2026-07-07T00:00:00.000Z' } });

describe('logApi single-object envelope unwrapping', () => {
  it('createLog unwraps response.data.data — the actual created log, not the envelope', async () => {
    mockPost.mockResolvedValue(
      ENVELOPE({ id: 'log-1', childId: 'c1', logType: 'mood', occurredAt: '', data: { level: 3 }, notes: null, createdAt: '', updatedAt: '' }),
    );

    const result = await logApi.createLog('token', {
      childId: 'c1',
      logType: 'mood',
      occurredAt: '2026-07-07T10:00:00.000Z',
      data: { level: 3 },
      notes: null,
    });

    expect(result.id).toBe('log-1');
    expect(result.childId).toBe('c1');
  });

  it('getLog unwraps response.data.data', async () => {
    mockGet.mockResolvedValue(ENVELOPE({ id: 'log-2', childId: 'c1' }));
    const result = await logApi.getLog('token', 'log-2');
    expect(result.id).toBe('log-2');
  });

  it('updateLog unwraps response.data.data', async () => {
    mockPatch.mockResolvedValue(ENVELOPE({ id: 'log-3', notes: 'updated' }));
    const result = await logApi.updateLog('token', 'log-3', { notes: 'updated' });
    expect(result.id).toBe('log-3');
    expect(result.notes).toBe('updated');
  });

  it('getLogs (list) does not need unwrapping — total/page/limit sit alongside data at the top level', async () => {
    mockGet.mockResolvedValue({
      data: { success: true, data: [{ id: 'l1' }], total: 1, page: 1, limit: 20, timestamp: '' },
    });
    const result = await logApi.getLogs('token', {});
    expect(result.data).toHaveLength(1);
    expect(result.data[0].id).toBe('l1');
    expect(result.total).toBe(1);
  });
});

describe('behaviorInsightsApi.get', () => {
  it('maps backend BehaviorInsightsService fields and array buckets into frontend BehaviorInsights', async () => {
    mockGet.mockResolvedValue(
      ENVELOPE({
        childId: 'c1',
        periodDays: 30,
        totalIncidents: 7,
        previousPeriodIncidents: 5,
        changePercent: 40,
        averageIntensity: 3.4,
        byWeekday: [
          { weekday: 1, count: 3 },
          { weekday: 4, count: 4 },
        ],
        byHour: [
          { hour: 9, count: 2 },
          { hour: 17, count: 5 },
        ],
        topAntecedents: [{ value: 'Barulho alto', count: 4 }],
        topBehaviors: [{ value: 'Tapou os ouvidos', count: 5 }],
        recentIncidents: [
          {
            id: 'occ-1',
            occurredAt: '2026-08-20T17:15:00.000Z',
            antecedent: 'Barulho alto',
            behavior: 'Tapou os ouvidos',
            consequence: 'Fones colocados',
            intensity: 4,
          },
        ],
      }),
    );

    const result = await behaviorInsightsApi.get('token', 'c1', 30);

    expect(result.totalCount).toBe(7);
    expect(result.previousCount).toBe(5);
    expect(result.percentChange).toBe(40);
    expect(result.averageIntensity).toBe(3.4);
    expect(result.byWeekday).toEqual({ '1': 3, '4': 4 });
    expect(result.byHour).toEqual({ '9': 2, '17': 5 });
    expect(result.recent).toHaveLength(1);
    expect(result.recent[0].id).toBe('occ-1');
  });

  it('still accepts legacy Record<string, number> buckets and recentOccurrences', async () => {
    mockGet.mockResolvedValue(
      ENVELOPE({
        totalCount: 2,
        previousCount: 4,
        percentChange: -50,
        averageIntensity: null,
        byWeekday: { '0': 2 },
        byHour: { '14': 2 },
        topAntecedents: [],
        topBehaviors: [],
        recentOccurrences: [
          { id: 'occ-2', occurredAt: '2026-08-21T14:00:00.000Z', antecedent: 'Transição', behavior: 'Choro', consequence: 'Acolhimento', intensity: 2 },
        ],
      }),
    );

    const result = await behaviorInsightsApi.get('token', 'c1', 7);
    expect(result.totalCount).toBe(2);
    expect(result.previousCount).toBe(4);
    expect(result.percentChange).toBe(-50);
    expect(result.byWeekday).toEqual({ '0': 2 });
    expect(result.byHour).toEqual({ '14': 2 });
    expect(result.recent).toHaveLength(1);
  });
});

describe('patternsApi', () => {
  it('chama a rota da criança com período e fuso, e desembrulha o envelope', async () => {
    const { patternsApi } = await import('./api');
    mockGet.mockResolvedValue(ENVELOPE({ childId: 'c1', status: 'ok', periodDays: 60, loggedDays: 20, totalEvents: 9, findings: [], insufficient: [], noAssociation: [] }));
    const result = await patternsApi.get('token', 'c1', 60);
    const [url, config] = mockGet.mock.calls[0];
    expect(url).toBe('/api/children/c1/patterns');
    expect(config.params).toEqual({ days: 60, tzOffset: new Date().getTimezoneOffset() });
    expect(result).toMatchObject({ status: 'ok', loggedDays: 20, totalEvents: 9 });
  });

  it('resposta vazia vira "dados insuficientes", não um crash', async () => {
    const { patternsApi } = await import('./api');
    mockGet.mockResolvedValue(ENVELOPE(null));
    const result = await patternsApi.get('token', 'c1');
    expect(result).toMatchObject({ status: 'insufficient_data', periodDays: 60, findings: [], insufficient: [] });
  });
});
