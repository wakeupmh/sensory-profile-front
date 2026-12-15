import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import i18n from '../i18n';
import DailyReportPage from './DailyReportPage';
import type { DailyReport } from '../types/dailyReports';

const mocks = vi.hoisted(() => ({
  getLogs: vi.fn(),
  getToken: async () => 'tok',
  report: null as unknown as DailyReport,
}));

vi.mock('../services/api', () => ({
  logApi: { getLogs: (...a: unknown[]) => mocks.getLogs(...a), createLog: vi.fn() },
  dailyReportApi: {},
}));
vi.mock('../hooks/useDomainPage', () => ({
  useDomainPage: () => ({
    children: [{ id: 'c1', name: 'Ana' }],
    childrenLoaded: true,
    childrenError: null,
    reloadChildren: vi.fn(),
    selectedChildId: 'c1',
    setSelectedChildId: vi.fn(),
    effectiveChildId: 'c1',
    getTokenRef: { current: mocks.getToken },
  }),
}));
vi.mock('../hooks/useDomainResource', () => ({
  useDomainResource: () => ({
    data: [mocks.report],
    loading: false,
    error: null,
    reload: vi.fn(),
    setData: vi.fn(),
  }),
}));
vi.mock('../hooks/useTranscriptionPolling', () => ({ useTranscriptionPolling: () => false }));
vi.mock('../context/ToastContext', () => ({
  useToast: () => ({ success: vi.fn(), info: vi.fn(), error: vi.fn() }),
}));
vi.mock('../components/domain/ChildSelector', () => ({ ChildSelector: () => null }));
vi.mock('../components/logs/DailyReportRecorder', () => ({ default: () => null }));
vi.mock('../components/design-system/DictateButton', () => ({ default: () => null }));

function readyReport(): DailyReport {
  return {
    id: 'r1',
    childId: 'c1',
    reportDate: '2026-12-10',
    status: 'ready',
    transcript: 'Dormiu cedo.',
    structured: { summary: 'Dia bom.', suggestedLogs: [{ logType: 'sleep', notes: 'Dormiu às 20h' }] },
    error: null,
    hasAudio: false,
    audioExpiresAt: null,
    createdAt: '2026-12-10T10:00:00Z',
    updatedAt: '2026-12-10T10:00:00Z',
  };
}

describe('DailyReportPage duplicate check', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('pt-BR');
    vi.clearAllMocks();
    mocks.report = readyReport();
  });

  it('looks up sleep for the child on the report day and flags it when already logged', async () => {
    mocks.getLogs.mockResolvedValue({ data: [{ id: 'log-1' }], total: 1, page: 1, limit: 5 });
    render(<DailyReportPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Ver relatório' }));

    expect(await screen.findByText('Já registrado hoje')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Salvar mesmo assim' })).toBeInTheDocument();

    expect(mocks.getLogs).toHaveBeenCalledTimes(1);
    const [token, params] = mocks.getLogs.mock.calls[0];
    expect(token).toBe('tok');
    expect(params).toMatchObject({ childId: 'c1', logType: 'sleep', limit: 5 });
    expect(params.from).toBe(new Date('2026-12-10T00:00:00').toISOString());
    expect(params.to).toBe(new Date('2026-12-10T23:59:59.999').toISOString());
  });

  it('fails silently: no note when the lookup errors', async () => {
    mocks.getLogs.mockRejectedValue(new Error('offline'));
    render(<DailyReportPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Ver relatório' }));

    await waitFor(() => expect(mocks.getLogs).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Salvar registro' })).toBeInTheDocument());
    expect(screen.queryByText('Já registrado hoje')).not.toBeInTheDocument();
  });
});
