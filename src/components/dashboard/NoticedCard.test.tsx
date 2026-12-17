import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '../../i18n';
import NoticedCard from './NoticedCard';
import type { ChildData } from '../../services/api';
import type { ChildNoticed } from '../../types/noticed';

const getNoticed = vi.fn();
const createLearning = vi.fn();
vi.mock('../../context/AuthContext', () => ({
  useAuthContext: () => ({ getToken: async () => 'tok' }),
}));
vi.mock('../../services/api', () => ({
  noticedApi: { get: (...a: unknown[]) => getNoticed(...a) },
  learningApi: { create: (...a: unknown[]) => createLearning(...a) },
}));

const kid = (id: string, name = 'Lucas Mendes'): ChildData => ({
  id, userId: 'u', name, birthDate: '2020-01-01', createdAt: '2024-01-01T00:00:00Z', updatedAt: '2024-01-01T00:00:00Z',
});
const notice = (childId: string, over: Partial<ChildNoticed['noticed']> = {}): ChildNoticed => ({
  childId,
  noticed: { key: 'noticed.fewer_crises', params: { thisWeek: 2, lastWeek: 5 }, weekStart: '2026-12-07', ...over },
});

beforeAll(async () => {
  await i18n.changeLanguage('pt-BR');
});
beforeEach(() => {
  localStorage.clear();
  getNoticed.mockReset();
  createLearning.mockReset().mockResolvedValue({ id: 'l1' });
});

describe('NoticedCard', () => {
  it('shows the gentle weekly observation with the question', async () => {
    getNoticed.mockResolvedValue(notice('c1'));
    render(<NoticedCard childrenList={[kid('c1')]} />);
    expect(await screen.findByText('Você reparou?')).toBeTruthy();
    expect(screen.getByText('Essa semana foram 2 crises; na anterior, 5. Algo ajudou?')).toBeTruthy();
  });

  it.each([
    [1, 'Essa semana foi 1 crise; na anterior, 4. Algo ajudou?'],
    [0, 'Essa semana não teve crise; na anterior, foram 4. Algo ajudou?'],
  ])('words %i crises this week naturally', async (thisWeek, text) => {
    getNoticed.mockResolvedValue(notice('c1', { params: { thisWeek, lastWeek: 4 } }));
    render(<NoticedCard childrenList={[kid('c1')]} />);
    expect(await screen.findByText(text)).toBeTruthy();
  });

  it('renders nothing when no child has an observation', async () => {
    getNoticed.mockResolvedValue({ childId: 'c1', noticed: null });
    const { container } = render(<NoticedCard childrenList={[kid('c1')]} />);
    await waitFor(() => expect(getNoticed).toHaveBeenCalled());
    expect(container.querySelector('[data-testid="noticed-card"]')).toBeNull();
  });

  it('renders nothing when the request fails', async () => {
    getNoticed.mockRejectedValue(new Error('boom'));
    const { container } = render(<NoticedCard childrenList={[kid('c1')]} />);
    await waitFor(() => expect(getNoticed).toHaveBeenCalled());
    expect(container.querySelector('[data-testid="noticed-card"]')).toBeNull();
  });

  it('dismisses with the x and remembers the week per child', async () => {
    getNoticed.mockResolvedValue(notice('c1'));
    render(<NoticedCard childrenList={[kid('c1')]} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Fechar' }));
    expect(screen.queryByTestId('noticed-card')).toBeNull();
    expect(localStorage.getItem('vela.noticed.dismissed.c1')).toBe('2026-12-07');
  });

  it('stays hidden for the same week after dismissal, and returns for a new week', async () => {
    localStorage.setItem('vela.noticed.dismissed.c1', '2026-12-07');
    getNoticed.mockResolvedValue(notice('c1'));
    const { container } = render(<NoticedCard childrenList={[kid('c1')]} />);
    await waitFor(() => expect(getNoticed).toHaveBeenCalled());
    expect(container.querySelector('[data-testid="noticed-card"]')).toBeNull();
  });

  it('shows a new week even if an older week was dismissed', async () => {
    localStorage.setItem('vela.noticed.dismissed.c1', '2026-11-30');
    getNoticed.mockResolvedValue(notice('c1'));
    render(<NoticedCard childrenList={[kid('c1')]} />);
    expect(await screen.findByTestId('noticed-card')).toBeTruthy();
  });

  it('uses the child name in copy that needs it', async () => {
    getNoticed.mockResolvedValue(notice('c1', { key: 'noticed.longer_sleep', params: { gainMinutes: 30, thisWeek: 540, lastWeek: 510 } }));
    render(<NoticedCard childrenList={[kid('c1', 'Lucas Mendes')]} />);
    expect(await screen.findByText('Em média, Lucas dormiu 30 minutos a mais por noite essa semana. Algo ajudou?')).toBeTruthy();
  });

  it('shows a pattern observation with kind framing', async () => {
    getNoticed.mockResolvedValue(notice('c1', { key: 'noticed.pattern.sleep_short', params: {} }));
    render(<NoticedCard childrenList={[kid('c1')]} />);
    expect(await screen.findByText('Noites mais curtas e crises costumam aparecer juntas. Vale olhar com calma.')).toBeTruthy();
  });

  it('lets the parent save the observation as a learning in 1 tap and jump to patterns', async () => {
    getNoticed.mockResolvedValue(notice('c1', { key: 'noticed.longer_sleep', params: { gainMinutes: 30, thisWeek: 540, lastWeek: 510 } }));
    render(
      <MemoryRouter>
        <NoticedCard childrenList={[kid('c1', 'Lucas Mendes')]} />
      </MemoryRouter>,
    );
    expect(await screen.findByRole('link', { name: 'Ver padrões' })).toHaveAttribute('href', '/children/c1');
    fireEvent.click(screen.getByRole('button', { name: 'Guardar como aprendizado' }));
    expect(await screen.findByText(/Guardado nos aprendizados/)).toBeTruthy();
    expect(createLearning).toHaveBeenCalledWith('tok', expect.objectContaining({
      childId: 'c1',
      category: 'routine',
      outcome: 'effective',
      sourceType: 'system',
    }));
    expect(screen.getByRole('link', { name: 'Ver aprendizados' })).toHaveAttribute('href', '/evolucao?aba=aprendizados');
  });
});
