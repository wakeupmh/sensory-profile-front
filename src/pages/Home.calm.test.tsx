import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Home from './Home';
import i18n from '../i18n';
import { CALM_KEY, setCalmUntil } from '../utils/calmMode';
import CalmBanner from '../components/calm/CalmBanner';

const api = vi.hoisted(() => ({
  setCalmUntil: vi.fn(async () => ({ email: null, reminderEmailsEnabled: true })),
  give: vi.fn(async () => ({ id: 'd1', medicationId: 'm1', medicationName: 'Risperidona', dosage: null, givenAt: new Date().toISOString(), canDelete: true })),
}));
// Stable like the real context: effects depend on getToken's identity.
const stableAuth = vi.hoisted(() => ({ getToken: async () => 't', isLoaded: true, session: { user: { id: 'u1' } } }));

vi.mock('../context/AuthContext', () => ({ useAuthContext: () => stableAuth }));
vi.mock('../context/ToastContext', () => ({
  useToast: () => ({ success: vi.fn(), info: vi.fn(), error: vi.fn() }),
}));
vi.mock('../services/api', () => ({
  childApi: { list: async () => [{ id: 'c1', name: 'Lia', userId: 'u1' }] },
  assessmentApi: { getAllAssessments: async () => ({ data: [] }), deleteAssessment: async () => undefined },
  draftApi: { getDraft: async () => null, deleteDraft: async () => undefined },
  notificationApi: { setCalmUntil: api.setCalmUntil },
  medicationApi: {
    list: async () => [{ id: 'm1', userId: 'u1', childId: 'c1', name: 'Risperidona', dosage: '1 ml', active: true }],
  },
  medicationDoseApi: { list: async () => [], give: api.give },
}));
vi.mock('../services/api/carer', () => ({
  carerApi: { list: async () => ({ entries: [], checkedInToday: true, nudge: false }) },
}));
vi.mock('../components/dashboard/TodaySky', () => ({
  default: () => <div data-testid="today-sky" />,
}));
vi.mock('../components/dashboard/SmallMoments', () => ({ default: () => null }));
vi.mock('../components/carer/CarerCheckIn', () => ({ default: () => null }));
vi.mock('../components/carer/HardDayReminders', () => ({ default: () => null }));
vi.mock('../components/dashboard/NoticedCard', () => ({ default: () => null }));
vi.mock('../components/handoff/LastHandoffCard', () => ({ default: () => null }));
vi.mock('../components/dashboard/QuickActionsStrip', () => ({ default: () => <div data-testid="quick-actions" /> }));
vi.mock('../components/dashboard/ChildHubGrid', () => ({ default: () => <div data-testid="hub-grid" /> }));
vi.mock('../components/appointment-prep/UpcomingConsultPrompt', () => ({ default: () => null }));
vi.mock('../components/logs/OneTapLogSheet', () => ({ default: () => null }));
vi.mock('../components/domain/AddFab', () => ({ default: () => null }));

/** Relógio fixo em 14 de dezembro, 14:00 (só a Data é falsa). */
const setClock = () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 14, 14, 0));
};
const TOMORROW_6 = new Date(2026, 11, 15, 6, 0).toISOString();
const YESTERDAY_6 = new Date(2026, 11, 14, 6, 0).toISOString();

// O aviso do topo vive no Layout; aqui ele entra junto para testar o desligar.
const renderHome = (withBanner = false) =>
  render(
    <MemoryRouter>
      {withBanner && <CalmBanner />}
      <Home />
    </MemoryRouter>,
  );

