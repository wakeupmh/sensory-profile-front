import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import HardDayMoment from './HardDayMoment';
import { announceHardDay } from '../../utils/hardDay';
import type { Learning } from '../../types/learnings';

const list = vi.fn();
const apply = vi.fn();
const error = vi.fn();
vi.mock('../../services/api', () => ({
  learningApi: {
    list: (...a: unknown[]) => list(...a),
    apply: (...a: unknown[]) => apply(...a),
  },
}));
// One stable getToken: the component's load effect depends on its identity.
const getToken = vi.hoisted(() => async () => 'tok');
vi.mock('../../context/AuthContext', () => ({
  useAuthContext: () => ({ getToken, session: { user: { id: 'u1' } } }),
}));
vi.mock('../../context/ToastContext', () => ({
  useToast: () => ({ success: vi.fn(), info: vi.fn(), error }),
}));

function learning(id: string, title: string, appliedCount: number): Learning {
  return {
    id,
    childId: 'c1',
    category: 'sensory',
    outcome: 'effective',
    status: 'active',
    sourceType: 'manual',
    sourceId: null,
    title,
    summary: `Resumo de ${title}`,
    context: null,
    actionTaken: null,
    tags: [],
    confidence: null,
    appliedCount,
    lastAppliedAt: null,
    learnedAt: '2026-01-01T00:00:00.000Z',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  } as unknown as Learning;
}

describe('HardDayMoment: o que já funcionou antes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    list.mockResolvedValue({ data: [] });
    apply.mockResolvedValue({});
  });

  it('lists up to two effective learnings, most applied first', async () => {
    list.mockResolvedValue({
      data: [
        learning('l1', 'Fone abafador', 2),
        learning('l2', 'Sala silenciosa', 7),
        learning('l3', 'Balanço', 5),
      ],
    });
    render(<MemoryRouter><HardDayMoment /></MemoryRouter>);
    act(() => announceHardDay({ childId: 'c1' }));

    expect(await screen.findByText('O que já funcionou antes')).toBeInTheDocument();
    expect(list).toHaveBeenCalledWith(
      'tok',
      expect.objectContaining({ childId: 'c1', outcome: 'effective', status: 'active' }),
      expect.anything(),
    );
    const titles = screen.getAllByRole('listitem').map((li) => li.querySelector('strong')?.textContent);
    expect(titles).toEqual(['Sala silenciosa', 'Balanço']);
    expect(screen.queryByText('Fone abafador')).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Usei agora' })).toHaveLength(2);
  });

  it('hides the section when nothing worked before', async () => {
    render(<MemoryRouter><HardDayMoment /></MemoryRouter>);
    act(() => announceHardDay({ childId: 'c1' }));
    await screen.findByTestId('hard-day-moment');
    await waitFor(() => expect(list).toHaveBeenCalled());
    expect(screen.queryByText('O que já funcionou antes')).not.toBeInTheDocument();
  });

  it('"Usei agora" calls learningApi.apply and shows "Anotado"', async () => {
    list.mockResolvedValue({ data: [learning('l2', 'Sala silenciosa', 7)] });
    render(<MemoryRouter><HardDayMoment /></MemoryRouter>);
    act(() => announceHardDay({ childId: 'c1' }));

    fireEvent.click(await screen.findByRole('button', { name: 'Usei agora' }));
    await waitFor(() => expect(apply).toHaveBeenCalledWith('tok', 'l2'));
    expect(await screen.findByRole('button', { name: 'Anotado' })).toBeDisabled();
    expect(error).not.toHaveBeenCalled();
  });
});
