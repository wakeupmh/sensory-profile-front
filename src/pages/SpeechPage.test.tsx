import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { todayLocal } from '../utils/date';
import SpeechPage from './SpeechPage';

const mocks = vi.hoisted(() => ({ sort: vi.fn(), createLog: vi.fn(), getLogs: vi.fn(), createReminder: vi.fn(), createBottle: vi.fn(), deleteLog: vi.fn(), meds: vi.fn(), doses: vi.fn(), give: vi.fn(), toast: { info: vi.fn(), error: vi.fn(), success: vi.fn() } }));
vi.mock('../services/api', async (original) => ({
  ...(await original<typeof import('../services/api')>()),
  voiceNoteApi: { sort: mocks.sort },
  logApi: { createLog: mocks.createLog, getLogs: mocks.getLogs, deleteLog: mocks.deleteLog },
  reminderApi: { create: mocks.createReminder },
  bottleApi: { create: mocks.createBottle },
  medicationApi: { list: mocks.meds },
  medicationDoseApi: { list: mocks.doses, give: mocks.give },
}));
vi.mock('../hooks/useDomainPage', () => ({
  useDomainPage: () => ({
    children: [{ id: 'c1', name: 'Lia' }], childrenLoaded: true, childrenError: null, reloadChildren: vi.fn(),
    selectedChildId: 'c1', setSelectedChildId: vi.fn(), effectiveChildId: 'c1', getTokenRef: { current: async () => 'tok' },
  }),
}));
vi.mock('../hooks/useOfflineLogQueue', () => ({
  useOutbox: () => ({ submit: async (_k: string, _p: unknown, send: (t: string) => Promise<unknown>) => ({ queued: null, result: await send('tok') }) }),
}));
vi.mock('../context/ToastContext', () => ({ useToast: () => mocks.toast }));
const mic = vi.hoisted(() => ({ isSupported: false }));
vi.mock('../hooks/useVoiceDictation', () => ({ useVoiceDictation: () => ({ isSupported: mic.isSupported, state: 'idle', liveText: '', audioLevel: 0 }) }));

const SPEECH = 'Dormiu mal, dei dipirona, a escola pediu o laudo';
const sleep = { kind: 'log', logType: 'sleep', quote: 'Dormiu mal', date: '2026-01-01', time: null, data: { quality: 1 } };
const reminder = { kind: 'reminder', quote: 'a escola pediu o laudo', title: 'Entregar o laudo', date: '2030-01-04', time: null };
const moment = { kind: 'moment', quote: 'riu' };

async function tell(sorted: unknown) {
  mocks.sort.mockResolvedValueOnce(sorted);
  const user = userEvent.setup();
  render(<MemoryRouter><SpeechPage /></MemoryRouter>);
  await user.type(screen.getByRole('textbox'), SPEECH);
  await user.click(screen.getByRole('button', { name: 'Separar' }));
  return user;
}

beforeEach(() => {
  vi.clearAllMocks();
  mic.isSupported = false;
  mocks.getLogs.mockResolvedValue({ data: [] });
  mocks.meds.mockResolvedValue([{ id: 'm1', childId: 'c1', name: 'Dipirona gotas', dosage: '10 gotas' }]);
  mocks.doses.mockResolvedValue([]);
  mocks.give.mockResolvedValue({});
  window.scrollTo = vi.fn() as never;
  for (const m of [mocks.createLog, mocks.createReminder, mocks.createBottle]) m.mockResolvedValue({});
});

