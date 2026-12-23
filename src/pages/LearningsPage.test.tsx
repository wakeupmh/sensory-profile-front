import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import i18n from '../i18n';
import { ToastProvider } from '../context/ToastContext';
import type { Learning, LearningSuggestion, PaginatedLearnings } from '../types/learnings';

const listMock = vi.fn();
const createMock = vi.fn();
const updateMock = vi.fn();
const deleteMock = vi.fn();
const applyMock = vi.fn();
const extractMock = vi.fn();

const toastSuccess = vi.fn();
const toastError = vi.fn();
const toastInfo = vi.fn();

const mockChildrenState = {
  children: [
    { id: 'child-1', name: 'Lucas' },
    { id: 'child-2', name: 'Sofia' },
  ],
  childrenLoaded: true,
  childrenError: null as string | null,
  reloadChildren: vi.fn(),
  selectedChildId: 'child-1',
  setSelectedChildId: vi.fn(),
  effectiveChildId: 'child-1',
  getTokenRef: { current: async () => 'token-123' },
};

vi.mock('../context/AuthContext', () => ({
  useAuthContext: () => ({
    getToken: async () => 'token-123',
    isLoaded: true,
    session: { user: { id: 'user-1' } },
  }),
}));

vi.mock('../hooks/useDomainPage', () => ({
  useDomainPage: () => mockChildrenState,
}));

vi.mock('../context/ToastContext', async (importOriginal) => {
  const real = await importOriginal<typeof import('../context/ToastContext')>();
  return {
    ...real,
    useToast: () => ({
      success: toastSuccess,
      error: toastError,
      info: toastInfo,
    }),
  };
});

vi.mock('../services/api', async (importOriginal) => {
  const real = await importOriginal<typeof import('../services/api')>();
  return {
    ...real,
    learningApi: {
      list: (...args: unknown[]) => listMock(...args),
      get: vi.fn(),
      create: (...args: unknown[]) => createMock(...args),
      update: (...args: unknown[]) => updateMock(...args),
      delete: (...args: unknown[]) => deleteMock(...args),
      apply: (...args: unknown[]) => applyMock(...args),
      extract: (...args: unknown[]) => extractMock(...args),
    },
  };
});

import { AIRateLimitError, learningApi as barrelLearningApi } from '../services/api';
import LearningsPage from './LearningsPage';

function makeLearning(overrides: Partial<Learning> = {}): Learning {
  return {
    id: 'learning-1',
    childId: 'child-1',
    category: 'sensory',
    outcome: 'effective',
    status: 'active',
    sourceType: 'manual',
    title: 'Abafador de ruído na entrada',
    summary: 'Usar abafador 10 minutos antes de entrar na escola reduz agitação.',
    context: 'Chegada escolar com pátio barulhento',
    actionTaken: 'Colocar abafador no carro antes do portão',
    tags: ['ruido', 'escola'],
    confidence: 5,
    appliedCount: 2,
    lastAppliedAt: '2026-12-01T12:00:00.000Z',
    learnedAt: '2026-11-28T12:00:00.000Z',
    createdAt: '2026-11-28T12:00:00.000Z',
    updatedAt: '2026-12-01T12:00:00.000Z',
    ...overrides,
  };
}

function pageOf(items: Learning[], total = items.length): PaginatedLearnings {
  return { data: items, total, page: 1, limit: 20 };
}

function renderPage() {
  return render(
    <ToastProvider>
      <MemoryRouter>
        <LearningsPage />
      </MemoryRouter>
    </ToastProvider>,
  );
}

beforeAll(async () => {
  await i18n.changeLanguage('pt-BR');
});

