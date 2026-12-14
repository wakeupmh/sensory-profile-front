import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import i18n from '../../i18n';
import AssignedToMeCard from './AssignedToMeCard';
import type { AssignedReminder } from '../../types/reminders';

const api = vi.hoisted(() => ({
  reminderApi: { assignedToMe: vi.fn(), update: vi.fn(), markAssignedDone: vi.fn() },
}));
const auth = vi.hoisted(() => ({ getToken: vi.fn(async () => 'tok') }));

vi.mock('../../services/api', () => api);
vi.mock('../../context/AuthContext', () => ({ useAuthContext: () => auth }));

const reminder = (over: Partial<AssignedReminder> = {}): AssignedReminder => ({
  id: 'r1', childId: 'c1', title: 'Levar o laudo à escola', dueAt: '2026-12-20T12:00:00.000Z', notes: null,
  status: 'pending', assigneeUserId: 'me', assigneeName: null, createdAt: '', updatedAt: '', childFirstName: 'Ana',
  ...over,
});

beforeAll(async () => {
  await i18n.changeLanguage('pt-BR');
});

beforeEach(() => {
  vi.clearAllMocks();
});

describe('AssignedToMeCard', () => {
  it('lista o que está com a pessoa, com o primeiro nome da criança e a data', async () => {
    api.reminderApi.assignedToMe.mockResolvedValue([reminder()]);
    render(<AssignedToMeCard />);
    expect(await screen.findByText('Levar o laudo à escola')).toBeInTheDocument();
    expect(screen.getByText('Combinado com você')).toBeInTheDocument();
    expect(screen.getByText('Ana · 20/12/2026')).toBeInTheDocument();
    expect(api.reminderApi.assignedToMe).toHaveBeenCalledWith('tok');
  });

  it('"Feito" marca como concluído e tira o item da lista', async () => {
    api.reminderApi.assignedToMe.mockResolvedValue([reminder()]);
    api.reminderApi.markAssignedDone.mockResolvedValue(undefined);
    render(<AssignedToMeCard />);
    fireEvent.click(await screen.findByRole('button', { name: /Feito/ }));
    await waitFor(() => expect(screen.queryByText('Levar o laudo à escola')).not.toBeInTheDocument());
    expect(api.reminderApi.markAssignedDone).toHaveBeenCalledWith('tok', 'r1');
  });

  it('mostra o vazio quando nada está com a pessoa', async () => {
    api.reminderApi.assignedToMe.mockResolvedValue([]);
    render(<AssignedToMeCard />);
    expect(await screen.findByText('Nada combinado com você agora.')).toBeInTheDocument();
  });

  it('mostra erro com opção de tentar de novo', async () => {
    api.reminderApi.assignedToMe.mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce([]);
    render(<AssignedToMeCard />);
    fireEvent.click(await screen.findByRole('button', { name: 'Tentar de novo' }));
    expect(await screen.findByText('Nada combinado com você agora.')).toBeInTheDocument();
  });

  it('na Home (quiet) some quando não há nada combinado', async () => {
    api.reminderApi.assignedToMe.mockResolvedValue([]);
    const { container } = render(<AssignedToMeCard quiet />);
    await waitFor(() => expect(api.reminderApi.assignedToMe).toHaveBeenCalled());
    await waitFor(() => expect(container).toBeEmptyDOMElement());
  });
});
