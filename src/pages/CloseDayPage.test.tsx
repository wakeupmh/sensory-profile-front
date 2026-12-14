import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Theme } from '@radix-ui/themes';
import CloseDayPage from './CloseDayPage';
import { closingDayKey } from '../services/closeDay';

const getChild = vi.fn();
const createLog = vi.fn();
const submitMock = vi.fn();

vi.mock('../context/AuthContext', () => ({
  useAuthContext: () => ({ getToken: async () => 'tok' }),
}));
vi.mock('../services/api', () => ({
  childApi: { get: (...a: unknown[]) => getChild(...a) },
  logApi: { createLog: (...a: unknown[]) => createLog(...a) },
}));
vi.mock('../hooks/useOfflineLogQueue', () => ({
  useOutbox: () => ({
    submit: (kind: string, payload: unknown, send: (token: string | null) => Promise<unknown>) => submitMock(kind, payload, send),
  }),
}));

/** Por padrão: envia de verdade pelo createLog mockado. */
const sendThrough = (_kind: string, _payload: unknown, send: (token: string | null) => Promise<unknown>) =>
  send('tok').then((result) => ({ queued: null, result }));

const renderPage = (path = '/children/c1/fechar-o-dia') =>
  render(
    <Theme>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/children/:childId/fechar-o-dia" element={<CloseDayPage />} />
          <Route path="/dashboard" element={<p>HOME</p>} />
          <Route path="/children/:childId" element={<p>PERFIL</p>} />
        </Routes>
      </MemoryRouter>
    </Theme>,
  );

const goToMood = async (user: ReturnType<typeof userEvent.setup>, time = '20:30') => {
  await user.click(await screen.findByRole('button', { name: time }));
  expect(await screen.findByRole('heading', { name: 'Como foi o dia?' })).toBeInTheDocument();
};

const pickMood = async (index: number) => {
  // TideScale: cada parada é um radio, do menos frequente ao mais frequente.
  const radios = screen.getAllByRole('radio');
  fireEvent.click(radios[index]);
  await screen.findByRole('heading', { name: 'Uma coisa boa de hoje?' }, { timeout: 2000 });
};

