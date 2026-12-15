import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Theme } from '@radix-ui/themes';
import i18n from '../../i18n';
import SleepSummaryCard from './SleepSummaryCard';

const getLogs = vi.fn();

vi.mock('../../context/AuthContext', () => ({
  useAuthContext: () => ({ getToken: async () => 'tok', isLoaded: true, session: { user: { id: 'u1' } } }),
}));
vi.mock('../../services/api', () => ({
  logApi: { getLogs: (...a: unknown[]) => getLogs(...a) },
}));

const daysAgo = (days: number, hour: number, minute: number) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
};

const sleepLog = (id: string, occurredAt: string, data: Record<string, unknown>) => ({
  id,
  childId: 'c1',
  logType: 'sleep',
  occurredAt,
  data,
  createdAt: occurredAt,
  updatedAt: occurredAt,
});

const renderCard = () =>
  render(
    <Theme>
      <MemoryRouter>
        <SleepSummaryCard childId="c1" childName="Ana" />
      </MemoryRouter>
    </Theme>,
  );

describe('SleepSummaryCard', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('pt-BR');
    getLogs.mockReset();
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
  });

  it('sem noites: mostra o convite e o link para registrar', async () => {
    getLogs.mockResolvedValue({ data: [], total: 0, page: 1, limit: 100 });
    renderCard();

    expect(await screen.findByRole('heading', { name: 'Sono das últimas 2 semanas' })).toBeInTheDocument();
    expect(screen.getByText(/Ainda não há noites anotadas/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Registrar a noite' })).toHaveAttribute('href', '/logs?new=c1');
    expect(screen.queryByRole('button', { name: 'Copiar resumo para a consulta' })).not.toBeInTheDocument();

    // Busca só o sono da criança, nas últimas 2 semanas, com limite de 100.
    const [, query] = getLogs.mock.calls[0];
    expect(query).toMatchObject({ childId: 'c1', logType: 'sleep', limit: 100 });
    expect(typeof query.from).toBe('string');
  });

  it('com noites: mostra a contagem, os horários medianos, os acordares e a qualidade', async () => {
    getLogs.mockResolvedValue({
      data: [
        sleepLog('a', daysAgo(1, 21, 30), { bedtime: '21:30', waketime: '06:30', wakings: 1, quality: 3 }),
        sleepLog('b', daysAgo(2, 22, 30), { bedtime: '22:30', waketime: '07:30', wakings: 2, quality: 1 }),
      ],
      total: 2,
      page: 1,
      limit: 100,
    });
    renderCard();

    expect(await screen.findByText('2 noites anotadas')).toBeInTheDocument();
    expect(screen.getByText(/Costuma deitar por volta das 22:00/)).toBeInTheDocument();
    expect(screen.getByText(/Costuma acordar por volta das 07:00/)).toBeInTheDocument();
    expect(screen.getByText(/Acordou à noite, em média: 1,5 vezes por noite/)).toBeInTheDocument();
    expect(screen.getByText(/Boa 1 · Mais ou menos 0 · Difícil 1/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copiar resumo para a consulta' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Registrar a noite' })).toHaveAttribute('href', '/logs?new=c1');
  });

  it('copia pelo clipboard quando navigator.share não existe, e mostra "Resumo copiado"', async () => {
    getLogs.mockResolvedValue({
      data: [sleepLog('a', daysAgo(1, 21, 30), { bedtime: '21:30', wakings: 0, quality: 2 })],
      total: 1,
      page: 1,
      limit: 100,
    });
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });

    renderCard();
    fireEvent.click(await screen.findByRole('button', { name: 'Copiar resumo para a consulta' }));

    expect(await screen.findByText('Resumo copiado')).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText.mock.calls[0][0]).toContain('1 noite anotada');
  });

  it('usa navigator.share quando disponível', async () => {
    getLogs.mockResolvedValue({
      data: [sleepLog('a', daysAgo(1, 21, 30), { bedtime: '21:30' })],
      total: 1,
      page: 1,
      limit: 100,
    });
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });

    renderCard();
    fireEvent.click(await screen.findByRole('button', { name: 'Copiar resumo para a consulta' }));

    await waitFor(() => expect(share).toHaveBeenCalledWith({ text: expect.stringContaining('Ana') }));
  });

  it('erro ao buscar: mostra uma linha discreta', async () => {
    getLogs.mockRejectedValue(new Error('offline'));
    renderCard();

    expect(await screen.findByText('Não foi possível carregar o sono agora.')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Registrar a noite' })).not.toBeInTheDocument();
  });
});
