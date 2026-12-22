import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AxiosError, AxiosHeaders } from 'axios';
import { Theme } from '@radix-ui/themes';
import '../../i18n';
import type { CareHandoff } from '../../types/handoff';
import AshoreCard from './AshoreCard';
import RepliesCard from './RepliesCard';
import SendBottle from '../handoff/SendBottle';
import BottlesPage from '../../pages/BottlesPage';
import HandoffBottlePublicPage from '../../pages/HandoffBottlePublicPage';

const m = vi.hoisted(() => ({
  shelf: vi.fn(), create: vi.fn(), open: vi.fn(), remove: vi.fn(),
  hList: vi.fn(), hCreate: vi.fn(), hRemove: vi.fn(), getPublic: vi.fn(), replyPublic: vi.fn(),
  replies: vi.fn(), markSeen: vi.fn(),
}));
vi.mock('../../context/AuthContext', () => ({ useAuthContext: () => ({ getToken: async () => 't' }) }));
vi.mock('../../context/ToastContext', () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn() }) }));
vi.mock('../../services/api', () => ({
  bottleApi: { shelf: m.shelf, create: m.create, open: m.open, remove: m.remove },
  handoffBottleApi: { list: m.hList, create: m.hCreate, remove: m.hRemove, getPublic: m.getPublic, replyPublic: m.replyPublic },
  repliesApi: { list: m.replies, markSeen: m.markSeen },
}));
vi.mock('../design-system/DictateButton', () => ({ default: () => null }));

const b1 = { id: 'b1', createdAt: '2026-11-02T12:00:00Z', openedAt: null };
const wrap = (ui: React.ReactNode) => render(<Theme><MemoryRouter>{ui}</MemoryRouter></Theme>);

beforeEach(() => {
  Object.values(m).forEach((f) => f.mockReset());
  localStorage.clear();
  window.scrollTo = vi.fn();
  m.shelf.mockResolvedValue({ bottles: [b1], ashore: b1 });
  m.open.mockResolvedValue({ ...b1, body: 'riu no ônibus' });
  m.markSeen.mockResolvedValue(undefined);
  m.hList.mockResolvedValue([]);
});

describe('a garrafa na praia', () => {
  it('só mostra o texto depois que a pessoa abre', async () => {
    wrap(<AshoreCard />);
    fireEvent.click(await screen.findByRole('button', { name: 'Abrir' }));
    expect(await screen.findByText('riu no ônibus')).toBeInTheDocument();
  });

  it('"Agora não" some e não volta na próxima visita', async () => {
    const { unmount } = wrap(<AshoreCard />);
    fireEvent.click(await screen.findByRole('button', { name: 'Agora não' }));
    expect(screen.queryByTestId('bottle-ashore')).toBeNull();
    expect(m.open).not.toHaveBeenCalled();
    unmount();
    const report = vi.fn();
    wrap(<AshoreCard onAvailability={report} />);
    await waitFor(() => expect(report).toHaveBeenCalledWith(false));
    expect(m.shelf).toHaveBeenCalledTimes(1);
  });
});