beforeEach(() => {
  vi.useRealTimers();
  listMock.mockReset();
  createMock.mockReset();
  updateMock.mockReset();
  deleteMock.mockReset();
  applyMock.mockReset();
  extractMock.mockReset();
  toastSuccess.mockReset();
  toastError.mockReset();
  toastInfo.mockReset();

  mockChildrenState.children = [
    { id: 'child-1', name: 'Lucas' },
    { id: 'child-2', name: 'Sofia' },
  ];
  mockChildrenState.childrenLoaded = true;
  mockChildrenState.childrenError = null;
  mockChildrenState.selectedChildId = 'child-1';
  mockChildrenState.effectiveChildId = 'child-1';

  listMock.mockResolvedValue(pageOf([makeLearning()]));
});

describe('LearningsPage', () => {
  it('re-exports learningApi from services/api barrel', () => {
    expect(barrelLearningApi).toBeDefined();
    expect(barrelLearningApi.list).toBeTypeOf('function');
    expect(barrelLearningApi.apply).toBeTypeOf('function');
    expect(barrelLearningApi.extract).toBeTypeOf('function');
  });

  it('shows NoChildrenPage when user has no children', async () => {
    mockChildrenState.children = [];
    mockChildrenState.selectedChildId = '';
    mockChildrenState.effectiveChildId = '';

    renderPage();

    expect(await screen.findByRole('heading', { name: 'Nenhuma criança cadastrada' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Adicionar criança' })).toHaveAttribute('href', '/children');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('renders learnings with badges, context, actionTaken, tags, confidence, and applied count', async () => {
    renderPage();

    expect(await screen.findByText('Abafador de ruído na entrada')).toBeInTheDocument();
    expect(screen.getByText(/Usar abafador 10 minutos antes/)).toBeInTheDocument();
    expect(screen.getByText(/Chegada escolar com pátio barulhento/)).toBeInTheDocument();
    expect(screen.getByText(/Colocar abafador no carro/)).toBeInTheDocument();
    expect(screen.getByText('#ruido')).toBeInTheDocument();
    expect(screen.getByText('#escola')).toBeInTheDocument();
    expect(screen.getByText('Confiança: 5/5')).toBeInTheDocument();
    expect(screen.getByText('Aplicado 2 vezes')).toBeInTheDocument();
  });

  it('shows ErrorState on list failure and retries on click', async () => {
    listMock.mockRejectedValueOnce(new Error('network fail')).mockResolvedValueOnce(pageOf([makeLearning()]));

    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível carregar os aprendizados. Tente de novo.',
    );

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }));

    expect(await screen.findByText('Abafador de ruído na entrada')).toBeInTheDocument();
    expect(listMock).toHaveBeenCalledTimes(2);
  });

  it('offers the words people used as one-tap searches, and counts what the lens shows', async () => {
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Abafador de ruído na entrada');
    expect(screen.getByText(/^\d+ aprendizados?$/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'ruido' }));
    expect(screen.getByLabelText('Buscar aprendizados')).toHaveValue('ruido');
    await waitFor(() =>
      expect(listMock).toHaveBeenLastCalledWith(
        'token-123',
        expect.objectContaining({ search: 'ruido', status: 'active' }),
        expect.any(AbortSignal),
      ),
    );
  });

  it('passes filter params when clicking category, outcome, and status chips', async () => {
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Abafador de ruído na entrada');

    await user.click(screen.getByRole('button', { name: 'Rotina' }));
    await waitFor(() =>
      expect(listMock).toHaveBeenLastCalledWith(
        'token-123',
        expect.objectContaining({ childId: 'child-1', category: 'routine', page: 1, limit: 20 }),
        expect.any(AbortSignal),
      ),
    );

    await user.click(screen.getByRole('button', { name: 'Hipótese' }));
    await waitFor(() =>
      expect(listMock).toHaveBeenLastCalledWith(
        'token-123',
        expect.objectContaining({ category: 'routine', outcome: 'hypothesis' }),
        expect.any(AbortSignal),
      ),
    );

    await user.click(screen.getByRole('button', { name: 'Arquivados' }));
    await waitFor(() =>
      expect(listMock).toHaveBeenLastCalledWith(
        'token-123',
        expect.objectContaining({ category: 'routine', outcome: 'hypothesis', status: 'archived' }),
        expect.any(AbortSignal),
      ),
    );

    // A second tap lets go of a chip.
    await user.click(screen.getByRole('button', { name: 'Rotina' }));
    await waitFor(() => {
      const params = listMock.mock.calls[listMock.mock.calls.length - 1]?.[1] as Record<string, unknown>;
      expect(params).toMatchObject({ outcome: 'hypothesis', status: 'archived' });
      expect(params).not.toHaveProperty('category');
    });
    expect(screen.getByRole('button', { name: 'Rotina' })).toHaveAttribute('aria-pressed', 'false');

    // One tap clears the whole lens, back to the active learnings.
    await user.click(screen.getByRole('button', { name: 'Limpar filtros' }));
    await waitFor(() => {
      const params = listMock.mock.calls[listMock.mock.calls.length - 1]?.[1] as Record<string, unknown>;
      expect(params).toMatchObject({ status: 'active' });
      expect(params).not.toHaveProperty('outcome');
    });
  });

  it('debounces search input, passes AbortSignal, and aborts previous in-flight search', async () => {
    const signals: AbortSignal[] = [];
    let resolveSlow!: (v: PaginatedLearnings) => void;
    const slowPromise = new Promise<PaginatedLearnings>((res) => {
      resolveSlow = res;
    });

    listMock.mockImplementation((_token: string, params: { search?: string }, signal: AbortSignal) => {
      signals.push(signal);
      if (params?.search === 'abafador') return slowPromise;
      if (params?.search === 'fone') {
        return Promise.resolve(pageOf([makeLearning({ id: 'l-2', title: 'Fone intra-auricular' })]));
      }
      return Promise.resolve(pageOf([makeLearning()]));
    });

    renderPage();
    await screen.findByText('Abafador de ruído na entrada');

    vi.useFakeTimers();
    const searchInput = screen.getByLabelText('Buscar aprendizados');

    fireEvent.change(searchInput, { target: { value: 'abafador' } });
    expect(listMock).toHaveBeenCalledTimes(1); // debounced, not called immediately

    await act(async () => {
      vi.advanceTimersByTime(350);
    });
    expect(listMock).toHaveBeenCalledTimes(2);
    expect(listMock).toHaveBeenLastCalledWith(
      'token-123',
      expect.objectContaining({ search: 'abafador' }),
      expect.any(AbortSignal),
    );
    const abafadorSignal = signals[1];
    expect(abafadorSignal.aborted).toBe(false);

    // Type a second query before the first resolves — should abort the previous AbortSignal
    fireEvent.change(searchInput, { target: { value: 'fone' } });
    await act(async () => {
      vi.advanceTimersByTime(350);
    });
    vi.useRealTimers();

    expect(abafadorSignal.aborted).toBe(true);
    expect(await screen.findByText('Fone intra-auricular')).toBeInTheDocument();

    // Even if the stale slow response resolves later, it must not overwrite current results
    await act(async () => {
      resolveSlow(pageOf([makeLearning({ id: 'l-stale', title: 'Resultado atrasado' })]));
    });
    expect(screen.queryByText('Resultado atrasado')).not.toBeInTheDocument();
    expect(screen.getByText('Fone intra-auricular')).toBeInTheDocument();
  });

  it('creates a new learning via LearningForm modal', async () => {
    const user = userEvent.setup();
    const created = makeLearning({ id: 'learning-new', title: 'Pausa sensorial de 5 min' });
    createMock.mockResolvedValueOnce(created);
    listMock
      .mockResolvedValueOnce(pageOf([]))
      .mockResolvedValueOnce(pageOf([created]));

    renderPage();
    await screen.findByText('Nenhum aprendizado registrado');

    await user.click(screen.getByRole('button', { name: 'Criar primeiro aprendizado' }));
    const dialog = await screen.findByRole('dialog');

    await user.type(within(dialog).getByLabelText(/Título/), 'Pausa sensorial de 5 min');
    await user.selectOptions(within(dialog).getByLabelText('Categoria'), 'routine');
    await user.selectOptions(within(dialog).getByLabelText('Resultado'), 'effective');
    await user.type(within(dialog).getByLabelText(/Resumo/), 'Intervalo curto entre tarefas evita sobrecarga.');
    await user.type(within(dialog).getByLabelText(/Palavras-chave/), 'pausa, rotina, pausa');
    await user.selectOptions(within(dialog).getByLabelText(/Nível de confiança/), '4');

    await user.click(within(dialog).getByRole('button', { name: 'Salvar' }));

    await waitFor(() =>
      expect(createMock).toHaveBeenCalledWith(
        'token-123',
        expect.objectContaining({
          childId: 'child-1',
          title: 'Pausa sensorial de 5 min',
          category: 'routine',
          outcome: 'effective',
          summary: 'Intervalo curto entre tarefas evita sobrecarga.',
          tags: ['pausa', 'rotina'],
          confidence: 4,
        }),
      ),
    );
    expect(toastSuccess).toHaveBeenCalledWith('Aprendizado salvo');
    expect(await screen.findByText('Pausa sensorial de 5 min')).toBeInTheDocument();
  });

  it('handles Apply (+1), Edit, Archive, and Delete actions on LearningCard', async () => {
    const user = userEvent.setup();
    const initial = makeLearning({ appliedCount: 2, status: 'active' });
    const applied = makeLearning({ appliedCount: 3, status: 'active' });
    const edited = makeLearning({ appliedCount: 3, title: 'Abafador ajustado' });
    const archived = makeLearning({ appliedCount: 3, title: 'Abafador ajustado', status: 'archived' });

    listMock.mockResolvedValueOnce(pageOf([initial]));
    applyMock.mockResolvedValueOnce(applied);

    renderPage();
    await screen.findByText('Abafador de ruído na entrada');

    // Apply (+1)
    await user.click(screen.getByRole('button', { name: 'Usei de novo' }));
    await waitFor(() => expect(applyMock).toHaveBeenCalledWith('token-123', 'learning-1'));
    expect(await screen.findByText('Aplicado 3 vezes')).toBeInTheDocument();
    expect(toastSuccess).toHaveBeenCalledWith('Anotado: você usou de novo.');

    // Edit
    updateMock.mockResolvedValueOnce(edited);
    listMock.mockResolvedValueOnce(pageOf([edited]));
    await user.click(screen.getByRole('button', { name: 'Editar' }));
    const editDialog = await screen.findByRole('dialog');
    const titleInput = within(editDialog).getByLabelText(/Título/);
    await user.clear(titleInput);
    await user.type(titleInput, 'Abafador ajustado');
    await user.click(within(editDialog).getByRole('button', { name: 'Salvar' }));

    await waitFor(() =>
      expect(updateMock).toHaveBeenCalledWith(
        'token-123',
        'learning-1',
        expect.objectContaining({ title: 'Abafador ajustado' }),
      ),
    );
    expect(await screen.findByText('Abafador ajustado')).toBeInTheDocument();

    // Archive
    updateMock.mockResolvedValueOnce(archived);
    listMock.mockResolvedValueOnce(pageOf([archived]));
    await user.click(screen.getByRole('button', { name: 'Arquivar' }));
    await waitFor(() =>
      expect(updateMock).toHaveBeenCalledWith('token-123', 'learning-1', { status: 'archived' }),
    );
    expect(await screen.findByRole('button', { name: 'Reativar' })).toBeInTheDocument();

    // Delete with confirmation modal
    deleteMock.mockResolvedValueOnce(undefined);
    listMock.mockResolvedValueOnce(pageOf([]));
    await user.click(screen.getByRole('button', { name: 'Excluir' }));
    const deleteDialog = await screen.findByRole('dialog');
    expect(within(deleteDialog).getByText(/Tem certeza que deseja excluir/)).toBeInTheDocument();
    await user.click(within(deleteDialog).getByRole('button', { name: 'Excluir' }));

    await waitFor(() => expect(deleteMock).toHaveBeenCalledWith('token-123', 'learning-1'));
    expect(toastSuccess).toHaveBeenCalledWith('Aprendizado excluído');
    expect(await screen.findByText('Nenhum aprendizado registrado')).toBeInTheDocument();
  });

  it('extracts suggestions from logs and lets the user save a suggestion as a learning with sourceId provenance', async () => {
    const user = userEvent.setup();
    const suggestion: LearningSuggestion = {
      category: 'communication',
      outcome: 'effective',
      title: 'Quadro visual antes das transições',
      summary: 'Antecipar mudanças de atividade com cartões visuais reduziu resistência.',
      actionTaken: 'Mostrar cartão 5 minutos antes',
      tags: ['visual', 'transicao'],
      confidence: 4,
      sourceType: 'daily_log',
      sourceId: 'log-uuid-999',
    };
    const saved = makeLearning({
      id: 'learning-ai-1',
      category: 'communication',
      sourceType: 'daily_log',
      sourceId: 'log-uuid-999',
      title: suggestion.title,
      summary: suggestion.summary,
    });

    extractMock.mockResolvedValueOnce({
      suggestions: [suggestion],
      rateLimit: { limit: 5, remaining: 4, retryAfterSeconds: null },
    });
    createMock.mockResolvedValueOnce(saved);
    listMock
      .mockResolvedValueOnce(pageOf([]))
      .mockResolvedValueOnce(pageOf([saved]));

    renderPage();
    await screen.findByText('Nenhum aprendizado registrado');

    await user.click(screen.getByRole('button', { name: 'Sugerir a partir dos registros' }));

    await waitFor(() =>
      expect(extractMock).toHaveBeenCalledWith(
        'token-123',
        { childId: 'child-1', periodDays: 30 },
        expect.any(AbortSignal),
      ),
    );

    expect(await screen.findByText('Quadro visual antes das transições')).toBeInTheDocument();
    expect(screen.getByText('4 de 5 sugestões restantes nesta hora')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Salvar como aprendizado' }));

    await waitFor(() =>
      expect(createMock).toHaveBeenCalledWith(
        'token-123',
        expect.objectContaining({
          childId: 'child-1',
          category: 'communication',
          outcome: 'effective',
          title: 'Quadro visual antes das transições',
          sourceType: 'daily_log',
          sourceId: 'log-uuid-999',
        }),
      ),
    );
    expect(await screen.findByText('Quadro visual antes das transições')).toBeInTheDocument();
  });

  it('clamps back to page 1 when deleting the last item on page 2', async () => {
    const user = userEvent.setup();
    const page1Item = makeLearning({ id: 'l-p1', title: 'Aprendizado página 1' });
    const page2Item = makeLearning({ id: 'l-p2', title: 'Último da página 2' });

    listMock
      .mockResolvedValueOnce({ data: [page1Item], total: 21, page: 1, limit: 20 })
      .mockResolvedValueOnce({ data: [page2Item], total: 21, page: 2, limit: 20 })
      .mockResolvedValueOnce({ data: [], total: 20, page: 2, limit: 20 })
      .mockResolvedValueOnce({ data: [page1Item], total: 20, page: 1, limit: 20 });
    deleteMock.mockResolvedValueOnce(undefined);

    renderPage();
    expect(await screen.findByText('Aprendizado página 1')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Próxima' }));
    expect(await screen.findByText('Último da página 2')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Excluir' }));
    const deleteDialog = await screen.findByRole('dialog');
    await user.click(within(deleteDialog).getByRole('button', { name: 'Excluir' }));

    await waitFor(() => expect(deleteMock).toHaveBeenCalledWith('token-123', 'l-p2'));
    expect(await screen.findByText('Aprendizado página 1')).toBeInTheDocument();
    expect(listMock).toHaveBeenLastCalledWith(
      'token-123',
      expect.objectContaining({ page: 1, limit: 20 }),
      expect.any(AbortSignal),
    );
    expect(screen.queryByText('Nenhum aprendizado registrado')).not.toBeInTheDocument();
  });

  it('validates tag count (<= 20) and tag length (<= 50) inline before submit in LearningForm', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Abafador de ruído na entrada');

    await user.click(screen.getByRole('button', { name: 'Novo aprendizado' }));
    const dialog = await screen.findByRole('dialog');

    await user.type(within(dialog).getByLabelText(/Título/), 'Título válido');
    await user.type(within(dialog).getByLabelText(/Resumo/), 'Resumo válido');

    const tagsInput = within(dialog).getByLabelText(/Palavras-chave/);
    const twentyOneTags = Array.from({ length: 21 }, (_, i) => `t${i + 1}`).join(', ');
    await user.type(tagsInput, twentyOneTags);

    expect(await within(dialog).findByText('Use no máximo 20 palavras-chave.')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Salvar' }));
    expect(createMock).not.toHaveBeenCalled();

    await user.clear(tagsInput);
    await user.type(tagsInput, 'a'.repeat(51));
    expect(
      await within(dialog).findByText('Cada palavra-chave deve ter no máximo 50 caracteres.'),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Salvar' }));
    expect(createMock).not.toHaveBeenCalled();
  });

  it('handles AIRateLimitError cleanly when suggesting from logs', async () => {
    const user = userEvent.setup();
    extractMock.mockRejectedValueOnce(
      new AIRateLimitError({ limit: 5, remaining: 0, retryAfterSeconds: 45 }),
    );

    renderPage();
    await screen.findByText('Abafador de ruído na entrada');

    const suggestButton = screen.getByRole('button', { name: 'Sugerir a partir dos registros' });
    await user.click(suggestButton);

    expect(
      await screen.findByText(/Limite de sugestões atingido\. Tente de novo em \d+s\./),
    ).toBeInTheDocument();
    expect(suggestButton).toBeDisabled();
  });

  it('keeps form open with error alert on submit failure and resets all fields on edit -> create', async () => {
    const user = userEvent.setup();
    const existing = makeLearning({
      title: 'Título existente',
      summary: 'Resumo existente',
      context: 'Contexto existente',
      actionTaken: 'Ação existente',
      tags: ['tag1', 'tag2'],
      confidence: 5,
      status: 'archived',
    });
    listMock.mockResolvedValueOnce(pageOf([existing]));
    updateMock.mockRejectedValueOnce(new Error('save failed'));

    renderPage();
    await screen.findByText('Título existente');

    // Open Edit modal and submit a failing update
    await user.click(screen.getByRole('button', { name: 'Editar' }));
    const editDialog = await screen.findByRole('dialog');
    await user.click(within(editDialog).getByRole('button', { name: 'Salvar' }));

    expect(await within(editDialog).findByRole('alert')).toHaveTextContent(
      'Não foi possível salvar o aprendizado. Tente de novo.',
    );

    // Close Edit modal, then open Create modal — fields & error must be fully reset
    await user.click(within(editDialog).getByRole('button', { name: 'Cancelar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    await user.click(screen.getByRole('button', { name: 'Novo aprendizado' }));
    const createDialog = await screen.findByRole('dialog');

    expect(within(createDialog).queryByRole('alert')).not.toBeInTheDocument();
    expect(within(createDialog).getByLabelText(/Título/)).toHaveValue('');
    expect(within(createDialog).getByLabelText(/Resumo/)).toHaveValue('');
    expect(within(createDialog).getByLabelText(/Contexto/)).toHaveValue('');
    expect(within(createDialog).getByLabelText(/Ação tomada/)).toHaveValue('');
    expect(within(createDialog).getByLabelText(/Palavras-chave/)).toHaveValue('');
    expect(within(createDialog).getByLabelText(/Nível de confiança/)).toHaveValue('');
    expect(within(createDialog).queryByLabelText('Status')).not.toBeInTheDocument();
    expect(within(createDialog).getByRole('button', { name: 'Salvar' })).toBeDisabled();
  });
});
