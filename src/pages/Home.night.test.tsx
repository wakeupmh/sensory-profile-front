import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Home from './Home';
import '../i18n';

vi.mock('../context/AuthContext', () => ({
  useAuthContext: () => ({ getToken: async () => 't', isLoaded: true, session: { user: { id: 'u1' } } }),
}));
const kids = vi.hoisted(() => ({ list: [] as { id: string; name: string; userId: string }[] }));
vi.mock('../services/api', () => ({
  childApi: { list: async () => kids.list },
  assessmentApi: {
    getAllAssessments: async () => ({
      data: [{ id: 'a1', childName: 'Lia', examinerName: 'Dra. Teste', createdAt: '2026-12-01T10:00:00Z', instrumentId: 'atec' }],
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
vi.mock('../components/dashboard/ChildHubGrid', () => ({ default: () => <div data-testid="hub-grid" /> }));
vi.mock('../components/appointment-prep/UpcomingConsultPrompt', momentStub(null, false));
vi.mock('../components/carer/CarerHeavyCard', momentStub(null, false));
vi.mock('../components/reminders/AssignedToMeCard', momentStub(null, false));
vi.mock('../components/reminders/TodayRemindersCard', momentStub(null, false));
vi.mock('../components/bottles/RepliesCard', momentStub(null, false));
vi.mock('../components/bottles/AshoreCard', momentStub(null, false));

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
  kids.list = [{ id: 'c1', name: 'Lia', userId: 'u1' }];
  localStorage.clear();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('Home', () => {
  it('à noite, o céu pergunta baixo e a única coisa abaixo é fechar o dia', async () => {
    setClock(22, 30);
    renderHome();
    expect(await screen.findByTestId('today-sky')).toHaveAttribute('data-quiet', 'true');
    expect(await screen.findByTestId('closeday-cards')).toBeInTheDocument();
    expect(screen.queryByTestId('moments')).toBeNull();
    expect(screen.queryByRole('button', { name: /Mostrar/ })).toBeNull();
  });

  it('de dia, o céu, a crise a um toque e um só cartão', async () => {
    setClock(12, 0);
    const { container } = renderHome();
    expect(await screen.findByTestId('moments')).toBeInTheDocument();
    expect(screen.getByTestId('today-sky')).toHaveAttribute('data-quiet', 'false');
    expect(screen.getByRole('link', { name: 'Crise agora' })).toHaveAttribute('href', '/crise');
    expect(screen.queryByTestId('carer-check-in')).toBeNull();
    // As avaliações e a única criança têm o próprio lugar no menu.
    expect(container.querySelector(`a[href="${REPORT_LINK}"]`)).toBeNull();
    expect(screen.queryByTestId('hub-grid')).toBeNull();
  });

  it('com mais de uma criança, elas aparecem', async () => {
    setClock(12, 0);
    kids.list = [{ id: 'c1', name: 'Lia', userId: 'u1' }, { id: 'c2', name: 'Theo', userId: 'u1' }];
    renderHome();
    expect(await screen.findByTestId('hub-grid')).toBeInTheDocument();
  });
});
