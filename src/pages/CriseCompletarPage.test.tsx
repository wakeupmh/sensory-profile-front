import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import i18n from '../i18n';

const auth = vi.hoisted(() => ({
  getToken: async () => 'token-123',
  isLoaded: true,
  session: { user: { id: 'user-1' } },
  signOut: async () => undefined,
}));

const getLog = vi.fn();
const childList = vi.fn();

vi.mock('../context/AuthContext', () => ({ useAuthContext: () => auth }));
vi.mock('../services/api', async (importOriginal) => {
  const real = await importOriginal<typeof import('../services/api')>();
  return {
    ...real,
    logApi: {
      ...real.logApi,
      getLog: (...a: unknown[]) => getLog(...a),
    },
    childApi: {
      ...real.childApi,
      list: (...a: unknown[]) => childList(...a),
    },
  };
});

import CriseCompletarPage from './CriseCompletarPage';

const LIA = {
  id: 'child-1',
  userId: 'user-1',
  name: 'Lia Souza',
  birthDate: '2019-03-10',
  calmingStrategies: '- Peso nos ombros\n- Luz baixa',
  sensoryTriggers: 'secador de cabelo',
  createdAt: '',
  updatedAt: '',
};

const CRISIS = {
  id: 'log-1',
  childId: 'child-1',
  logType: 'abc',
  occurredAt: '2026-12-14T10:00:00.000Z',
  data: { antecedent: 'Não informado', behavior: 'Crise', durationMinutes: 5 },
  createdAt: '',
  updatedAt: '',
};

function renderPage(path = '/crise/completar/log-1') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/crise/completar/:logId" element={<CriseCompletarPage />} />
        <Route path="/diario" element={<p>tela do diário</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('CriseCompletarPage', () => {
  beforeEach(async () => {
    getLog.mockReset();
    childList.mockReset();
    await i18n.changeLanguage('pt-BR');
  });

  it('renders the debrief for a found crisis log', async () => {
    getLog.mockResolvedValue(CRISIS);
    childList.mockResolvedValue([LIA]);
    renderPage();

    expect(await screen.findByRole('heading', { name: 'Completar a crise' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Quer anotar mais? Tudo é opcional.' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Peso nos ombros' })).toBeInTheDocument();
    expect(screen.getByText(/durou cerca de 5 minutos/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Voltar' })).toHaveAttribute('href', '/diario');

    expect(getLog).toHaveBeenCalledWith('token-123', 'log-1', expect.anything());
  });

  it('shows the error state when the log cannot be loaded', async () => {
    getLog.mockRejectedValue(new Error('boom'));
    childList.mockResolvedValue([LIA]);
    renderPage();

    expect(await screen.findByText('Não foi possível abrir este registro agora.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Voltar ao diário' })).toHaveAttribute('href', '/diario');
    expect(screen.queryByRole('heading', { name: 'Completar a crise' })).not.toBeInTheDocument();
  });

  it('shows a quiet message when the log is not an abc log', async () => {
    getLog.mockResolvedValue({ ...CRISIS, logType: 'mood', data: { mood: 'good' } });
    childList.mockResolvedValue([LIA]);
    renderPage();

    expect(await screen.findByText('Este registro não é uma crise.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Voltar ao diário' })).toHaveAttribute('href', '/diario');
  });
});
