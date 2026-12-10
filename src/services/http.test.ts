import { describe, expect, it, vi, beforeEach } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPut = vi.fn();
const mockPatch = vi.fn();
const mockDelete = vi.fn();
const mockCreate = vi.fn();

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
  mockCreate.mockReturnValue(instance);
  return {
    default: {
      create: mockCreate,
      put: vi.fn(),
      isCancel: vi.fn(() => false),
      isAxiosError: vi.fn(() => false),
    },
  };
});

const i18n = (await import('../i18n')).default;
const http = await import('./http');
const barrel = await import('./api');

beforeEach(() => {
  mockGet.mockReset();
  mockPost.mockReset();
  mockPut.mockReset();
  mockPatch.mockReset();
  mockDelete.mockReset();
});

describe('http core setup & i18n auth errors', () => {
  it('configures axios instance with a 30s default timeout', () => {
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        timeout: http.DEFAULT_HTTP_TIMEOUT_MS,
      }),
    );
    expect(http.DEFAULT_HTTP_TIMEOUT_MS).toBe(30_000);
  });

  it('uses i18n for missing-token session expiry errors in pt-BR and en-US', async () => {
    await i18n.changeLanguage('pt-BR');
    expect(() => http.getAuthHeaders(null)).toThrow(/Sessão expirada/);

    await i18n.changeLanguage('en-US');
    expect(() => http.getAuthHeaders(null)).toThrow(/Session expired/);
  });

  it('forwards AbortSignal through requestList and publicRequestData', async () => {
    const controller = new AbortController();
    mockGet.mockResolvedValue({ data: { success: true, data: [{ id: '1' }] } });

    const list = await http.requestList<{ id: string }>('get', 'tok', '/api/items', undefined, {
      signal: controller.signal,
    });
    expect(list).toEqual([{ id: '1' }]);
    expect(mockGet).toHaveBeenCalledWith(
      '/api/items',
      expect.objectContaining({ signal: controller.signal }),
    );

    mockGet.mockResolvedValue({ data: { success: true, data: { ok: true } } });
    const pub = await http.publicRequestData<{ ok: boolean }>('/api/public/1', controller.signal);
    expect(pub).toEqual({ ok: true });
    expect(mockGet).toHaveBeenLastCalledWith('/api/public/1', { signal: controller.signal });
  });
});

describe('api.ts barrel re-exports', () => {
  it('re-exports all domain APIs and helpers for backwards compatibility', () => {
    expect(barrel.assessmentApi).toBeDefined();
    expect(barrel.anamneseApi).toBeDefined();
    expect(barrel.draftApi).toBeDefined();
    expect(barrel.childApi).toBeDefined();
    expect(barrel.logApi).toBeDefined();
    expect(barrel.voiceNoteApi).toBeDefined();
    expect(barrel.dailyReportApi).toBeDefined();
    expect(barrel.behaviorInsightsApi).toBeDefined();
    expect(barrel.therapyApi).toBeDefined();
    expect(barrel.therapistApi).toBeDefined();
    expect(barrel.medicationApi).toBeDefined();
    expect(barrel.comorbidityApi).toBeDefined();
    expect(barrel.appointmentApi).toBeDefined();
    expect(barrel.milestoneApi).toBeDefined();
    expect(barrel.communicationLogApi).toBeDefined();
    expect(barrel.educationPlanApi).toBeDefined();
    expect(barrel.schoolCommApi).toBeDefined();
    expect(barrel.goalApi).toBeDefined();
    expect(barrel.goalProgressApi).toBeDefined();
    expect(barrel.consolidatedReportApi).toBeDefined();
    expect(barrel.professionalApi).toBeDefined();
    expect(barrel.anamneseSharesApi).toBeDefined();
    expect(barrel.assessmentSharesApi).toBeDefined();
    expect(barrel.sharedApi).toBeDefined();
    expect(barrel.childSharesApi).toBeDefined();
    expect(barrel.sharedChildrenApi).toBeDefined();
    expect(barrel.sharedNotesApi).toBeDefined();
    expect(barrel.childNotesApi).toBeDefined();
    expect(barrel.accessLogApi).toBeDefined();
    expect(barrel.caregiverApi).toBeDefined();
    expect(barrel.clinicApi).toBeDefined();
    expect(barrel.careTeamApi).toBeDefined();
    expect(barrel.AIRateLimitError).toBeDefined();
    expect(barrel.aiSummaryApi).toBeDefined();
    expect(barrel.aiQuestionApi).toBeDefined();
    expect(barrel.consultationBriefApi).toBeDefined();
    expect(barrel.toUpcomingReminder).toBeTypeOf('function');
    expect(barrel.reminderApi).toBeDefined();
    expect(barrel.notificationApi).toBeDefined();
    expect(barrel.documentApi).toBeDefined();
    expect(barrel.dataExportApi).toBeDefined();
    expect(barrel.searchApi).toBeDefined();
    expect(barrel.accountApi).toBeDefined();
    expect(barrel.default).toBeDefined();
  });
});