describe('/garrafas', () => {
  it('não perde a frase quando a rede falha, e solta a garrafa quando dá certo', async () => {
    m.shelf.mockResolvedValue({ bottles: [], ashore: null });
    m.create.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(b1);
    const { container } = wrap(<BottlesPage />);
    const field = screen.getByLabelText('O que você quer guardar?');
    fireEvent.change(field, { target: { value: 'dormiu no colo' } });
    fireEvent.click(screen.getByRole('button', { name: 'Soltar no mar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('continua aqui');
    expect(field).toHaveValue('dormiu no colo');

    fireEvent.click(screen.getByRole('button', { name: 'Soltar no mar' }));
    await waitFor(() => expect(field).toHaveValue(''));
    expect(container.querySelector('.bottle-sea')).toHaveAttribute('data-mode', 'leaving');
    expect(screen.queryByText('dormiu no colo')).toBeNull();
  });
});

const handoff = {
  id: 'h1', childId: 'c1', note: 'fone na mochila',
  summary: {
    items: [
      { kind: 'mood', key: 'handoff.item.mood', params: { level: 4 } },
      { kind: 'behavior', key: 'handoff.item.behavior', params: { behavior: 'crise no mercado' } },
      { kind: 'note', key: 'handoff.item.note', params: { text: 'nota do registro' } },
      { kind: 'medication', key: 'handoff.item.medication', params: { name: 'Remédio X' } },
    ],
  },
} as unknown as CareHandoff;

describe('mandar o turno', () => {
  it('nunca oferece crise nem nota de registro; remédio e recado só se marcar', async () => {
    m.hCreate.mockResolvedValue({ id: 'g1', handoffId: 'h1', recipientLabel: 'Vovó', reply: null, repliedAt: null, expiresAt: '2099-01-01T00:00:00Z', createdAt: '', token: 'tok' });
    wrap(<SendBottle childId="c1" childName="Lia" handoff={handoff} />);
    fireEvent.change(await screen.findByLabelText('Para quem?'), { target: { value: 'Vovó' } });
    expect(screen.queryByText(/crise no mercado|nota do registro/)).toBeNull();
    expect(screen.getByRole('checkbox', { name: /Remédio X/ })).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: /fone na mochila/ })).not.toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: 'Criar o link' }));
    expect(await screen.findByRole('button', { name: 'Mandar no WhatsApp' })).toBeInTheDocument();
    expect(m.hCreate).toHaveBeenCalledWith('t', 'c1', 'h1', { recipientLabel: 'Vovó', kinds: ['mood'], includeNote: false });
  });

  it('some para quem não pode mandar', async () => {
    m.hList.mockRejectedValue(new Error('403'));
    const { container } = wrap(<SendBottle childId="c1" childName="Lia" handoff={handoff} />);
    await waitFor(() => expect(m.hList).toHaveBeenCalled());
    expect(container.querySelector('section')).toBeNull();
  });
});

describe('quem recebe o turno', () => {
  const open = () =>
    render(
      <MemoryRouter initialEntries={['/g/tok']}>
        <Routes><Route path="/g/:token" element={<HandoffBottlePublicPage />} /></Routes>
      </MemoryRouter>,
    );
  it('lê e responde com um toque', async () => {
    m.getPublic.mockResolvedValue({ childFirstName: 'Lia', recipientLabel: 'Vovó', lines: [handoff.summary.items[0]], note: 'fone na mochila', reply: null, expiresAt: '' });
    m.replyPublic.mockResolvedValue(undefined);
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Ajudou' }));
    expect(await screen.findByText(/Resposta enviada/)).toBeInTheDocument();
    expect(m.replyPublic).toHaveBeenCalledWith('tok', 'helped');
    expect(screen.getByRole('button', { name: 'Ajudou' })).toHaveAttribute('aria-pressed', 'true');
  });
  it('sem internet não diz que o link venceu', async () => {
    m.getPublic.mockRejectedValue(new Error('network'));
    open();
    expect(await screen.findByRole('alert')).toHaveTextContent('internet');
  });
  it('link vencido pede um novo', async () => {
    const config = { headers: new AxiosHeaders() };
    m.getPublic.mockRejectedValue(new AxiosError('gone', undefined, config, null, { status: 410, statusText: '', data: {}, headers: {}, config }));
    open();
    expect(await screen.findByText(/venceu ou foi recolhido/)).toBeInTheDocument();
  });
});

it('"Já vi" marca só o que foi mostrado', async () => {
  m.replies.mockResolvedValue([1, 2, 3, 4].map((n) => ({
    kind: n === 1 ? 'form' : 'handoff', id: `r${n}`, childId: 'c1', childFirstName: 'Lia', recipientLabel: `Pessoa ${n}`,
    reply: n === 1 ? null : 'helped', submissionId: n === 1 ? 's1' : null, at: new Date().toISOString(),
  })));
  wrap(<RepliesCard />);
  expect(await screen.findByText('Pessoa 1 respondeu ao formulário')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Ver o formulário' })).toHaveAttribute('href', '/forms/s1');
  fireEvent.click(screen.getByRole('button', { name: 'Já vi' }));
  await waitFor(() => expect(m.markSeen).toHaveBeenCalledTimes(3));
});
