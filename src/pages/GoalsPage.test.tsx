import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '../i18n';
import type { Goal, GoalProgressSummary } from '../types/goals';

const list = vi.fn();
const create = vi.fn();
const summary = vi.fn();
const logProgress = vi.fn();
const toastSuccess = vi.fn();

vi.mock('../hooks/useDomainPage', () => ({
  useDomainPage: () => ({
    children: [{ id: 'c1', name: 'Lucas Mendes' }],
    childrenLoaded: true,
    childrenError: null,
    reloadChildren: vi.fn(),
    selectedChildId: '',
    setSelectedChildId: vi.fn(),
    effectiveChildId: 'c1',
    getTokenRef: { current: async () => 'tok' },
  }),
}));
vi.mock('../context/AuthContext', () => ({
  useAuthContext: () => ({ getToken: async () => 'tok', isLoaded: true, session: { user: { id: 'u1' } } }),
}));
vi.mock('../context/ToastContext', () => ({
  useToast: () => ({ success: toastSuccess, error: vi.fn(), info: vi.fn() }),
}));
vi.mock('../services/api', () => ({
  goalApi: { list: (...a: unknown[]) => list(...a), create: (...a: unknown[]) => create(...a) },
  goalProgressApi: { summary: (...a: unknown[]) => summary(...a), create: (...a: unknown[]) => logProgress(...a) },
  therapyApi: { getSessions: vi.fn().mockResolvedValue({ data: [] }) },
}));

import GoalsPage from './GoalsPage';

const goal = (over: Partial<Goal>): Goal => ({
  id: 'g1', childId: 'c1', title: 'Escovar os dentes', domain: 'autocuidado', baselineValue: null, targetValue: 4,
  measure: 'support', status: 'active', createdAt: '2026-11-01T00:00:00Z', updatedAt: '2026-11-01T00:00:00Z', ...over,
});
const sum = (goalId: string, latestValue: number | null, entryCount = 1): GoalProgressSummary => ({
  goalId, baselineValue: 0, targetValue: 4, latestValue, latestRecordedAt: '2026-12-10T12:00:00Z', entryCount, deltaFromBaseline: null,
});
const renderPage = () => render(<MemoryRouter><GoalsPage /></MemoryRouter>);

beforeAll(async () => {
  await i18n.changeLanguage('pt-BR');
});
beforeEach(() => {
  list.mockReset();
  create.mockReset().mockResolvedValue({});
  summary.mockReset();
  logProgress.mockReset().mockResolvedValue({});
  toastSuccess.mockReset();
});

describe('GoalsPage — metas como travessias', () => {
  it('sem metas, oferece ideias que abrem o formulário já preenchido', async () => {
    list.mockResolvedValue([]);
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /Escovar os dentes com menos ajuda/ }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByLabelText(/O que a criança vai conseguir fazer/)).toHaveValue('Escovar os dentes com menos ajuda');
    expect(within(dialog).getByRole('button', { name: 'Autocuidado' })).toHaveAttribute('aria-pressed', 'true');
    // the page doesn't greet with filters before there is anything to filter
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
  });

  it('separa em andamento e alcançadas, e só mostra áreas quando há mais de uma', async () => {
    list.mockResolvedValue([
      goal({ id: 'g1' }),
      goal({ id: 'g2', title: 'Pedir água', domain: 'comunicacao' }),
      goal({ id: 'g3', title: 'Calçar o tênis', status: 'achieved' }),
    ]);
    summary.mockImplementation(async (_t: string, id: string) => sum(id, 2));
    renderPage();
    expect(await screen.findByRole('link', { name: /Escovar os dentes/ })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Calçar o tênis/ })).not.toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Áreas' })).toBeInTheDocument();
    expect(screen.getAllByText('Último: Com pouca ajuda · 10/12/2026').length).toBe(2);

    fireEvent.click(screen.getByRole('tab', { name: /Alcançadas/ }));
    expect(screen.getByRole('link', { name: /Calçar o tênis/ })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Pedir água/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Áreas' })).not.toBeInTheDocument();
  });

  it('registra o passo de hoje direto do card', async () => {
    list.mockResolvedValue([goal({ id: 'g1' })]);
    summary.mockResolvedValue(sum('g1', null, 0));
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Registrar' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Como foi hoje?')).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('radio', { name: 'Com uma dica' }));
    await act(() => new Promise((r) => setTimeout(r, 400)));
    fireEvent.click(within(dialog).getByRole('button', { name: /salvar/i }));
    await waitFor(() => expect(logProgress).toHaveBeenCalled());
    expect(logProgress.mock.calls[0][1]).toBe('g1');
    expect(logProgress.mock.calls[0][2]).toMatchObject({ value: 3 });
    await waitFor(() => expect(toastSuccess).toHaveBeenCalled());
  });
});
