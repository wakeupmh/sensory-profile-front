import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import i18n from '../../i18n';
import { ToastProvider } from '../../context/ToastContext';
import RemindersWidget from './RemindersWidget';
import CreateReminderModal from './CreateReminderModal';
import type { CreateReminderPayload, ReminderPerson, UpcomingReminder } from '../../types/reminders';

const api = vi.hoisted(() => ({
  reminderApi: {
    getUpcoming: vi.fn(),
    people: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    get: vi.fn(),
  },
}));
const auth = vi.hoisted(() => ({ getToken: vi.fn(async () => 'tok') }));

vi.mock('../../services/api', () => api);
vi.mock('../../context/AuthContext', () => ({ useAuthContext: () => auth }));

const PEOPLE: ReminderPerson[] = [
  { userId: 'owner', name: null, role: 'owner', isMe: false },
  { userId: 'ana', name: 'Ana', role: 'caregiver', isMe: false },
  { userId: 'me', name: 'Bruno', role: 'caregiver', isMe: true },
];

const item = (over: Partial<UpcomingReminder>): UpcomingReminder => ({
  id: 'x', childId: 'c1', title: 'Item', dueAt: '2026-12-20T12:00:00.000Z', origin: 'manual', status: 'pending', ...over,
});

const UPCOMING: UpcomingReminder[] = [
  item({ id: 'r-mine', title: 'Levar a receita', assigneeUserId: 'me', assigneeName: null }),
  item({ id: 'r-ana', title: 'Ligar para a escola', assigneeUserId: 'ana', assigneeName: 'Ana' }),
  item({ id: 'r-none', title: 'Comprar fralda', assigneeUserId: null, assigneeName: null }),
];

beforeAll(async () => {
  await i18n.changeLanguage('pt-BR');
});

beforeEach(() => {
  vi.clearAllMocks();
  api.reminderApi.getUpcoming.mockResolvedValue(UPCOMING);
  api.reminderApi.people.mockResolvedValue(PEOPLE);
  api.reminderApi.create.mockResolvedValue({});
});

const renderWidget = () =>
  render(
    <ToastProvider>
      <RemindersWidget childId="c1" />
    </ToastProvider>,
  );

