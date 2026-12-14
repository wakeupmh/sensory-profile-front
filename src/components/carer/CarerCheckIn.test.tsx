import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import CarerCheckIn from './CarerCheckIn';
import { ASKED_ON_KEY, localDay } from '../../utils/carerCheckIn';

const list = vi.fn();
const create = vi.fn();
vi.mock('../../services/api/carer', () => ({
  carerApi: { list: (...a: unknown[]) => list(...a), create: (...a: unknown[]) => create(...a), remove: vi.fn() },
}));
vi.mock('../../context/AuthContext', () => ({ useAuthContext: () => ({ getToken: async () => 'tok' }) }));
vi.mock('../../context/ToastContext', () => ({ useToast: () => ({ success: vi.fn(), info: vi.fn(), error: vi.fn() }) }));

const renderIt = () => render(<MemoryRouter><CarerCheckIn /></MemoryRouter>);

describe('CarerCheckIn on Home', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('asks "E você, como está hoje?" when not yet checked in', async () => {
    list.mockResolvedValue({ entries: [], checkedInToday: false, nudge: false });
    renderIt();
    expect(await screen.findByText('E você, como está hoje?')).toBeInTheDocument();
  });

  it('stays quiet when already checked in today, or already asked today', async () => {
    list.mockResolvedValue({ entries: [], checkedInToday: true, nudge: false });
    const { unmount } = renderIt();
    await waitFor(() => expect(list).toHaveBeenCalled());
    expect(screen.queryByTestId('carer-checkin')).not.toBeInTheDocument();
    unmount();

    list.mockResolvedValue({ entries: [], checkedInToday: false, nudge: false });
    localStorage.setItem(ASKED_ON_KEY, localDay(new Date()));
    renderIt();
    await waitFor(() => expect(list).toHaveBeenCalledTimes(2));
    expect(screen.queryByTestId('carer-checkin')).not.toBeInTheDocument();
  });

  it('um cartão que espera a próxima visita não gasta a pergunta de hoje', async () => {
    list.mockResolvedValue({ entries: [], checkedInToday: false, nudge: false });
    const onAvailability = vi.fn();
    render(<MemoryRouter><CarerCheckIn active={false} onAvailability={onAvailability} /></MemoryRouter>);
    await waitFor(() => expect(onAvailability).toHaveBeenCalledWith(true));
    expect(screen.queryByTestId('carer-checkin')).not.toBeInTheDocument();
    expect(localStorage.getItem(ASKED_ON_KEY)).toBeNull();
  });

  it('"Agora não" hides it', async () => {
    list.mockResolvedValue({ entries: [], checkedInToday: false, nudge: false });
    renderIt();
    fireEvent.click(await screen.findByRole('button', { name: 'Agora não' }));
    expect(screen.queryByTestId('carer-checkin')).not.toBeInTheDocument();
  });

  it('saves a level, then meets a rough stretch with the kind nudge once', async () => {
    list.mockResolvedValueOnce({ entries: [], checkedInToday: false, nudge: false });
    list.mockResolvedValueOnce({ entries: [], checkedInToday: true, nudge: true });
    create.mockResolvedValue({ id: 'x', level: 1, note: null, createdAt: '' });
    renderIt();
    const radio = await screen.findByRole('radio', { name: /Mar bravo/ });
    fireEvent.click(radio, { detail: 0 });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Guardar' })).not.toBeDisabled());
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(create).toHaveBeenCalledWith('tok', { level: 1, note: null }));
    expect(await screen.findByTestId('carer-nudge')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ideias para se cuidar' })).toHaveAttribute('href', '/cuidar-de-voce');
  });
});