describe('SpeechPage', () => {
  it('saves nothing before the yes, then sends each item to its place', async () => {
    const user = await tell({ items: [sleep, reminder, moment], rest: ['dei dipirona'] });
    const save = await screen.findByRole('button', { name: 'Guardar 3 itens' });
    expect(mocks.createLog).not.toHaveBeenCalled();
    expect(mocks.createReminder).not.toHaveBeenCalled();
    await user.click(save);
    expect(await screen.findByRole('heading', { name: 'Guardado' })).toBeInTheDocument();
    expect(mocks.createLog.mock.calls[0][1]).toMatchObject({ childId: 'c1', logType: 'sleep', notes: 'Dormiu mal\ndei dipirona' });
    expect(mocks.createReminder.mock.calls[0][1]).toMatchObject({ childId: 'c1', title: 'Entregar o laudo' });
    expect(mocks.createBottle).toHaveBeenCalledWith('tok', 'riu');
  });

  it('an unticked item is not saved', async () => {
    const user = await tell({ items: [sleep, reminder], rest: [] });
    await user.click(await screen.findByRole('checkbox', { name: /Lembrete/ }));
    await user.click(screen.getByRole('button', { name: 'Guardar 1 item' }));
    await screen.findByRole('heading', { name: 'Guardado' });
    expect(mocks.createReminder).not.toHaveBeenCalled();
  });

  it('a reminder with no day asks for it before saving anything', async () => {
    const user = await tell({ items: [sleep, { ...reminder, date: null }], rest: [] });
    await user.click(await screen.findByRole('button', { name: 'Guardar 2 itens' }));
    expect(screen.getByRole('alert')).toHaveTextContent('escolha o dia');
    expect(mocks.createLog).not.toHaveBeenCalled();
  });

  it('retries only what failed, with the same key', async () => {
    mocks.createLog.mockRejectedValueOnce(new Error('500'));
    const user = await tell({ items: [sleep, reminder], rest: [] });
    await user.click(await screen.findByRole('button', { name: 'Guardar 2 itens' }));
    await user.click(await screen.findByRole('button', { name: 'Guardar 1 item' }));
    await screen.findByRole('heading', { name: 'Guardado' });
    expect(mocks.createReminder).toHaveBeenCalledTimes(1);
    expect(mocks.createLog.mock.calls[1][2]).toEqual(mocks.createLog.mock.calls[0][2]);
  });

  it('warns when the day already has sleep, and still lets it be saved', async () => {
    mocks.getLogs.mockResolvedValue({ data: [{ id: 'old', logType: 'sleep', data: { quality: 3 }, occurredAt: '2026-01-01T10:00:00Z' }] });
    const user = await tell({ items: [sleep, reminder], rest: [] });
    expect(await screen.findByText(/Este dia já tem: Boa/)).toBeInTheDocument();
    expect(mocks.getLogs).toHaveBeenCalledTimes(1);
    expect(mocks.getLogs.mock.calls[0][1]).toMatchObject({ childId: 'c1', logType: 'sleep' });
    await user.click(screen.getByRole('button', { name: 'Guardar 2 itens' }));
    await screen.findByRole('heading', { name: 'Guardado' });
    expect(mocks.createLog).toHaveBeenCalledTimes(1);
  });

  it('looks again when the day changes', async () => {
    mocks.getLogs.mockResolvedValueOnce({ data: [{ id: 'old', logType: 'sleep', data: { quality: 3 }, occurredAt: '2026-01-01T10:00:00Z' }] });
    const user = await tell({ items: [sleep], rest: [] });
    await screen.findByText(/Este dia já tem/);
    await user.click(screen.getByRole('button', { name: 'Ajustar Sono' }));
    fireEvent.change(screen.getByLabelText('Dia'), { target: { value: '2025-12-31' } });
    await waitFor(() => expect(mocks.getLogs).toHaveBeenCalledTimes(2));
    expect(screen.queryByText(/Este dia já tem/)).not.toBeInTheDocument();
  });

  it('a failed look-up gives no warning and does not block saving', async () => {
    mocks.getLogs.mockRejectedValue(new Error('503'));
    const user = await tell({ items: [sleep], rest: [] });
    await user.click(await screen.findByRole('button', { name: 'Guardar 1 item' }));
    expect(await screen.findByRole('heading', { name: 'Guardado' })).toBeInTheDocument();
  });

  it('keeps the words when sorting fails', async () => {
    mocks.sort.mockRejectedValueOnce(new Error('503'));
    const user = userEvent.setup();
    render(<MemoryRouter><SpeechPage /></MemoryRouter>);
    await user.type(screen.getByRole('textbox'), SPEECH);
    await user.click(screen.getByRole('button', { name: 'Separar' }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Sua fala continua aqui'));
    expect(screen.getByRole('textbox')).toHaveValue(SPEECH);
  });

  it('one tap says how the night was, and Vela answers with a fact from the diary', async () => {
    const day = (ago: number) => new Date(Date.now() - ago * 86_400_000).toISOString();
    mocks.createLog.mockResolvedValue({ id: 'new' });
    mocks.getLogs.mockResolvedValue({ data: [1, 2].map((ago) => ({ id: `n${ago}`, logType: 'sleep', data: { quality: 3 }, occurredAt: day(ago) })) });
    const user = userEvent.setup();
    render(<MemoryRouter><SpeechPage /></MemoryRouter>);
    await user.click(screen.getByRole('button', { name: 'Sono' }));
    expect(mocks.createLog).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Boa' }));
    expect(await screen.findByText('3 noites boas seguidas.')).toBeInTheDocument();
    expect(mocks.createLog.mock.calls[0][1]).toMatchObject({ childId: 'c1', logType: 'sleep', data: { quality: 3 } });
    expect(screen.getByRole('link', { name: 'Adicionar detalhes' })).toHaveAttribute('href', '/logs?edit=new');
    await user.click(screen.getByRole('button', { name: 'Desfazer' }));
    expect(mocks.deleteLog).toHaveBeenCalledWith('tok', 'new');
    expect(await screen.findByRole('button', { name: 'Sono' })).toBeInTheDocument();
  });

  it('with nothing true to say, only says it was kept', async () => {
    mocks.createLog.mockResolvedValue({ id: 'new' });
    const user = userEvent.setup();
    render(<MemoryRouter><SpeechPage /></MemoryRouter>);
    await user.click(screen.getByRole('button', { name: 'Comida' }));
    expect(mocks.createLog).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Comeu pouco' }));
    expect(await screen.findByRole('heading', { name: 'Guardado' })).toBeInTheDocument();
    await waitFor(() => expect(mocks.getLogs).toHaveBeenCalled());
    expect(mocks.createLog.mock.calls[0][1]).toMatchObject({ logType: 'food', data: { amount: 2 } });
    expect(document.querySelector('.vela-reply')).toBeNull();
  });

  it('keeps the field folded while the microphone is there', async () => {
    mic.isSupported = true;
    const user = userEvent.setup();
    render(<MemoryRouter><SpeechPage /></MemoryRouter>);
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Prefiro escrever' }));
    expect(screen.getByRole('textbox')).toHaveFocus();
  });

  describe('um remédio que a pessoa disse que deu', () => {
    const dose = { kind: 'dose', quote: 'dei dipirona', name: 'dipirona', date: todayLocal(), time: null };

    it('vira dose do remédio cadastrado, só depois do sim', async () => {
      const user = await tell({ items: [dose], rest: [] });
      expect(await screen.findByText('Dipirona gotas, 10 gotas')).toBeInTheDocument();
      expect(mocks.give).not.toHaveBeenCalled();
      await user.click(screen.getByRole('button', { name: 'Guardar 1 item' }));
      await screen.findByRole('heading', { name: 'Guardado' });
      expect(mocks.give).toHaveBeenCalledTimes(1);
      expect(mocks.give.mock.calls[0].slice(0, 3)).toEqual(['tok', 'c1', 'm1']);
      expect(mocks.createBottle).not.toHaveBeenCalled();
    });

    it('avisa a última dose antes de guardar outra', async () => {
      mocks.doses.mockResolvedValue([{ id: 'd1', medicationId: 'm1', givenAt: new Date().toISOString() }]);
      await tell({ items: [dose], rest: [] });
      expect(await screen.findByText(/Última dose anotada: hoje/)).toBeInTheDocument();
    });

    it('sem remédio cadastrado, as palavras voltam e nada vira dose', async () => {
      mocks.meds.mockResolvedValue([]);
      await tell({ items: [dose], rest: [] });
      expect(await screen.findByText('dei dipirona')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Guardar/ })).not.toBeInTheDocument();
    });

    it('se os remédios não carregam, as palavras voltam', async () => {
      mocks.meds.mockRejectedValue(new Error('503'));
      await tell({ items: [dose], rest: [] });
      expect(await screen.findByText('dei dipirona')).toBeInTheDocument();
    });

    it('ontem sem hora pede a hora antes de guardar', async () => {
      const d = new Date();
      const yesterday = todayLocal(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1));
      const user = await tell({ items: [{ ...dose, date: yesterday }], rest: [] });
      await user.click(await screen.findByRole('button', { name: 'Guardar 1 item' }));
      expect(screen.getByRole('alert')).toHaveTextContent('Diga a hora da dose');
      expect(mocks.give).not.toHaveBeenCalled();
    });

    it('resposta perdida não vira dose repetida', async () => {
      const user = await tell({ items: [dose], rest: [] });
      mocks.give.mockImplementationOnce(async (_t: string, _c: string, medicationId: string, givenAt: string) => {
        mocks.doses.mockResolvedValue([{ id: 'd1', medicationId, givenAt }]);
        throw new Error('timeout');
      });
      await user.click(await screen.findByRole('button', { name: 'Guardar 1 item' }));
      await screen.findByRole('heading', { name: 'Guardado' });
      expect(mocks.give).toHaveBeenCalledTimes(1);
    });
  });
});
