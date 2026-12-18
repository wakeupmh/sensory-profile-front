import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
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
const childUpdate = vi.fn();
const getLogs = vi.fn();
const createLog = vi.fn();
const updateLog = vi.fn();
const submitMock = vi.fn();

vi.mock('../context/AuthContext', () => ({ useAuthContext: () => auth }));
vi.mock('../hooks/useOfflineLogQueue', () => ({
  useOutbox: () => ({ submit: (...args: unknown[]) => submitMock(...args) }),
}));
vi.mock('../services/api', async (importOriginal) => {
  const real = await importOriginal<typeof import('../services/api')>();
  return {
    ...real,
    childApi: {
      ...real.childApi,
      list: (...a: unknown[]) => childList(...a),
      update: (...a: unknown[]) => childUpdate(...a),
    },
    logApi: {
      ...real.logApi,
      getLogs: (...a: unknown[]) => getLogs(...a),
      createLog: (...a: unknown[]) => createLog(...a),
      updateLog: (...a: unknown[]) => updateLog(...a),
    },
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

function renderPage(path = '/crise?child=child-1') {
  return render(
    <ToastProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/crise" element={<CrisePage />} />
          <Route path="/logs" element={<p>tela de registros</p>} />
          <Route path="/dashboard" element={<p>início</p>} />
          <Route path="/pausa" element={<p>autocuidado</p>} />
          <Route path="/children/:id" element={<p>perfil</p>} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>,
  );
}

/** Acabou com a crise já anotada: devolve o payload enviado. */
async function finishCrisis(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Acabou' }));
  await screen.findByText('O que pode ter causado?');
  const call = createLog.mock.calls[0] as [string, { data: Record<string, unknown>; notes: unknown; logType: string }];
  return call[1];
}

import { clearCrisisChildSnapshot, readCrisisChildSnapshot, saveCrisisChildSnapshot } from '../services/offline/crisisSnapshot';

beforeEach(async () => {
  localStorage.clear();
  await i18n.changeLanguage('pt-BR');
  childList.mockReset().mockResolvedValue([LIA]);
  childUpdate.mockReset().mockResolvedValue(LIA);
  getLogs.mockReset().mockResolvedValue({ data: [], total: 0, page: 1, limit: 100 });
  createLog.mockReset().mockImplementation(async (_t: string, payload: { childId: string }) => ({ id: 'log-1', childId: payload.childId }));
  updateLog.mockReset().mockImplementation(async (_t: string, id: string) => ({ id }));
  submitMock.mockReset().mockImplementation(async (_kind: string, _payload: unknown, send: (token: string | null) => Promise<unknown>) => ({
    queued: null,
    result: await send('token-123'),
  }));
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('CrisePage: estratégias e o que piora', () => {
  it('mostra um cartão por vez, com contagem, e o que costuma piorar', async () => {
    renderPage();
    expect(await screen.findByText('Peso nos ombros')).toBeInTheDocument();
    expect(screen.getByText('1 de 2')).toBeInTheDocument();
    expect(screen.queryByText('Luz baixa')).toBeNull();
    expect(screen.getByRole('heading', { name: 'O que costuma piorar' })).toBeInTheDocument();
    expect(screen.getByText('secador de cabelo')).toBeInTheDocument();
    expect(screen.getByText('00:00')).toBeInTheDocument();
  });

  it('"Tentar outra" passa para a próxima e volta ao início depois da última', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Peso nos ombros');
    await user.click(screen.getByRole('button', { name: 'Tentar outra' }));
    expect(screen.getByText('Luz baixa')).toBeInTheDocument();
    expect(screen.getByText('2 de 2')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Tentar outra' }));
    expect(screen.getByText('Peso nos ombros')).toBeInTheDocument();
  });

  it('"Ajudou" marca com aria-pressed e continua no mesmo cartão', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Peso nos ombros');
    const helped = screen.getByRole('button', { name: 'Ajudou' });
    expect(helped).toHaveAttribute('aria-pressed', 'false');
    await user.click(helped);
    expect(screen.getByRole('button', { name: 'Ajudou' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Peso nos ombros')).toBeInTheDocument();
  });

  it('põe primeiro o que mais ajudou em crises passadas', async () => {
    getLogs.mockResolvedValue({
      data: [
        { data: { helped: ['Luz baixa'] } },
        { data: { helped: 'lixo' } },
        { data: { helped: ['luz BAIXA', 7] } },
        { data: null },
      ],
      total: 4,
      page: 1,
      limit: 100,
    });
    renderPage();
    expect(await screen.findByText('Luz baixa')).toBeInTheDocument();
    expect(screen.getByText('1 de 2')).toBeInTheDocument();
    expect(getLogs).toHaveBeenCalledWith('token-123', { childId: 'child-1', logType: 'abc', limit: 100 });
  });

  it('o histórico que chega depois do primeiro toque não troca o cartão', async () => {
    let resolveLogs: (v: unknown) => void = () => {};
    getLogs.mockReturnValue(new Promise((r) => { resolveLogs = r; }));
    const user = userEvent.setup();
    renderPage();
    expect(await screen.findByText('Peso nos ombros')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Ajudou/ }));
    resolveLogs({ data: [{ data: { helped: ['Luz baixa'] } }], total: 1, page: 1, limit: 100 });
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.getByText('Peso nos ombros')).toBeInTheDocument();
    expect(screen.getByText('1 de 2')).toBeInTheDocument();
  });

  it('se o histórico não carrega, fica a ordem do perfil sem erro', async () => {
    getLogs.mockRejectedValue(new Error('offline'));
    renderPage();
    expect(await screen.findByText('Peso nos ombros')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('triagem longa: com mais de três, fica recolhido até "Ver mais"', async () => {
    const user = userEvent.setup();
    childList.mockResolvedValue([{ ...LIA, sensoryTriggers: 'barulho\nluz forte\nfila\nmultidão' }]);
    renderPage();
    await screen.findByText('Peso nos ombros');
    expect(screen.queryByText('multidão')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Ver mais' }));
    expect(screen.getByText('multidão')).toBeInTheDocument();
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
    renderPage('/crise');
    await user.click(await screen.findByRole('button', { name: 'Pedro Lima' }));
    expect(await screen.findByText('Abraço firme')).toBeInTheDocument();
  });

  it('sem crianças cadastradas e com erro ao carregar, mostra a mensagem certa', async () => {
    childList.mockResolvedValueOnce([]);
    const { unmount } = renderPage();
    expect(await screen.findByText('Você ainda não tem uma criança cadastrada.')).toBeInTheDocument();
    unmount();
    clearCrisisChildSnapshot();
    childList.mockRejectedValueOnce(new Error('500'));
    renderPage();
    expect(await screen.findByText('Não consegui carregar. Tente de novo.')).toBeInTheDocument();
  });

  it('offline: usa o snapshot salvo da conta para exibir estratégias, gatilhos e cronômetro', async () => {
    saveCrisisChildSnapshot('user-1', [LIA], null);
    childList.mockRejectedValueOnce(new Error('offline'));
    renderPage();
    expect(await screen.findByText('Peso nos ombros')).toBeInTheDocument();
    expect(screen.getByText('secador de cabelo')).toBeInTheDocument();
    expect(screen.getByTestId('crise-timer')).toBeInTheDocument();
    expect(screen.queryByText('Não consegui carregar. Tente de novo.')).toBeNull();
  });

  it('salva snapshot mínimo ao carregar crianças online', async () => {
    renderPage();
    await screen.findByText('Peso nos ombros');
    expect(readCrisisChildSnapshot('user-1', null)?.[0]).toMatchObject({
      id: 'child-1',
      name: 'Lia Souza',
      calmingStrategies: '- Peso nos ombros\n- Luz baixa',
    });
  });

  it('o link de segurança abre a lista e liga para o SAMU', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Peso nos ombros');
    await user.click(screen.getByRole('button', { name: 'Se houver risco de se machucar' }));
    expect(screen.getByRole('link', { name: 'Ligar para o SAMU (192)' })).toHaveAttribute('href', 'tel:192');
  });
});

describe('CrisePage: cronômetro e anúncio', () => {
  it('o cronômetro não é região viva; o anúncio a cada 5 minutos é', async () => {
    renderPage();
    await screen.findByText('Peso nos ombros');
    const timer = screen.getByText('00:00');
    expect(timer.closest('[aria-live]')).toBeNull();
    const region = document.querySelector('.sr-only[aria-live="polite"]');
    expect(region).not.toBeNull();
    expect(region).toHaveTextContent('');
  });

  it('ao chegar a 5 minutos, mostra a linha calma e anuncia uma vez', async () => {
    const realNow = Date.now();
    renderPage();
    await screen.findByText('Peso nos ombros');
    vi.spyOn(Date, 'now').mockReturnValue(realNow + 5 * 60_000 + 2_000);
    await waitFor(() => expect(document.querySelector('.sr-only[aria-live="polite"]')).toHaveTextContent('Já passaram 5 minutos.'), { timeout: 2500 });
    expect(screen.getByText('Já passaram 5 minutos.', { selector: 'p.crise-mark' })).toBeInTheDocument();
  });
});

describe('CrisePage: Acabou', () => {
  it('salva na hora com durationMinutes e helped, e nada de duração nas notas', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Peso nos ombros');
    await user.click(screen.getByRole('button', { name: 'Ajudou' }));
    const payload = await finishCrisis(user);

    expect(payload.logType).toBe('abc');
    expect(payload.notes).toBeNull();
    expect(payload.data.durationMinutes).toBe(1);
    expect(payload.data.helped).toEqual(['Peso nos ombros']);
    expect(payload.data.behavior).toBe('Crise');
  });

  it('sem nada marcado, não envia helped', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Peso nos ombros');
    const payload = await finishCrisis(user);
    expect(payload.data).not.toHaveProperty('helped');
  });

  it('se o salvamento falha, mantém a tentativa e tenta de novo com o mesmo registro e Idempotency-Key', async () => {
    const user = userEvent.setup();
    submitMock.mockRejectedValueOnce(new Error('500'));
    renderPage();
    await screen.findByText('Peso nos ombros');
    await user.click(screen.getByRole('button', { name: 'Acabou' }));
    expect(await screen.findByText(/Não consegui anotar agora/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Tentar anotar de novo' }));
    expect(await screen.findByText('O que pode ter causado?')).toBeInTheDocument();
    expect(submitMock).toHaveBeenCalledTimes(2);
    const firstOpts = submitMock.mock.calls[0][3] as { idempotencyKey?: string };
    const secondOpts = submitMock.mock.calls[1][3] as { idempotencyKey?: string };
    expect(firstOpts?.idempotencyKey).toBeTruthy();
    expect(secondOpts?.idempotencyKey).toBe(firstOpts.idempotencyKey);
    expect(createLog).toHaveBeenCalledWith('token-123', expect.any(Object), { idempotencyKey: firstOpts.idempotencyKey });
  });

  it('offline (fila): diz que vai subir sozinho e pula o momento de perguntas', async () => {
    const user = userEvent.setup();
    submitMock.mockResolvedValueOnce({ queued: { id: 'q-1' }, result: null });
    renderPage();
    await screen.findByText('Peso nos ombros');
    await user.click(screen.getByRole('button', { name: 'Acabou' }));
    expect(await screen.findByText('Anotado. Quando a internet voltar, o registro é enviado.')).toBeInTheDocument();
    expect(screen.queryByText('O que pode ter causado?')).toBeNull();
    expect(screen.queryByText('Quer anotar mais? Tudo é opcional.')).toBeNull();
  });
});

describe('CrisePage: perguntas depois de salvar', () => {
  it('"Salvar" envia o PATCH com a causa escolhida e o que ajudou, sem humor', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Peso nos ombros');
    await user.click(screen.getByRole('button', { name: 'Ajudou' }));
    await finishCrisis(user);

    await user.click(screen.getByRole('button', { name: 'secador de cabelo' }));
    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(updateLog).toHaveBeenCalledTimes(1));
    const [token, id, body] = updateLog.mock.calls[0] as [string, string, { logType: string; data: Record<string, unknown> }];
    expect(token).toBe('token-123');
    expect(id).toBe('log-1');
    // Com logType, o servidor valida o registro ABC inteiro.
    expect(body.logType).toBe('abc');
    expect(body.data).toMatchObject({
      antecedent: 'secador de cabelo',
      behavior: 'Crise',
      durationMinutes: 1,
      helped: ['Peso nos ombros'],
    });
    expect(await screen.findByText('Anotado. Você pode completar depois em Registros.')).toBeInTheDocument();
  });

  it('"Não sei" mantém o rótulo de não informado na causa', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Peso nos ombros');
    await finishCrisis(user);
    await user.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(updateLog).toHaveBeenCalled());
    const body = updateLog.mock.calls[0][2] as { data: { antecedent: string } };
    expect(body.data.antecedent).toBe('Não informado');
  });

  it('"Salvar no perfil" (marcado por padrão) acrescenta a outra coisa às estratégias', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Peso nos ombros');
    await finishCrisis(user);
    await user.type(screen.getByRole('textbox', { name: 'Outra coisa ajudou' }), 'Fone de ouvido');
    expect(screen.getByRole('checkbox', { name: 'Salvar no perfil, para aparecer na próxima vez' })).toBeChecked();
    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(childUpdate).toHaveBeenCalledTimes(1));
    expect(childUpdate).toHaveBeenCalledWith(
      'child-1',
      { calmingStrategies: '- Peso nos ombros\n- Luz baixa\nFone de ouvido' },
      'token-123',
    );
    const body = updateLog.mock.calls[0][2] as { data: { helped: string[] } };
    expect(body.data.helped).toEqual(['Fone de ouvido']);
  });

  it('desmarcando "Salvar no perfil", não mexe no perfil', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Peso nos ombros');
    await finishCrisis(user);
    await user.type(screen.getByRole('textbox', { name: 'Outra coisa ajudou' }), 'Fone de ouvido');
    await user.click(screen.getByRole('checkbox', { name: 'Salvar no perfil, para aparecer na próxima vez' }));
    await user.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(updateLog).toHaveBeenCalled());
    expect(childUpdate).not.toHaveBeenCalled();
  });

  it('"Mal" mostra o link de autocuidado e não guarda o humor', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Peso nos ombros');
    await finishCrisis(user);
    await user.click(screen.getByRole('button', { name: 'Mal' }));
    const link = screen.getByRole('link', { name: 'Um minuto para você' });
    expect(link).toHaveAttribute('href', '/pausa');

    await user.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(updateLog).toHaveBeenCalled());
    const data = (updateLog.mock.calls[0][2] as { data: Record<string, unknown> }).data;
    expect(Object.keys(data)).not.toContain('mood');
    expect(Object.values(data)).not.toContain('Mal');
  });

  it('"Bem" não mostra o link de autocuidado', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Peso nos ombros');
    await finishCrisis(user);
    await user.click(screen.getByRole('button', { name: 'Bem' }));
    expect(screen.queryByRole('link', { name: 'Um minuto para você' })).toBeNull();
  });

  it('erro ao salvar mostra aviso e mantém o formulário', async () => {
    const user = userEvent.setup();
    updateLog.mockRejectedValueOnce(new Error('500'));
    renderPage();
    await screen.findByText('Peso nos ombros');
    await finishCrisis(user);
    await user.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(await screen.findByText('Não consegui salvar agora. Tente de novo.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeInTheDocument();
  });

  it('"Pular" vai para o fim, com os links para Registros e para o início', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Peso nos ombros');
    await finishCrisis(user);
    await user.click(screen.getByRole('button', { name: 'Pular' }));
    expect(updateLog).not.toHaveBeenCalled();
    expect(screen.getByRole('link', { name: 'Abrir Registros' })).toHaveAttribute('href', '/logs');
    const back = screen.getByRole('link', { name: 'Voltar ao início' });
    expect(back).toHaveAttribute('href', '/dashboard');
    expect(within(back.parentElement as HTMLElement).getByText('Anotado. Você pode completar depois em Registros.')).toBeInTheDocument();
  });

  it('depois do "Acabou", o título diz que passou e quanto durou, sem cronômetro', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Peso nos ombros');
    await finishCrisis(user);
    expect(screen.getByRole('heading', { level: 1, name: 'A crise passou' })).toBeInTheDocument();
    expect(screen.getByText(/Durou cerca de 1 minuto/)).toBeInTheDocument();
    expect(screen.queryByTestId('crise-timer')).toBeNull();
  });
});
