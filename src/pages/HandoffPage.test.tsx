import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Theme } from '@radix-ui/themes';
import HandoffPage from './HandoffPage';
import type { CareHandoff, HandoffDraft } from '../types/handoff';

const draftApi = vi.fn();
const createApi = vi.fn();
const listApi = vi.fn();
const getChild = vi.fn();
const toast = { success: vi.fn(), error: vi.fn(), info: vi.fn() };

vi.mock('../context/AuthContext', () => ({
  useAuthContext: () => ({ getToken: async () => 'tok' }),
}));
vi.mock('../context/ToastContext', () => ({
  useToast: () => toast,
}));
vi.mock('../services/api', () => ({
  childApi: { get: (...a: unknown[]) => getChild(...a) },
  handoffApi: {
    draft: (...a: unknown[]) => draftApi(...a),
    create: (...a: unknown[]) => createApi(...a),
    list: (...a: unknown[]) => listApi(...a),
  },
}));

const PREVIOUS = '2026-12-14T15:30:00.000Z';
const clock = (iso: string) => new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(new Date(iso));

const draft = (over: Partial<HandoffDraft> = {}): HandoffDraft => ({
  periodStart: PREVIOUS,
  periodEnd: '2026-12-14T18:00:00.000Z',
  previousHandoffAt: PREVIOUS,
  summary: {
    items: [
      { kind: 'sleep', key: 'handoff.item.sleep.night', params: { bedtime: '20:30', waketime: '07:00' } },
      { kind: 'mood', key: 'handoff.item.mood', params: { level: 2, tags: 'cansado' } },
    ],
  },
  ...over,
});

const saved = (over: Partial<CareHandoff> = {}): CareHandoff => ({
  id: 'h1',
  childId: 'c1',
  authorName: null,
  periodStart: PREVIOUS,
  periodEnd: '2026-12-14T18:00:00.000Z',
  createdAt: '2026-12-14T18:00:00.000Z',
  note: 'Ficou agitado depois do parquinho',
  canDelete: true,
  summary: draft().summary,
  ...over,
});

const renderPage = () =>
  render(
    <Theme>
      <MemoryRouter initialEntries={['/children/c1/turno']}>
        <Routes>
          <Route path="/children/:childId/turno" element={<HandoffPage />} />
        </Routes>
      </MemoryRouter>
    </Theme>,
  );

beforeEach(() => {
  draftApi.mockReset().mockResolvedValue(draft());
  createApi.mockReset();
  listApi.mockReset().mockResolvedValue([]);
  getChild.mockReset().mockResolvedValue({ id: 'c1', name: 'Lucas Mendes' });
  toast.success.mockReset();
  toast.error.mockReset();
});

describe('HandoffPage (Passar o turno)', () => {
  it('mostra o resumo desde o turno anterior, sem gravar nada', async () => {
    renderPage();
    expect(await screen.findByText(`Tudo que foi anotado desde ${clock(PREVIOUS)}. Quer deixar um recado?`)).toBeInTheDocument();
    expect(screen.getByText('Dormiu às 20:30 e acordou às 07:00')).toBeInTheDocument();
    expect(screen.getByText('Humor difícil (cansado)')).toBeInTheDocument();
    expect(createApi).not.toHaveBeenCalled();
    expect(draftApi).toHaveBeenCalledWith('tok', 'c1');
  });

  it('sem turno anterior diz que são as últimas 12 horas e sem registros mostra o vazio', async () => {
    draftApi.mockResolvedValue(draft({ previousHandoffAt: null, summary: { items: [] } }));
    renderPage();
    expect(await screen.findByText(/as últimas 12 horas/)).toBeInTheDocument();
    expect(screen.getByText('Nada foi anotado desde então. Um recado, se quiser.')).toBeInTheDocument();
  });

  it('grava com o recado digitado e mostra o estado de sucesso com copiar', async () => {
    createApi.mockResolvedValue(saved());
    renderPage();
    const box = await screen.findByLabelText('Recado para quem chega (opcional)');
    await userEvent.type(box, 'Ficou agitado depois do parquinho');
    await userEvent.click(screen.getByRole('button', { name: 'Passar o turno' }));

    await waitFor(() => expect(createApi).toHaveBeenCalledWith('tok', 'c1', 'Ficou agitado depois do parquinho'));
    expect(await screen.findByText('Turno passado. Obrigado por cuidar.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copiar resumo' })).toBeInTheDocument();
  });

  it('o texto copiado leva só o primeiro nome da criança e o recado, sem e-mail', async () => {
    createApi.mockResolvedValue(saved());
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Passar o turno' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Copiar resumo' }));

    await waitFor(() => expect(writeText).toHaveBeenCalled());
    const text: string = writeText.mock.calls[0][0];
    expect(text.startsWith('Lucas: turno passado')).toBe(true);
    expect(text).not.toContain('Mendes');
    expect(text).toContain('Recado: Ficou agitado depois do parquinho');
    expect(toast.success).toHaveBeenCalledWith('Resumo copiado');
  });

  it('compartilhar aparece só quando o navegador tem navigator.share', async () => {
    createApi.mockResolvedValue(saved());
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Passar o turno' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Compartilhar' }));
    await waitFor(() => expect(share).toHaveBeenCalledWith(expect.objectContaining({ text: expect.stringContaining('Lucas') })));
    Reflect.deleteProperty(navigator, 'share');
  });

  it('erro ao gravar mantém o recado escrito e mostra a mensagem', async () => {
    createApi.mockRejectedValue(new Error('boom'));
    renderPage();
    const box = await screen.findByLabelText('Recado para quem chega (opcional)');
    fireEvent.change(box, { target: { value: 'Dormiu cedo' } });
    await userEvent.click(screen.getByRole('button', { name: 'Passar o turno' }));
    expect(await screen.findByText(/Não deu para passar o turno agora/)).toBeInTheDocument();
    expect((screen.getByLabelText('Recado para quem chega (opcional)') as HTMLTextAreaElement).value).toBe('Dormiu cedo');
  });

  it('falha ao carregar mostra "tentar de novo" que recarrega', async () => {
    draftApi.mockRejectedValueOnce(new Error('offline'));
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Tentar de novo' }));
    expect(await screen.findByText(/Tudo que foi anotado/)).toBeInTheDocument();
    expect(draftApi).toHaveBeenCalledTimes(2);
  });

  it('o recado tem limite de 1000 caracteres', async () => {
    renderPage();
    const box = (await screen.findByLabelText('Recado para quem chega (opcional)')) as HTMLTextAreaElement;
    expect(box.maxLength).toBe(1000);
  });
});
