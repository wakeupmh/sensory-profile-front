import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '../../i18n';
import TodaySky from './TodaySky';
import type { ChildData } from '../../services/api';

const createLog = vi.fn();
const deleteLog = vi.fn();
const getLogs = vi.fn();
const submitMock = vi.fn();
const discardMock = vi.fn();

vi.mock('../../context/AuthContext', () => ({
  useAuthContext: () => ({ getToken: async () => 'tok' }),
}));
vi.mock('../../hooks/useOfflineLogQueue', () => ({
  useOutbox: () => ({
    submit: (...a: unknown[]) => submitMock(...a),
    discard: (...a: unknown[]) => discardMock(...a),
  }),
}));
vi.mock('../../services/api', () => ({
  logApi: {
    createLog: (...a: unknown[]) => createLog(...a),
    deleteLog: (...a: unknown[]) => deleteLog(...a),
    getLogs: (...a: unknown[]) => getLogs(...a),
  },
}));

const kid = (id: string, name: string): ChildData => ({
  id, userId: 'u', name, birthDate: '2020-01-01', createdAt: '2024-01-01T00:00:00Z', updatedAt: '2024-01-01T00:00:00Z',
});
const settle = () => act(() => new Promise((r) => setTimeout(r, 420)));
const renderSky = (kids = [kid('c1', 'Lucas Mendes')]) =>
  render(
    <MemoryRouter>
      <TodaySky childrenList={kids} />
    </MemoryRouter>,
  );

beforeAll(async () => {
  await i18n.changeLanguage('pt-BR');
});
beforeEach(() => {
  localStorage.clear();
  createLog.mockReset();
  deleteLog.mockReset();
  getLogs.mockReset().mockResolvedValue({ data: [] });
  discardMock.mockReset();
  submitMock.mockReset().mockImplementation(async (_kind: string, _payload: unknown, send: (t: string | null) => Promise<unknown>) => ({
    queued: null,
    result: await send('tok'),
  }));
});

