import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '../../i18n';
import SmallMoments from './SmallMoments';
import type { ChildData } from '../../services/api';
import type { ChildMoments } from '../../types/moments';
import ptBR from '../../i18n/locales/extra/moments.pt-BR.json';
import enUS from '../../i18n/locales/extra/moments.en-US.json';

const getMoments = vi.fn();
vi.mock('../../context/AuthContext', () => ({
  useAuthContext: () => ({ getToken: async () => 'tok' }),
}));
vi.mock('../../services/api', () => ({
  momentsApi: { get: (...a: unknown[]) => getMoments(...a) },
}));

const kid: ChildData = {
  id: 'c1', userId: 'u', name: 'Lucas Mendes', birthDate: '2020-01-01', createdAt: '2024-01-01T00:00:00Z', updatedAt: '2024-01-01T00:00:00Z',
};
const moments = (over: Partial<ChildMoments> = {}): ChildMoments => ({
  childId: 'c1',
  wins: [{ id: 'calm:a1:7', kind: 'calm_streak', date: '2026-12-13T10:00:00Z', days: 7 }],
  memory: { id: 'learning:l1', kind: 'learning', refId: 'l1', date: '2025-12-14T10:00:00Z', title: 'Fone', text: 'O fone ajudou no mercado.', monthsAgo: 12 },
  ...over,
});
const renderIt = () =>
  render(
    <MemoryRouter>
      <SmallMoments childrenList={[kid]} />
    </MemoryRouter>,
  );

beforeAll(async () => {
  await i18n.changeLanguage('pt-BR');
});
beforeEach(() => {
  localStorage.clear();
  getMoments.mockReset().mockResolvedValue(moments());
});

describe('SmallMoments', () => {
  it('mostra uma vitória e a lembrança de um ano, com link', async () => {
    renderIt();
    expect(await screen.findByText('Uma semana sem crise. Que travessia.')).toBeInTheDocument();
    expect(screen.getByText('O fone ajudou no mercado.')).toBeInTheDocument();
    expect(screen.getByText(/^Há um ano, em/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver registro' })).toHaveAttribute('href', '/learnings');
    expect(getMoments).toHaveBeenCalledWith('tok', 'c1', expect.anything());
  });

  it('mostra só uma vitória por vez', async () => {
    getMoments.mockResolvedValue(moments({
      memory: null,
      wins: [
        { id: 'milestone:m1', kind: 'milestone', date: '2026-12-13T00:00:00Z', title: 'Subiu escada' },
        { id: 'calm:a1:7', kind: 'calm_streak', date: '2026-12-12T00:00:00Z', days: 7 },
      ],
    }));
    renderIt();
    expect(await screen.findByText(/Lucas alcançou: Subiu escada/)).toBeInTheDocument();
    expect(screen.getAllByTestId('small-win')).toHaveLength(1);
  });

  it('vitória vista nunca se repete', async () => {
    const first = renderIt();
    await screen.findByTestId('small-win');
    fireEvent.click(screen.getAllByRole('button', { name: 'Fechar' })[0]);
    expect(screen.queryByTestId('small-win')).toBeNull();
    first.unmount();
    expect(JSON.parse(localStorage.getItem('vela.moments.seen.c1')!)).toEqual(['calm:a1:7']);
    renderIt();
    await screen.findByTestId('memory');
    expect(screen.queryByTestId('small-win')).toBeNull();
  });

  it('lembrança dispensada fica escondida no mesmo dia', async () => {
    getMoments.mockResolvedValue(moments({ wins: [] }));
    const first = renderIt();
    await screen.findByTestId('memory');
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));
    expect(screen.queryByTestId('memory')).toBeNull();
    first.unmount();
    renderIt();
    await waitFor(() => expect(getMoments).toHaveBeenCalledTimes(2));
    expect(screen.queryByTestId('memory')).toBeNull();
  });

  it('falha ou nada a mostrar: não renderiza nada', async () => {
    getMoments.mockRejectedValue(new Error('x'));
    const { container } = renderIt();
    await waitFor(() => expect(getMoments).toHaveBeenCalled());
    expect(container.textContent).toBe('');
  });

  it('nenhum texto fala de sequência perdida', () => {
    const all = JSON.stringify([ptBR, enUS]).toLowerCase();
    for (const bad of ['quebrou', 'perdeu', 'perdida', 'sequência', 'streak', 'broke', 'lost', 'ponto', 'points']) {
      expect(all).not.toContain(bad);
    }
  });
});
