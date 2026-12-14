import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import HardDayMoment from './HardDayMoment';
import OneTapLogSheet from '../logs/OneTapLogSheet';
import { announceHardDay, readHardDayReminders } from '../../utils/hardDay';

const createLog = vi.fn();
const info = vi.fn();
// Stable like the real context: effects depend on getToken's identity.
const stableAuth = vi.hoisted(() => ({ getToken: async () => 'tok', session: { user: { id: 'u1' } } }));

vi.mock('../../services/api', () => ({
  logApi: { createLog: (...a: unknown[]) => createLog(...a), deleteLog: vi.fn() },
}));
vi.mock('../../context/AuthContext', () => ({
  useAuthContext: () => stableAuth,
}));
vi.mock('../../context/ToastContext', () => ({
  useToast: () => ({ success: vi.fn(), info, error: vi.fn() }),
}));

describe('Modo dia difícil', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    createLog.mockResolvedValue({ id: 'log-9' });
  });

  it('opens after a crisis is saved from the one-tap sheet, and only after the save', async () => {
    let resolve!: (v: { id: string }) => void;
    createLog.mockReturnValue(new Promise((r) => (resolve = r)));
    render(
      <MemoryRouter>
        <HardDayMoment />
        <OneTapLogSheet open onClose={vi.fn()} childrenList={[{ id: 'c1', name: 'Ana' }]} onMore={vi.fn()} />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: /Crise/ }));
    await waitFor(() => expect(createLog).toHaveBeenCalledTimes(1));
    expect(screen.queryByText('Você fez o que dava. Respire.')).not.toBeInTheDocument();
    await act(async () => resolve({ id: 'log-9' }));
    expect(await screen.findByText('Você fez o que dava. Respire.')).toBeInTheDocument();
  });

  it('does not open for a non-crisis tap', async () => {
    render(
      <MemoryRouter>
        <HardDayMoment />
        <OneTapLogSheet open onClose={vi.fn()} childrenList={[{ id: 'c1', name: 'Ana' }]} onMore={vi.fn()} />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: /Sono/ }));
    await waitFor(() => expect(createLog).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 10));
    expect(screen.queryByText('Você fez o que dava. Respire.')).not.toBeInTheDocument();
  });

  it('"Anotar detalhes depois" keeps a local reminder for that entry', async () => {
    render(<MemoryRouter><HardDayMoment /></MemoryRouter>);
    act(() => announceHardDay({ logId: 'log-9' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Anotar detalhes depois' }));
    expect(readHardDayReminders()).toEqual([expect.objectContaining({ logId: 'log-9' })]);
    await waitFor(() => expect(screen.queryByText('Você fez o que dava. Respire.')).not.toBeInTheDocument());
  });

  it('offers breathing on request, and "Voltar" just closes', async () => {
    render(<MemoryRouter><HardDayMoment /></MemoryRouter>);
    act(() => announceHardDay());
    fireEvent.click(await screen.findByRole('button', { name: 'Respirar junto' }));
    expect(screen.getByRole('img', { name: /círculo/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Voltar' }));
    await waitFor(() => expect(screen.queryByText('Você fez o que dava. Respire.')).not.toBeInTheDocument());
    expect(readHardDayReminders()).toEqual([]);
  });
});