describe('TodaySky — o céu do dia', () => {
  it('pergunta pela criança pelo primeiro nome', () => {
    renderSky();
    expect(screen.getByRole('heading', { level: 1, name: 'Como está Lucas agora?' })).toBeInTheDocument();
  });

  it('à noite (modo noite), pergunta pelo dia, em frase mais curta', () => {
    render(
      <MemoryRouter>
        <TodaySky childrenList={[kid('c1', 'Lucas Mendes')]} quiet />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Como foi o dia de Lucas?' })).toBeInTheDocument();
  });

  it('um gesto guarda o humor, e desfazer apaga sem perguntar', async () => {
    createLog.mockResolvedValue({ id: 'log-1', occurredAt: new Date().toISOString() });
    deleteLog.mockResolvedValue(undefined);
    renderSky();
    fireEvent.click(screen.getByRole('radio', { name: /Muito bem/ }));
    await settle();
    await waitFor(() => expect(createLog).toHaveBeenCalled());
    const [, payload, opts] = createLog.mock.calls[0];
    expect(payload).toMatchObject({ childId: 'c1', logType: 'mood', data: { level: 5 } });
    expect(opts.idempotencyKey).toBeTruthy();
    expect(await screen.findByText(/Anotado às/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Desfazer' }));
    await waitFor(() => expect(deleteLog).toHaveBeenCalledWith('tok', 'log-1'));
    expect(await screen.findByText('Desfeito. Nada ficou salvo.')).toBeInTheDocument();
    // A fresh horizon: nothing chosen.
    expect(screen.getAllByRole('radio').every((r) => r.getAttribute('aria-checked') === 'false')).toBe(true);
  });

  it('confirma o salvamento com uma vibração curta', async () => {
    const vibrate = vi.fn().mockReturnValue(true);
    Object.defineProperty(navigator, 'vibrate', { configurable: true, writable: true, value: vibrate });
    createLog.mockResolvedValue({ id: 'log-v', occurredAt: new Date().toISOString() });
    renderSky();
    fireEvent.click(screen.getByRole('radio', { name: /Muito bem/ }));
    await screen.findByText(/Anotado às/);
    expect(vibrate).toHaveBeenCalledWith(12);
    Object.defineProperty(navigator, 'vibrate', { configurable: true, writable: true, value: undefined });
  });

  it('se falhar, diz e tenta de novo com a mesma chave', async () => {
    createLog.mockRejectedValueOnce(new Error('offline')).mockResolvedValue({ id: 'log-2', occurredAt: new Date().toISOString() });
    renderSky();
    fireEvent.click(screen.getByRole('radio', { name: '😟 Difícil' }));
    await settle();
    expect(await screen.findByRole('alert')).toHaveTextContent('Não consegui salvar agora.');
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    await screen.findByText(/Anotado às/);
    expect(createLog.mock.calls[1][2].idempotencyKey).toBe(createLog.mock.calls[0][2].idempotencyKey);
  });

  it('sem rede, guarda na caixa de saída e desfazer descarta da fila', async () => {
    submitMock.mockResolvedValue({
      queued: { id: 'q-1', queuedAt: new Date().toISOString() },
      result: null,
    });
    renderSky();
    fireEvent.click(screen.getByRole('radio', { name: /Muito bem/ }));
    await settle();
    await waitFor(() => expect(submitMock).toHaveBeenCalled());
    expect(submitMock.mock.calls[0][1]).toMatchObject({ childId: 'c1', logType: 'mood', data: { level: 5 } });
    expect(submitMock.mock.calls[0][3].idempotencyKey).toBeTruthy();
    expect(await screen.findByText(/1 registro aguardando|Quando a internet voltar/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Desfazer' }));
    expect(discardMock).toHaveBeenCalledWith('q-1');
    expect(deleteLog).not.toHaveBeenCalled();
    expect(await screen.findByText('Desfeito. Nada ficou salvo.')).toBeInTheDocument();
  });

  it('lembra o que já foi anotado hoje a partir da única busca da semana', async () => {
    const earlierToday = new Date();
    earlierToday.setHours(0, 10, 0, 0);
    const laterToday = new Date();
    laterToday.setHours(0, 30, 0, 0);
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    getLogs.mockResolvedValue({
      data: [
        { id: 'yday', logType: 'mood', occurredAt: yesterday.toISOString(), data: { level: 1 } },
        { id: 'old-1', logType: 'mood', occurredAt: earlierToday.toISOString(), data: { level: 2 } },
        { id: 'abc', logType: 'abc', occurredAt: laterToday.toISOString(), data: {} },
        { id: 'latest', logType: 'mood', occurredAt: laterToday.toISOString(), data: { level: 4 } },
      ],
    });
    renderSky();
    expect(await screen.findByText(/Hoje às .*Bem/)).toBeInTheDocument();
    expect(getLogs).toHaveBeenCalledTimes(1);
    expect(getLogs.mock.calls[0][1]).toMatchObject({ childId: 'c1', limit: 200 });
    expect(getLogs.mock.calls[0][1]).not.toHaveProperty('logType');
    expect(getLogs.mock.calls[0][2]).toBeInstanceOf(AbortSignal);
  });

describe('TodaySky — o mar da semana', () => {
  const dayAgo = (n: number, hour = 10) => {
    const d = new Date();
    d.setDate(d.getDate() - n);
    d.setHours(hour, 0, 0, 0);
    return d.toISOString();
  };
  const weekOf = (...logs: Array<{ logType: string; days: number; level?: number }>) =>
    logs.map((l, i) => ({
      id: `w${i}`,
      childId: 'c1',
      logType: l.logType,
      occurredAt: dayAgo(l.days),
      data: l.level ? { level: l.level } : {},
    }));
  const answerWeek = (week: unknown[] | 'fail') =>
    getLogs.mockImplementation(() =>
      week === 'fail' ? Promise.reject(new Error('down')) : Promise.resolve({ data: week }),
    );

  it('sem dados de semana, o mar fica estável e não diz nada em tela', async () => {
    renderSky();
    await settle();
    expect(screen.queryByText(/O mar desta semana/)).toBeInTheDocument(); // só para leitores de tela
    expect(screen.getByText('O mar desta semana: estável')).toHaveClass('sr-only');
    expect(document.querySelector('[data-sea-state="steady"]')).not.toBeNull();
  });

  it('semana calma (humor alto, sem crise) vira a frase de leitura de tela em pt-BR', async () => {
    // Past days only: today's 10:00 may still be in the future when the suite runs.
    answerWeek(weekOf({ logType: 'mood', days: 1, level: 5 }, { logType: 'mood', days: 2, level: 5 }, { logType: 'mood', days: 3, level: 4 }));
    renderSky();
    expect(await screen.findByText('O mar desta semana: calmo')).toBeInTheDocument();
    expect(document.querySelector('[data-sea-state="calm"]')).not.toBeNull();
  });

  it('pede só a semana (sem filtro de tipo) e cancela ao trocar de criança', async () => {
    answerWeek([]);
    renderSky([kid('c1', 'Lucas Mendes'), kid('c2', 'Bia Souza')]);
    await settle();
    const weekCall = getLogs.mock.calls.find(([, params]) => params.limit === 200);
    expect(weekCall).toBeTruthy();
    expect(weekCall?.[1]).toMatchObject({ childId: 'c1', limit: 200 });
    expect(weekCall?.[1]).not.toHaveProperty('logType');
    expect(typeof weekCall?.[1].from).toBe('string');
    expect(weekCall?.[2]).toBeInstanceOf(AbortSignal);
  });

  it('falha ao ler a semana: continua estável e a pergunta funciona', async () => {
    answerWeek('fail');
    renderSky();
    await settle();
    expect(screen.getByText('O mar desta semana: estável')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Como está Lucas agora?' })).toBeInTheDocument();
  });

  it('mantém a estrutura de acessibilidade da seção usada pelo tour', () => {
    renderSky();
    const section = document.querySelector('section[aria-labelledby="today-sky-ask"]');
    expect(section).not.toBeNull();
    expect(section?.querySelector('#today-sky-ask')).not.toBeNull();
  });
});

  it('com várias crianças, deixa escolher e lembra a escolha', () => {
    renderSky([kid('c1', 'Lucas Mendes'), kid('c2', 'Bia Souza')]);
    fireEvent.click(screen.getByRole('button', { name: 'Bia' }));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Como está Bia agora?');
    expect(localStorage.getItem('vela.sky.child')).toBe('c2');
  });

  it('recebe de volta quem sumiu, sem cobrar, e não diz nada a quem está começando', async () => {
    const old = { id: 'l1', logType: 'mood', data: { level: 3 }, occurredAt: new Date(Date.now() - 20 * 86_400_000).toISOString() };
    getLogs.mockImplementation(async (_t: unknown, p: { limit: number }) => ({ data: p.limit === 1 ? [old] : [] }));
    const { unmount } = renderSky();
    expect(await screen.findByText(/Que bom ter você de volta/)).toBeInTheDocument();
    unmount();
    getLogs.mockReset().mockResolvedValue({ data: [] });
    renderSky();
    await waitFor(() => expect(getLogs).toHaveBeenCalledTimes(2));
    expect(screen.queryByText(/Que bom ter você de volta/)).toBeNull();
  });
});
