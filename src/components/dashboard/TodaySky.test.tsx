import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '../../i18n';
import TodaySky from './TodaySky';
import type { ChildData } from '../../services/api';

const createLog = vi.fn();
const deleteLog = vi.fn();
const getLogs = vi.fn();

vi.mock('../../context/AuthContext', () => ({
  useAuthContext: () => ({ getToken: async () => 'tok' }),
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
    fireEvent.click(screen.getByRole('radio', { name: /Muito Calmo/ }));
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
    fireEvent.click(screen.getByRole('radio', { name: /Muito Calmo/ }));
    await screen.findByText(/Anotado às/);
    expect(vibrate).toHaveBeenCalledWith(12);
    Object.defineProperty(navigator, 'vibrate', { configurable: true, writable: true, value: undefined });
  });

  it('se falhar, diz e tenta de novo com a mesma chave', async () => {
    createLog.mockRejectedValueOnce(new Error('offline')).mockResolvedValue({ id: 'log-2', occurredAt: new Date().toISOString() });
    renderSky();
    fireEvent.click(screen.getByRole('radio', { name: '😟 Agitado' }));
    await settle();
    expect(await screen.findByRole('alert')).toHaveTextContent('Não consegui guardar agora.');
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    await screen.findByText(/Anotado às/);
    expect(createLog.mock.calls[1][2].idempotencyKey).toBe(createLog.mock.calls[0][2].idempotencyKey);
  });

  it('lembra o que já foi anotado hoje', async () => {
    getLogs.mockResolvedValue({ data: [{ id: 'old', occurredAt: '2026-12-13T09:05:00Z', data: { level: 4 } }] });
    renderSky();
    expect(await screen.findByText(/Hoje às .*Calmo/)).toBeInTheDocument();
    expect(getLogs.mock.calls[0][1]).toMatchObject({ childId: 'c1', logType: 'mood', limit: 1 });
  });

  it('com várias crianças, deixa escolher e lembra a escolha', () => {
    renderSky([kid('c1', 'Lucas Mendes'), kid('c2', 'Bia Souza')]);
    fireEvent.click(screen.getByRole('button', { name: 'Bia' }));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Como está Bia agora?');
    expect(localStorage.getItem('vela.sky.child')).toBe('c2');
  });
});