describe('RemindersWidget: editar um lembrete', () => {
  it('abre preenchido, troca quem cuida e salva só as mudanças', async () => {
    api.reminderApi.get.mockResolvedValue({ id: 'r-none', notes: 'Marca: a de sempre' });
    api.reminderApi.update.mockResolvedValue({});
    renderWidget();
    fireEvent.click(await screen.findByRole('button', { name: 'Editar o lembrete Comprar fralda' }));
    expect(await screen.findByText('Editar lembrete')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Comprar fralda')).toBeInTheDocument();
    expect(await screen.findByDisplayValue('Marca: a de sempre')).toBeInTheDocument();
    expect(screen.getByDisplayValue('2026-12-20')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ana' }));
    fireEvent.submit(document.querySelector('form') as HTMLFormElement);
    await waitFor(() =>
      expect(api.reminderApi.update).toHaveBeenCalledWith('tok', 'r-none', {
        title: 'Comprar fralda',
        dueAt: '2026-12-20T00:00:00.000Z',
        hasTime: false,
        notes: 'Marca: a de sempre',
        assigneeUserId: 'ana',
        assigneeName: 'Ana',
      }),
    );
    expect(api.reminderApi.create).not.toHaveBeenCalled();
  });

  it('tirar o responsável e apagar as observações manda null', async () => {
    api.reminderApi.get.mockResolvedValue({ id: 'r-ana', notes: 'x' });
    api.reminderApi.update.mockResolvedValue({});
    renderWidget();
    fireEvent.click(await screen.findByRole('button', { name: 'Editar o lembrete Ligar para a escola' }));
    const notes = await screen.findByDisplayValue('x');
    fireEvent.change(notes, { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ana' }));
    fireEvent.submit(document.querySelector('form') as HTMLFormElement);
    await waitFor(() =>
      expect(api.reminderApi.update).toHaveBeenCalledWith('tok', 'r-ana', expect.objectContaining({ notes: null, assigneeUserId: null })),
    );
  });
});

describe('RemindersWidget: quem cuida disso', () => {
  it('mostra "com você" e "com Ana" nos lembretes atribuídos', async () => {
    renderWidget();
    expect(await screen.findByText('com você')).toBeInTheDocument();
    expect(screen.getByText('com Ana')).toBeInTheDocument();
  });

  it('o filtro "Comigo" mostra só os lembretes atribuídos a mim', async () => {
    renderWidget();
    await screen.findByText('Levar a receita');
    const filter = screen.getByRole('button', { name: 'Mostrar só os lembretes que estão com você' });
    expect(filter).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(filter);

    expect(filter).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Levar a receita')).toBeInTheDocument();
    expect(screen.queryByText('Ligar para a escola')).not.toBeInTheDocument();
    expect(screen.queryByText('Comprar fralda')).not.toBeInTheDocument();
  });

  it('segue a lista sem os chips quando a lista de pessoas falha', async () => {
    api.reminderApi.people.mockRejectedValueOnce(new Error('down'));
    renderWidget();
    expect(await screen.findByText('Levar a receita')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Comigo' })).not.toBeInTheDocument();
  });
});

describe('CreateReminderModal: chips de responsável', () => {
  const fill = () => {
    fireEvent.change(document.querySelector('#reminder-titulo') as HTMLInputElement, { target: { value: 'Ligar para a escola' } });
    fireEvent.change(document.querySelector('#reminder-data') as HTMLInputElement, { target: { value: '2026-12-22' } });
  };

  it('envia o responsável escolhido e o nome do cuidador', async () => {
    const onSubmit = vi.fn<(payload: CreateReminderPayload) => Promise<void>>(async () => undefined);
    render(
      <ToastProvider>
        <CreateReminderModal isOpen childId="c1" onClose={vi.fn()} onSubmit={onSubmit} people={PEOPLE} />
      </ToastProvider>,
    );
    expect(screen.getByText('Quem cuida disso?')).toBeInTheDocument();
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'Ana' }));
    fireEvent.submit(document.querySelector('form') as HTMLFormElement);

    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0]!).toMatchObject({ childId: 'c1', assigneeUserId: 'ana', assigneeName: 'Ana' });
  });

  it('"Responsável principal" não manda nome de cuidador', async () => {
    const onSubmit = vi.fn<(payload: CreateReminderPayload) => Promise<void>>(async () => undefined);
    render(
      <ToastProvider>
        <CreateReminderModal isOpen childId="c1" onClose={vi.fn()} onSubmit={onSubmit} people={PEOPLE} />
      </ToastProvider>,
    );
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'Responsável principal' }));
    fireEvent.submit(document.querySelector('form') as HTMLFormElement);
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0]!).toMatchObject({ assigneeUserId: 'owner', assigneeName: null });
  });

  it('é opcional: sem escolha, não manda responsável', async () => {
    const onSubmit = vi.fn<(payload: CreateReminderPayload) => Promise<void>>(async () => undefined);
    render(
      <ToastProvider>
        <CreateReminderModal isOpen childId="c1" onClose={vi.fn()} onSubmit={onSubmit} people={PEOPLE} />
      </ToastProvider>,
    );
    fill();
    fireEvent.submit(document.querySelector('form') as HTMLFormElement);
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0]!.assigneeUserId).toBeNull();
  });

  it('sem lista de pessoas, o campo não aparece', () => {
    render(
      <ToastProvider>
        <CreateReminderModal isOpen childId="c1" onClose={vi.fn()} onSubmit={vi.fn()} />
      </ToastProvider>,
    );
    expect(screen.queryByText('Quem cuida disso?')).not.toBeInTheDocument();
  });
});

