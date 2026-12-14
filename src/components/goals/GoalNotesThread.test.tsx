import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { GoalComment, GoalCommentsClient } from '../../types/goalComments';

const getToken = async () => 'tok';
vi.mock('../../context/AuthContext', () => ({
  useAuthContext: () => ({ getToken }),
}));

import GoalNotesThread from './GoalNotesThread';

const comment = (over: Partial<GoalComment>): GoalComment => ({
  id: 'c1',
  goalId: 'g1',
  progressEntryId: null,
  authorRole: 'family',
  authorName: 'ana',
  authorSpecialty: null,
  content: 'Hoje ele escovou sozinho!',
  createdAt: '2026-12-10T10:00:00Z',
  updatedAt: '2026-12-10T10:00:00Z',
  edited: false,
  isMine: true,
  thanksCount: 0,
  thankedByMe: false,
  ...over,
});

type MockClient = { [K in keyof GoalCommentsClient]: ReturnType<typeof vi.fn> & GoalCommentsClient[K] };

function makeClient(list: GoalComment[] = []): MockClient {
  return {
    list: vi.fn().mockResolvedValue(list),
    create: vi.fn().mockImplementation(async (_t, p) => comment({ id: 'new', content: p.content, progressEntryId: p.progressEntryId ?? null })),
    update: vi.fn().mockImplementation(async (_t, id, content) => comment({ id, content, edited: true })),
    remove: vi.fn().mockResolvedValue(undefined),
    setThanked: vi.fn().mockResolvedValue(undefined),
  } as MockClient;
}

