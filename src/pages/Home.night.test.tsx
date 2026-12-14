import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Home from './Home';
import '../i18n';

vi.mock('../context/AuthContext', () => ({
  useAuthContext: () => ({ getToken: async () => 't', isLoaded: true, session: { user: { id: 'u1' } } }),
}));
vi.mock('../services/api', () => ({
  childApi: { list: async () => [{ id: 'c1', name: 'Lia', userId: 'u1' }] },
  assessmentApi: {
    getAllAssessments: async () => ({
      data: [{ id: 'a1', childName: 'Lia', examinerName: 'Dra. Teste', createdAt: '2026-12-01T10:00:00Z', instrumentId: 'crianca-3-14' }],
    }),
    deleteAssessment: async () => undefined,
  },
  draftApi: { getDraft: async () => null, deleteDraft: async () => undefined },
}));
vi.mock('../components/dashboard/TodaySky', () => ({
  default: ({ quiet }: { quiet?: boolean }) => <div data-testid="today-sky" data-quiet={String(Boolean(quiet))} />,
}));
// Os cartões de momento seguem o contrato de HomeMoments: mostram só se `active`, e avisam se têm algo.
const { momentStub } = vi.hoisted(() => ({
  momentStub: (testId: string | null, available: boolean) => async () => {
    const React = await import('react');
    return {
      default: function Stub({ active, onAvailability }: { active?: boolean; onAvailability?: (a: boolean) => void }) {
        React.useEffect(() => {
          onAvailability?.(available);
          // eslint-disable-next-line react-hooks/exhaustive-deps
        }, []);
        return active && testId ? React.createElement('div', { 'data-testid': testId }) : null;
      },
    };
  },
}));
vi.mock('../components/dashboard/SmallMoments', momentStub('moments', true));
vi.mock('../components/carer/CarerCheckIn', momentStub('carer-check-in', true));
vi.mock('../components/carer/HardDayReminders', momentStub(null, false));
vi.mock('../components/dashboard/NoticedCard', momentStub(null, false));
vi.mock('../components/handoff/LastHandoffCard', momentStub(null, false));
vi.mock('../components/dashboard/QuickActionsStrip', () => ({ default: () => <div data-testid="quick-actions" /> }));
vi.mock('../components/dashboard/ChildHubGrid', () => ({ default: () => <div data-testid="hub-grid" /> }));
vi.mock('../components/appointment-prep/UpcomingConsultPrompt', () => ({ default: () => <div data-testid="consult-prompt" /> }));
vi.mock('../components/logs/OneTapLogSheet', () => ({ default: () => null }));
vi.mock('../components/domain/AddFab', () => ({ default: () => null }));

const REPORT_LINK = '/assessment/a1/report';
const renderHome = () =>
  render(
    <MemoryRouter>
      <Home />
    </MemoryRouter>,
  );

/** Relógio fixo: só a Data é falsa, os timers continuam reais. */
const setClock = (h: number, m = 0, day = 14) => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, day, h, m));
};

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
});
afterEach(() => {
  vi.useRealTimers();
  sessionStorage.clear();
});

describe('Home em modo noite', () => {
  it('à noite, fica com o céu e um só momento; o resto some atrás de "Mostrar mais"', async () => {
    setClock(22, 30);
    const { container } = renderHome();

    expect(await screen.findByTestId('today-sky')).toHaveAttribute('data-quiet', 'true');
    expect(await screen.findByTestId('moments')).toBeInTheDocument();
    // Um momento por visita: o check-in do cuidador espera a próxima.
    expect(screen.queryByTestId('carer-check-in')).toBeNull();
    expect(screen.queryByTestId('quick-actions')).toBeNull();
    expect(screen.queryByTestId('hub-grid')).toBeNull();
    expect(screen.queryByTestId('consult-prompt')).toBeNull();
    expect(container.querySelector(`a[href="${REPORT_LINK}"]`)).toBeNull();

    const more = screen.getByRole('button', { name: 'Mostrar mais' });
    expect(more).toHaveAttribute('aria-expanded', 'false');
  });

  it('"Mostrar mais" revela os blocos e "Mostrar menos" os esconde de novo', async () => {
    setClock(22, 30);
    const { container } = renderHome();
    fireEvent.click(await screen.findByRole('button', { name: 'Mostrar mais' }));

    expect(screen.getByTestId('quick-actions')).toBeInTheDocument();
    expect(screen.getByTestId('hub-grid')).toBeInTheDocument();
    expect(container.querySelector(`a[href="${REPORT_LINK}"]`)).not.toBeNull();
    const less = screen.getByRole('button', { name: 'Mostrar menos' });
    expect(less).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(less);
    await waitFor(() => expect(screen.queryByTestId('quick-actions')).toBeNull());
  });

  it('a escolha de "Mostrar mais" já vale ao reabrir a Home na mesma noite', async () => {
    sessionStorage.setItem('vela.nightTone.expandedUntil', new Date(2026, 11, 15, 6).toISOString());
    setClock(23, 15);
    renderHome();
    expect(await screen.findByTestId('quick-actions')).toBeInTheDocument();
  });
});

describe('Home de dia', () => {
  it('não tem o botão e mostra tudo', async () => {
    setClock(12, 0);
    const { container } = renderHome();
    expect(await screen.findByTestId('quick-actions')).toBeInTheDocument();
    expect(screen.getByTestId('hub-grid')).toBeInTheDocument();
    expect(container.querySelector(`a[href="${REPORT_LINK}"]`)).not.toBeNull();
    expect(screen.queryByRole('button', { name: /Mostrar (mais|menos)/ })).toBeNull();
    expect(screen.getByTestId('today-sky')).toHaveAttribute('data-quiet', 'false');
  });
});
