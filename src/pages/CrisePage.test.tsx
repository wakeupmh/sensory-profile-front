import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import i18n from '../i18n';
import { ToastProvider } from '../context/ToastContext';

const auth = vi.hoisted(() => ({
  getToken: async () => 'token-123',
  isLoaded: true,
  session: { user: { id: 'user-1' } },
  signOut: async () => undefined,
}));

const childList = vi.fn();
const createLog = vi.fn();

vi.mock('../context/AuthContext', () => ({ useAuthContext: () => auth }));
vi.mock('../services/api', async (importOriginal) => {
  const real = await importOriginal<typeof import('../services/api')>();
  return {
    ...real,
    childApi: { ...real.childApi, list: (...a: unknown[]) => childList(...a) },
    logApi: { ...real.logApi, createLog: (...a: unknown[]) => createLog(...a) },
  };
});

import CrisePage from './CrisePage';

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

function renderPage(path = '/crise') {
  return render(
    <ToastProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/crise" element={<CrisePage />} />
          <Route path="/logs" element={<p>tela de registros</p>} />
          <Route path="/children/:id" element={<p>perfil</p>} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>,
  );
}

beforeEach(async () => {
  await i18n.changeLanguage('pt-BR');
  childList.mockReset().mockResolvedValue([LIA]);
  createLog.mockReset().mockImplementation(async (_t: string, payload: { childId: string }) => ({ id: 'log-1', childId: payload.childId }));
});

describe('CrisePage', () => {
  it('mostra as estratégias em tópicos e o que costuma piorar, separados', async () => {
    renderPage();
    expect(await screen.findByText('Peso nos ombros')).toBeInTheDocument();
    expect(screen.getByText('Luz baixa')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'O que costuma piorar' })).toBeInTheDocument();
    expect(screen.getByText('secador de cabelo')).toBeInTheDocument();
    expect(screen.getByText('00:00')).toBeInTheDocument();
  });

  it('sem estratégias, orienta a anotar depois no perfil', async () => {
    childList.mockResolvedValue([{ ...LIA, calmingStrategies: null, sensoryTriggers: null }]);
    const user = userEvent.setup();
    renderPage();
    expect(await screen.findByText('Você ainda não anotou o que acalma. Dá para fazer isso depois no perfil.')).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Abrir o perfil' }));
    expect(await screen.findByText('perfil')).toBeInTheDocument();
  });

  it('com várias crianças, pede para escolher antes de mostrar o plano', async () => {
    const user = userEvent.setup();
    childList.mockResolvedValue([LIA, { ...LIA, id: 'child-2', name: 'Pedro Lima', calmingStrategies: 'Abraço firme' }]);
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Pedro Lima' }));
    expect(await screen.findByText('Abraço firme')).toBeInTheDocument();
  });

  it('"Acabou" salva a crise com a duração nas notas', async () => {
    const user = userEvent.setup();
    renderPage('/crise?child=child-1');
    await screen.findByText('Peso nos ombros');
    await user.click(screen.getByRole('button', { name: 'Acabou' }));

    expect(await screen.findByText('Anotado. Você pode completar depois em Registros.')).toBeInTheDocument();
    expect(createLog).toHaveBeenCalledTimes(1);
    const [, payload] = createLog.mock.calls[0] as [string, { childId: string; logType: string; notes: string; data: { behavior: string } }];
    expect(payload.childId).toBe('child-1');
    expect(payload.logType).toBe('abc');
    expect(payload.notes).toBe('Durou cerca de 1 minuto.');
    expect(payload.data.behavior).toBe('Crise');
    expect(screen.getByRole('link', { name: 'Abrir Registros' })).toHaveAttribute('href', '/logs');
    expect(screen.getByRole('link', { name: 'Voltar ao início' })).toHaveAttribute('href', '/dashboard');
  });

  it('se salvar falha, mantém a duração e tenta de novo com a mesma', async () => {
    const user = userEvent.setup();
    createLog.mockRejectedValueOnce(new Error('500'));
    renderPage('/crise?child=child-1');
    await screen.findByText('Peso nos ombros');
    await user.click(screen.getByRole('button', { name: 'Acabou' }));

    expect(await screen.findByText(/Não consegui anotar agora/)).toBeInTheDocument();
    expect(screen.getByText('Durou cerca de 1 minuto.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Tentar anotar de novo' }));
    await waitFor(() => expect(screen.getByText('Anotado. Você pode completar depois em Registros.')).toBeInTheDocument());
    expect(createLog).toHaveBeenCalledTimes(2);
    expect(createLog.mock.calls[1][1].notes).toBe('Durou cerca de 1 minuto.');
  });

  it('o cronômetro é visível e não é região viva; só o anúncio por minuto é', async () => {
    renderPage('/crise?child=child-1');
    await screen.findByText('Peso nos ombros');
    const timer = screen.getByText('00:00');
    expect(timer.closest('[aria-live]')).toBeNull();
    const liveRegions = document.querySelectorAll('[aria-live="polite"]');
    expect(liveRegions.length).toBeGreaterThan(0);
  });

  it('o cronômetro anda sozinho', async () => {
    const realNow = Date.now();
    renderPage('/crise?child=child-1');
    await screen.findByText('Peso nos ombros');
    const spy = vi.spyOn(Date, 'now').mockReturnValue(realNow + 65_000);
    await waitFor(() => expect(screen.getByText(/^01:0[45]$/)).toBeInTheDocument(), { timeout: 2500 });
    spy.mockRestore();
  });
});