describe('GoalNotesThread', () => {
  let client: ReturnType<typeof makeClient>;
  beforeEach(() => {
    client = makeClient();
  });

  it('shows the empty state and sends a first note, linked to a progress entry', async () => {
    render(<GoalNotesThread client={client} entries={[{ id: 'e1', recordedAt: '2026-12-09T12:00:00Z' }]} />);
    expect(await screen.findByText(/Ainda não há notas/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Nova nota'), { target: { value: '  Boa semana  ' } });
    fireEvent.change(screen.getByLabelText('Sobre um registro (opcional)'), { target: { value: 'e1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar nota' }));

    await waitFor(() => expect(client.create).toHaveBeenCalledWith('tok', { content: 'Boa semana', progressEntryId: 'e1' }));
    expect(await screen.findByText('Boa semana')).toBeInTheDocument();
    expect(screen.getByText(/Sobre o registro de/)).toBeInTheDocument();
  });

  it('lists the thread oldest first with role badges, and only offers edit/delete on my notes', async () => {
    client = makeClient([
      comment({ id: 'late', content: 'segunda', createdAt: '2026-12-11T10:00:00Z', isMine: true }),
      comment({
        id: 'early',
        content: 'primeira',
        authorRole: 'professional',
        authorName: 'Dra. Carla',
        authorSpecialty: 'fonoaudiologia',
        isMine: false,
      }),
    ]);
    render(<GoalNotesThread client={client} />);
    const items = await screen.findAllByRole('listitem');
    expect(items[0]).toHaveTextContent('primeira');
    expect(items[0]).toHaveTextContent('Dra. Carla');
    expect(items[0]).toHaveTextContent(/profissional · Fonoaudióloga/);
    expect(within(items[0]).queryByRole('button', { name: /Editar/ })).toBeNull();
    expect(items[1]).toHaveTextContent('Você');
    expect(items[1]).toHaveTextContent('família');
    expect(within(items[1]).getByRole('button', { name: /Editar/ })).toBeInTheDocument();
  });

  it('edits my own note', async () => {
    client = makeClient([comment({})]);
    render(<GoalNotesThread client={client} />);
    fireEvent.click(await screen.findByRole('button', { name: /Editar/ }));
    fireEvent.change(screen.getByLabelText('Editar nota'), { target: { value: 'corrigido' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(client.update).toHaveBeenCalledWith('tok', 'c1', 'corrigido'));
    expect(await screen.findByText('corrigido')).toBeInTheDocument();
    expect(screen.getByText(/editada/)).toBeInTheDocument();
  });

  it('deletes my own note after confirming', async () => {
    client = makeClient([comment({})]);
    render(<GoalNotesThread client={client} />);
    fireEvent.click(await screen.findByRole('button', { name: /Excluir/ }));
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Excluir' }));
    await waitFor(() => expect(client.remove).toHaveBeenCalledWith('tok', 'c1'));
    await waitFor(() => expect(screen.queryByText('Hoje ele escovou sozinho!')).toBeNull());
  });

  it('shows a retryable error when the thread cannot load (e.g. access revoked)', async () => {
    client.list.mockRejectedValueOnce(new Error('404'));
    render(<GoalNotesThread client={client} />);
    expect(await screen.findByText('Não foi possível carregar as notas.')).toBeInTheDocument();
    expect(screen.queryByLabelText('Nova nota')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(await screen.findByText(/Ainda não há notas/)).toBeInTheDocument();
  });

  it('keeps the draft and says so when sending fails', async () => {
    client.create.mockRejectedValueOnce(new Error('403'));
    render(<GoalNotesThread client={client} />);
    fireEvent.change(await screen.findByLabelText('Nova nota'), { target: { value: 'oi' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar nota' }));
    expect(await screen.findByText('Não foi possível enviar a nota.')).toBeInTheDocument();
    expect(screen.getByLabelText('Nova nota')).toHaveValue('oi');
  });

  describe('Obrigado on someone else\'s note', () => {
    const others = (over: Partial<GoalComment> = {}) =>
      comment({ id: 'pro1', content: 'Boa evolução', authorRole: 'professional', authorName: 'Dra. Carla', isMine: false, ...over });

    it('offers the thank toggle on others\' notes only, with aria-pressed', async () => {
      client = makeClient([comment({ id: 'mine' }), others()]);
      render(<GoalNotesThread client={client} />);
      const buttons = await screen.findAllByRole('button', { name: 'Agradecer' });
      expect(buttons).toHaveLength(1);
      expect(buttons[0]).toHaveAttribute('aria-pressed', 'false');
    });

    it('says thanks with a soft count when others have thanked, and never names who', async () => {
      client = makeClient([others({ thanksCount: 2 })]);
      render(<GoalNotesThread client={client} />);
      expect(await screen.findByText('Obrigado · 2')).toBeInTheDocument();
    });

    it('toggles on at once and calls the thanks endpoint', async () => {
      client = makeClient([others({ thanksCount: 1 })]);
      render(<GoalNotesThread client={client} />);
      const btn = await screen.findByRole('button', { name: 'Agradecer' });
      fireEvent.click(btn);
      expect(btn).toHaveAttribute('aria-pressed', 'true');
      expect(await screen.findByText('Obrigado · 2')).toBeInTheDocument();
      await waitFor(() => expect(client.setThanked).toHaveBeenCalledWith('tok', 'pro1', true));
    });

    it('takes the thank back with a DELETE-style call', async () => {
      client = makeClient([others({ thanksCount: 1, thankedByMe: true })]);
      render(<GoalNotesThread client={client} />);
      const btn = await screen.findByRole('button', { name: 'Agradecer' });
      expect(btn).toHaveAttribute('aria-pressed', 'true');
      fireEvent.click(btn);
      expect(btn).toHaveAttribute('aria-pressed', 'false');
      await waitFor(() => expect(client.setThanked).toHaveBeenCalledWith('tok', 'pro1', false));
    });

    it('rolls the toggle back and says so when the server refuses', async () => {
      client = makeClient([others({ thanksCount: 1 })]);
      client.setThanked.mockRejectedValueOnce(new Error('500'));
      render(<GoalNotesThread client={client} />);
      const btn = await screen.findByRole('button', { name: 'Agradecer' });
      fireEvent.click(btn);
      expect(await screen.findByText('Não foi possível registrar o agradecimento.')).toBeInTheDocument();
      expect(btn).toHaveAttribute('aria-pressed', 'false');
      expect(screen.getByText('Obrigado · 1')).toBeInTheDocument();
    });
  });
});