describe('Home em modo dia difícil', () => {
  beforeAll(async () => {
    await i18n.changeLanguage('pt-BR');
  });
  beforeEach(() => {
    localStorage.clear();
    setCalmUntil(null);
    vi.clearAllMocks();
    setClock();
  });
  afterEach(() => {
    vi.useRealTimers();
    setCalmUntil(null);
  });

  it('com o modo ligado, mostra só três cartões e o aviso de volta ao normal', async () => {
    setCalmUntil(TOMORROW_6);
    renderHome(true);

    const home = await screen.findByTestId('calm-home');
    const crisis = within(home).getByRole('link', { name: /Registrar uma crise/ });
    expect(crisis).toHaveAttribute('href', '/crise');
    expect(crisis).toHaveTextContent('Tela calma para o momento da crise. Anota a duração no fim.');
    expect(within(home).getByRole('button', { name: /Pedir ajuda/ })).toBeInTheDocument();
    expect(await screen.findByText('Risperidona')).toBeInTheDocument();
    expect(screen.getByText('Remédios de hoje')).toBeInTheDocument();

    expect(screen.getByTestId('calm-banner')).toHaveTextContent('Modo dia difícil ligado');
    expect(screen.queryByTestId('today-sky')).toBeNull();
    expect(screen.queryByTestId('quick-actions')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Hoje está difícil' })).toBeNull();
  });

  it('"Pedir ajuda" mostra a mensagem pronta e o CVV 188', async () => {
    setCalmUntil(TOMORROW_6);
    renderHome();
    fireEvent.click(await screen.findByRole('button', { name: /Pedir ajuda/ }));

    expect(await screen.findByTestId('calm-help-message')).toHaveTextContent(
      'Hoje está difícil aqui. Você consegue me ajudar com o resto do dia?',
    );
    expect(screen.getByRole('link', { name: 'Ligar para o CVV (188)' })).toHaveAttribute('href', 'tel:188');
    expect(screen.getByRole('link', { name: 'Passar o turno para outra pessoa' })).toHaveAttribute('href', '/children/c1/turno');
  });

  it('"Voltar ao normal" no aviso desliga o modo e avisa o servidor com null', async () => {
    setCalmUntil(TOMORROW_6);
    renderHome(true);
    fireEvent.click(await screen.findByRole('button', { name: 'Voltar ao normal' }));

    expect(await screen.findByTestId('today-sky')).toBeInTheDocument();
    expect(screen.queryByTestId('calm-home')).toBeNull();
    expect(JSON.parse(localStorage.getItem(CALM_KEY) ?? 'null')).toEqual({ until: null });
    await waitFor(() => expect(api.setCalmUntil).toHaveBeenCalledWith('t', null));
  });

  it('"Hoje está difícil" liga até amanhã às 06:00 e avisa o servidor', async () => {
    renderHome();
    fireEvent.click(await screen.findByRole('button', { name: 'Hoje está difícil' }));

    expect(await screen.findByTestId('calm-home')).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem(CALM_KEY) ?? 'null')).toEqual({ until: TOMORROW_6 });
    await waitFor(() => expect(api.setCalmUntil).toHaveBeenCalledWith('t', TOMORROW_6));
  });

  it('"Dei agora" registra a dose pelo mesmo caminho do prontuário', async () => {
    setCalmUntil(TOMORROW_6);
    renderHome();
    fireEvent.click(await screen.findByRole('button', { name: /Anotar que dei Risperidona/ }));
    await waitFor(() => expect(api.give).toHaveBeenCalledWith('t', 'c1', 'm1'));
  });

  it('depois que o dia difícil acaba, mostra uma vez "Como está hoje?" com as duas saídas', async () => {
    setCalmUntil(YESTERDAY_6);
    renderHome();

    expect(await screen.findByRole('heading', { name: 'Como está hoje?' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Voltar ao normal' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mais um dia' })).toBeInTheDocument();
    expect(screen.getByTestId('today-sky')).toBeInTheDocument();
  });

  it('"Mais um dia" estende até as 06:00 de amanhã', async () => {
    setCalmUntil(YESTERDAY_6);
    renderHome();
    fireEvent.click(await screen.findByRole('button', { name: 'Mais um dia' }));

    expect(await screen.findByTestId('calm-home')).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem(CALM_KEY) ?? 'null')).toEqual({ until: new Date(2026, 11, 15, 6, 0).toISOString() });
  });
});
