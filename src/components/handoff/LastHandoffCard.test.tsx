import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import LastHandoffCard from './LastHandoffCard';
import type { ChildData } from '../../services/api';
import type { CareHandoff } from '../../types/handoff';

const list = vi.fn();
vi.mock('../../context/AuthContext', () => ({
  useAuthContext: () => ({ getToken: async () => 'tok' }),
}));
vi.mock('../../services/api', () => ({
  handoffApi: { list: (...a: unknown[]) => list(...a) },
}));

const child: ChildData = {
  id: 'c1', userId: 'u', name: 'Lucas Mendes', birthDate: '2020-01-01', createdAt: '2024-01-01T00:00:00Z', updatedAt: '2024-01-01T00:00:00Z',
};

const handoff = (over: Partial<CareHandoff> = {}): CareHandoff => ({
  id: 'h1',
  childId: 'c1',
  authorName: 'Vó Lúcia',
  periodStart: new Date(Date.now() - 6 * 3600_000).toISOString(),
  periodEnd: new Date(Date.now() - 2 * 3600_000).toISOString(),
  createdAt: new Date(Date.now() - 2 * 3600_000).toISOString(),
  note: 'Ficou agitado depois do parquinho',
  canDelete: false,
  summary: {
    items: [
      { kind: 'sleep', key: 'handoff.item.sleep.nap', params: {} },
      { kind: 'mood', key: 'handoff.item.mood', params: { level: 2 } },
      { kind: 'meal', key: 'handoff.item.meal', params: { meal: 'almoco', accepted: 'arroz' } },
      { kind: 'behavior', key: 'handoff.item.behavior', params: { behavior: 'Gritou' } },
    ],
  },
  ...over,
});

const renderCard = () =>
  render(
    <MemoryRouter>
      <LastHandoffCard child={child} />
    </MemoryRouter>,
  );

beforeEach(() => {
  list.mockReset();
});

describe('LastHandoffCard', () => {
  it('sem turno passado não aparece nada', async () => {
    list.mockResolvedValue([]);
    const { container } = renderCard();
    await waitFor(() => expect(list).toHaveBeenCalledWith('tok', 'c1', 1, expect.anything()));
    expect(container.querySelector('[data-testid="last-handoff"]')).toBeNull();
  });

  it('um turno de mais de 12 horas não é "o último" e sai da Home', async () => {
    list.mockResolvedValue([handoff({ createdAt: new Date(Date.now() - 13 * 3600_000).toISOString() })]);
    const onAvailability = vi.fn();
    const { container } = render(
      <MemoryRouter>
        <LastHandoffCard child={child} onAvailability={onAvailability} />
      </MemoryRouter>,
    );
    await waitFor(() => expect(onAvailability).toHaveBeenCalledWith(false));
    expect(container.querySelector('[data-testid="last-handoff"]')).toBeNull();
  });

  it('falha ao carregar esconde o card sem quebrar a Home', async () => {
    list.mockRejectedValue(new Error('offline'));
    const { container } = renderCard();
    await waitFor(() => expect(list).toHaveBeenCalled());
    expect(container.querySelector('[data-testid="last-handoff"]')).toBeNull();
  });

  it('mostra o tempo, o nome de quem passou, os três primeiros itens, o recado e "ver tudo"', async () => {
    list.mockResolvedValue([handoff()]);
    renderCard();
    expect(await screen.findByText(/Último turno · há 2 horas/)).toBeInTheDocument();
    expect(screen.getByText('por Vó Lúcia')).toBeInTheDocument();
    expect(screen.getByText('Soneca')).toBeInTheDocument();
    expect(screen.getByText('Humor difícil')).toBeInTheDocument();
    expect(screen.getByText('Almoço: comeu arroz.')).toBeInTheDocument();
    expect(screen.queryByText('Momento difícil: Gritou')).toBeNull();
    expect(screen.getByText('e mais 1')).toBeInTheDocument();
    expect(screen.getByText('Ficou agitado depois do parquinho')).toBeInTheDocument();
    const link = screen.getByRole('link', { name: 'ver tudo' });
    expect(link).toHaveAttribute('href', '/children/c1/turno');
  });

  it('sem nome de autor (família) não mostra linha de autoria', async () => {
    list.mockResolvedValue([handoff({ authorName: null, note: null })]);
    renderCard();
    await screen.findByText(/Último turno/);
    expect(screen.queryByText(/^por /)).toBeNull();
  });
});
