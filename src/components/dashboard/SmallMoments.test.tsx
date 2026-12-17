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
const markSeen = vi.fn();
vi.mock('../../context/AuthContext', () => ({
  useAuthContext: () => ({ getToken: async () => 'tok' }),
}));
vi.mock('../../services/api', () => ({
  momentsApi: {
    get: (...a: unknown[]) => getMoments(...a),
    markSeen: (...a: unknown[]) => markSeen(...a),
  },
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
  markSeen.mockReset().mockResolvedValue(undefined);
});

describe('SmallMoments', () => {
  it('mostra uma vitória; a lembrança de um ano espera outra visita', async () => {
    renderIt();
    expect(await screen.findByText('Uma semana sem crise. Que travessia.')).toBeInTheDocument();
    expect(screen.queryByText('O fone ajudou no mercado.')).toBeNull();
    expect(screen.queryByText(/^Há um ano, em/)).toBeNull();
    expect(getMoments).toHaveBeenCalledWith('tok', 'c1', expect.anything());
  });

  it('sem vitória nova, mostra a lembrança de um ano, com link', async () => {
    getMoments.mockResolvedValue(moments({ wins: [] }));
    renderIt();
    expect(await screen.findByText('O fone ajudou no mercado.')).toBeInTheDocument();
    expect(screen.getByText(/^Há um ano, em/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver registro' })).toHaveAttribute('href', '/evolucao?aba=aprendizados');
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

  it('vitória mostrada vai para o servidor, com o id do visualizador', async () => {
    renderIt();
    await screen.findByTestId('small-win');
    expect(markSeen).toHaveBeenCalledWith('tok', 'c1', ['calm:a1:7']);
  });

  it('lembrança dispensada vai para o servidor', async () => {
    getMoments.mockResolvedValue(moments({ wins: [] }));
    renderIt();
    await screen.findByTestId('memory');
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));
    await waitFor(() => expect(markSeen).toHaveBeenCalledWith('tok', 'c1', ['learning:l1']));
  });

  it('lembrança já vista (no aparelho) não aparece, mesmo sem ter sido dispensada hoje', async () => {
    localStorage.setItem('vela.moments.seen.c1', JSON.stringify(['learning:l1']));
    getMoments.mockResolvedValue(moments({ wins: [] }));
    renderIt();
    await waitFor(() => expect(getMoments).toHaveBeenCalled());
    await waitFor(() => expect(screen.queryByTestId('memory')).toBeNull());
    expect(screen.queryByTestId('small-win')).toBeNull();
  });

  it('o servidor já filtrou: sem vitória nem lembrança, nada aparece', async () => {
    getMoments.mockResolvedValue(moments({ wins: [], memory: null }));
    const { container } = renderIt();
    await waitFor(() => expect(getMoments).toHaveBeenCalled());
    expect(container.textContent).toBe('');
    expect(markSeen).not.toHaveBeenCalled();
  });

  it('falha ao marcar como visto não esconde nem quebra o momento', async () => {
    markSeen.mockRejectedValue(new Error('offline'));
    renderIt();
    expect(await screen.findByTestId('small-win')).toBeInTheDocument();
    await waitFor(() => expect(markSeen).toHaveBeenCalled());
    expect(screen.getByTestId('small-win')).toBeInTheDocument();
  });

  it('permite copiar uma pequena vitória em um toque para compartilhar', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    renderIt();
    await screen.findByTestId('small-win');
    fireEvent.click(screen.getByRole('button', { name: 'Copiar para compartilhar' }));
    expect(await screen.findByText(/Copiado/)).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith('Uma semana sem crise. Que travessia.');
  });
});
