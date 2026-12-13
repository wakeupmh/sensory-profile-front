import { describe, expect, it, vi, beforeAll, beforeEach } from 'vitest';
import i18n from '../i18n';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import type { ProfessionalDashboardChild } from '../types/childSharing';
import { changeCounts, filterDashboard } from '../utils/proDashboard';

const dashboardMock = vi.fn();
vi.mock('../services/api', () => ({
  sharedChildrenApi: { dashboard: (...a: unknown[]) => dashboardMock(...a) },
}));
vi.mock('../context/AuthContext', () => ({
  useAuthContext: () => ({ getToken: async () => 'token', isLoaded: true, session: { user: { id: 'pro-1' } } }),
}));

import SharedChildrenList from './SharedChildrenList';

function row(over: Partial<ProfessionalDashboardChild>): ProfessionalDashboardChild {
  return {
    childId: 'c1', name: 'João', birthDate: null, scopes: ['daily_logs'], lastViewedAt: null,
    newLogs: 0, newCrises: 0, newGoalProgress: null, newDocuments: null, nextAppointment: null,
    lastActivityAt: null, needsAttention: false, attentionReasons: [], ...over,
  };
}

beforeAll(() => { i18n.changeLanguage('pt-BR'); });
beforeEach(() => dashboardMock.mockReset());

describe('proDashboard utils', () => {
  it('filters by accent-insensitive name and attention', () => {
    const rows = [row({ childId: 'a', name: 'João' }), row({ childId: 'b', name: 'Maria', needsAttention: true })];
    expect(filterDashboard(rows, 'joao', false).map((r) => r.childId)).toEqual(['a']);
    expect(filterDashboard(rows, '', true).map((r) => r.childId)).toEqual(['b']);
  });
  it('lists only non-zero, in-scope changes', () => {
    expect(changeCounts(row({ newLogs: 2, newCrises: 0, newDocuments: 1 }))).toEqual([
      { key: 'logs', count: 2 },
      { key: 'documents', count: 1 },
    ]);
  });
});

describe('SharedChildrenList (professional dashboard)', () => {
  it('shows what changed, the attention indicator, and filters by name', async () => {
    dashboardMock.mockResolvedValue([
      row({ childId: 'a', name: 'Ana', newCrises: 5, newLogs: 7, needsAttention: true, attentionReasons: ['more_crises_than_usual', 'new_crises'] }),
      row({ childId: 'b', name: 'Bruno', lastViewedAt: '2026-12-01T10:00:00Z' }),
    ]);
    render(<MemoryRouter><SharedChildrenList /></MemoryRouter>);
    const rows = await screen.findAllByTestId('dashboard-row');
    expect(rows).toHaveLength(2);
    expect(within(rows[0]).getByText('Mais crises que o habitual')).toBeInTheDocument();
    expect(within(rows[0]).getByText('5 crises ou comportamentos')).toBeInTheDocument();
    expect(within(rows[0]).getByText('7 registros novos')).toBeInTheDocument();
    expect(within(rows[1]).getByText('Nada novo')).toBeInTheDocument();
    expect(within(rows[0]).getByRole('link')).toHaveAttribute('href', '/shared/children/a');

    await userEvent.type(screen.getByLabelText('Buscar pelo nome'), 'bru');
    expect(screen.getAllByTestId('dashboard-row')).toHaveLength(1);
    expect(screen.getByText('Bruno')).toBeInTheDocument();
  });

  it('filters to children needing attention', async () => {
    dashboardMock.mockResolvedValue([
      row({ childId: 'a', name: 'Ana', newCrises: 1, needsAttention: true, attentionReasons: ['new_crises'] }),
      row({ childId: 'b', name: 'Bruno' }),
    ]);
    render(<MemoryRouter><SharedChildrenList /></MemoryRouter>);
    await screen.findAllByTestId('dashboard-row');
    await userEvent.click(screen.getByRole('button', { name: 'Pedem atenção (1)' }));
    expect(screen.getAllByTestId('dashboard-row')).toHaveLength(1);
  });
});