describe('CloseDayPage', () => {
  beforeEach(() => {
    localStorage.clear();
    getChild.mockReset().mockResolvedValue({ id: 'c1', name: 'Ana Clara Souza' });
    createLog.mockReset().mockImplementation(async (_token: string | null, payload: unknown) => ({ id: 'log', ...(payload as object) }));
    submitMock.mockReset().mockImplementation(sendThrough);
  });

  it('runs the three steps and creates a sleep log and a mood log with the good thing as notes', async () => {
    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByRole('heading', { name: 'Que horas Ana dormiu?' })).toBeInTheDocument();
    await goToMood(user);
    await pickMood(3);

    await user.type(screen.getByRole('textbox'), 'riu muito no parquinho');
    await user.click(screen.getByRole('button', { name: 'Fechar o dia' }));

    expect(await screen.findByRole('heading', { name: 'Dia fechado. Boa noite para vocês dois.' })).toBeInTheDocument();
    expect(submitMock).toHaveBeenCalledTimes(2);
    const [sleepCall, moodCall] = submitMock.mock.calls.map((c) => c[1] as Record<string, unknown>);
    expect(sleepCall).toMatchObject({ childId: 'c1', logType: 'sleep', data: { bedtime: '20:30' }, notes: null });
    expect(new Date(sleepCall.occurredAt as string).getHours()).toBe(20);
    expect(new Date(sleepCall.occurredAt as string).getMinutes()).toBe(30);
    expect(moodCall).toMatchObject({ childId: 'c1', logType: 'mood', data: { level: 4 }, notes: 'riu muito no parquinho' });
    expect(localStorage.getItem('vela.closeday.c1')).toBe(closingDayKey(new Date()));
  });

  it('"Ainda acordada(o)" skips the sleep log and only creates the mood log', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Ainda acordada(o)' }));
    await pickMood(2);
    await user.click(screen.getByRole('button', { name: 'Pular' }));

    expect(await screen.findByRole('heading', { name: 'Dia fechado. Boa noite para vocês dois.' })).toBeInTheDocument();
    expect(submitMock).toHaveBeenCalledTimes(1);
    expect(submitMock.mock.calls[0][1]).toMatchObject({ logType: 'mood', data: { level: 3 }, notes: null });
  });

  it('"Outro" opens a time input and uses the chosen bedtime', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Outro' }));
    const input = screen.getByLabelText('Horário de dormir');
    fireEvent.change(input, { target: { value: '21:45' } });
    await user.click(screen.getByRole('button', { name: 'Usar este horário' }));
    await pickMood(0);
    await user.click(screen.getByRole('button', { name: 'Pular' }));

    await screen.findByRole('heading', { name: 'Dia fechado. Boa noite para vocês dois.' });
    expect(submitMock.mock.calls[0][1]).toMatchObject({ logType: 'sleep', data: { bedtime: '21:45' } });
  });

  it('back returns to the previous step and keeps the answers', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: '21:00' }));
    await screen.findByRole('heading', { name: 'Como foi o dia?' });
    await user.click(screen.getByRole('button', { name: 'Voltar' }));
    expect(await screen.findByRole('heading', { name: 'Que horas Ana dormiu?' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '21:00' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('on a save error keeps what was entered, shows a calm retry, and does not mark the day until it works', async () => {
    const user = userEvent.setup();
    renderPage();
    await goToMood(user, '20:00');
    await pickMood(4);
    await user.type(screen.getByRole('textbox'), 'abraçou o irmão');

    submitMock.mockRejectedValueOnce(new Error('boom'));
    await user.click(screen.getByRole('button', { name: 'Fechar o dia' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Não consegui guardar agora. O que você escolheu continua aqui.');
    expect(screen.getByRole('textbox')).toHaveValue('abraçou o irmão');
    expect(localStorage.getItem('vela.closeday.c1')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(await screen.findByRole('heading', { name: 'Dia fechado. Boa noite para vocês dois.' })).toBeInTheDocument();
    expect(localStorage.getItem('vela.closeday.c1')).toBe(closingDayKey(new Date()));
  });

  it('retry does not duplicate a sleep log that was already saved', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: '20:00' }));
    await pickMood(2);

    // O sono passa; o humor falha na primeira vez.
    submitMock
      .mockImplementationOnce(sendThrough)
      .mockRejectedValueOnce(new Error('boom'));
    await user.click(screen.getByRole('button', { name: 'Pular' }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();

    submitMock.mockImplementation(sendThrough);
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    await screen.findByRole('heading', { name: 'Dia fechado. Boa noite para vocês dois.' });

    const logTypes = submitMock.mock.calls.map((c) => (c[1] as { logType: string }).logType);
    expect(logTypes).toEqual(['sleep', 'mood', 'mood']);
  });

  it('offline: the outbox takes the logs and the closing screen says it will send later', async () => {
    const user = userEvent.setup();
    submitMock.mockResolvedValue({ queued: { id: 'q1' }, result: null });
    renderPage();
    await user.click(await screen.findByRole('button', { name: '20:00' }));
    await pickMood(1);
    await user.click(screen.getByRole('button', { name: 'Pular' }));

    expect(await screen.findByRole('heading', { name: 'Dia fechado. Boa noite para vocês dois.' })).toBeInTheDocument();
    expect(screen.getByText('Guardado; envia quando a internet voltar.')).toBeInTheDocument();
    expect(createLog).not.toHaveBeenCalled();
  });

  it('the closing button goes back to Home', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Ainda acordada(o)' }));
    await pickMood(0);
    await user.click(screen.getByRole('button', { name: 'Pular' }));
    await user.click(await screen.findByRole('button', { name: 'Voltar para o início' }));
    expect(await screen.findByText('HOME')).toBeInTheDocument();
  });

  it('shows a calm error with retry when the child cannot be loaded', async () => {
    getChild.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ id: 'c1', name: 'Ana' });
    const user = userEvent.setup();
    renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent('Não consegui abrir esta página agora.');
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(await screen.findByRole('heading', { name: 'Que horas Ana dormiu?' })).toBeInTheDocument();
  });

  it('a bedtime without a mood is not a finished day: the mood step is required to finish', async () => {
    renderPage();
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Que horas Ana dormiu?' })).toBeInTheDocument());
    expect(screen.queryByRole('button', { name: 'Fechar o dia' })).toBeNull();
  });
});
