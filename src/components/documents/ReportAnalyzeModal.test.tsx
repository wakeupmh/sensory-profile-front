import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import i18n from '../../i18n';
import { ToastProvider } from '../../context/ToastContext';
import ReportAnalyzeModal from './ReportAnalyzeModal';
import {
  canAnalyzeDocument,
  inferDocumentSpecialty,
  specialtyToFilterKey,
  toDueAtIso,
  type ReportAnalysisResult,
} from '../../services/api/documents';
import type { DocumentRecord } from '../../types/documents';

const mocks = vi.hoisted(() => ({
  getToken: vi.fn(async () => 'tok-123'),
  analyze: vi.fn(),
  createGoal: vi.fn(),
  createMilestone: vi.fn(),
  createLearning: vi.fn(),
  createReminder: vi.fn(),
}));

vi.mock('../../context/AuthContext', () => ({
  useAuthContext: () => ({ getToken: mocks.getToken }),
}));

vi.mock('../../services/api/documents', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/api/documents')>();
  return {
    ...actual,
    documentApi: {
      ...actual.documentApi,
      analyze: mocks.analyze,
    },
  };
});

vi.mock('../../services/api', () => ({
  goalApi: { create: mocks.createGoal },
  milestoneApi: { create: mocks.createMilestone },
  learningApi: { create: mocks.createLearning },
  reminderApi: { create: mocks.createReminder },
}));

function makeDoc(overrides: Partial<DocumentRecord> = {}): DocumentRecord {
  return {
    id: 'doc-42',
    childId: 'child-1',
    title: 'Relatorio_Fono_2026.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 250_000,
    createdAt: '2026-10-10T12:00:00.000Z',
    updatedAt: '2026-10-10T12:00:00.000Z',
    ...overrides,
  };
}

function makeResult(overrides: Partial<ReportAnalysisResult> = {}): ReportAnalysisResult {
  return {
    summary: 'Lucas apresentou ótimos avanços na comunicação funcional neste quadrimestre.',
    specialty: 'fonoaudiologia',
    professionalName: 'Dra. Marina Silva',
    reportDate: '2026-10-08',
    nextReviewDate: '2027-02-08',
    highlights: [
      'Aumentou o uso de frases curtas com apoio visual.',
      'Responde melhor quando há transição avisada.',
    ],
    suggestedGoals: [
      {
        title: 'Pedir ajuda com duas palavras',
        domain: 'comunicacao',
        description: 'Praticar em casa e na terapia com pista visual.',
      },
    ],
    suggestedMilestones: [
      {
        title: 'Combina duas palavras espontaneamente',
        category: 'communication',
        status: 'achieved',
        notes: 'Observado em 4 sessões consecutivas.',
      },
    ],
    suggestedLearnings: [
      {
        title: 'Cartões visuais antes da transição',
        category: 'communication',
        description: 'Reduz frustração ao encerrar uma brincadeira.',
        outcome: 'effective',
      },
    ],
    suggestedReminder: {
      title: 'Nova devolutiva de fonoaudiologia',
      dueDate: '2027-02-08',
    },
    ...overrides,
  };
}

function renderModal(props: Partial<React.ComponentProps<typeof ReportAnalyzeModal>> = {}) {
  const onClose = props.onClose ?? vi.fn();
  const onApplied = props.onApplied ?? vi.fn();
  const onAnalyzed = props.onAnalyzed ?? vi.fn();
  return {
    onClose,
    onApplied,
    onAnalyzed,
    ...render(
      <ToastProvider>
        <ReportAnalyzeModal
          document={makeDoc()}
          childId="child-1"
          childName="Lucas Oliveira"
          onClose={onClose}
          onApplied={onApplied}
          onAnalyzed={onAnalyzed}
          {...props}
        />
      </ToastProvider>,
    ),
  };
}

beforeAll(async () => {
  await i18n.changeLanguage('pt-BR');
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.createGoal.mockResolvedValue({ id: 'g-1' });
  mocks.createMilestone.mockResolvedValue({ id: 'm-1' });
  mocks.createLearning.mockResolvedValue({ id: 'l-1' });
  mocks.createReminder.mockResolvedValue({ id: 'r-1' });
});

describe('document report helpers', () => {
  it('checks analyzable mime types and size limits accurately', () => {
    expect(canAnalyzeDocument({ mimeType: 'application/pdf', sizeBytes: 1000 })).toBe(true);
    expect(canAnalyzeDocument({ mimeType: 'image/jpeg', sizeBytes: 1000 })).toBe(true);
    expect(canAnalyzeDocument({ mimeType: 'image/png', sizeBytes: 1000 })).toBe(true);
    expect(canAnalyzeDocument({ mimeType: 'image/webp', sizeBytes: 1000 })).toBe(true);
    expect(canAnalyzeDocument({ mimeType: 'video/mp4', sizeBytes: 1000 })).toBe(false);
    expect(canAnalyzeDocument({ mimeType: 'application/pdf', sizeBytes: 5 * 1024 * 1024 })).toBe(false);
    expect(canAnalyzeDocument({ mimeType: 'image/png', sizeBytes: 4 * 1024 * 1024 })).toBe(false);
  });

  it('infers specialty from filename, description, and resourceType', () => {
    expect(inferDocumentSpecialty({ title: 'Devolutiva Fono.pdf' })).toBe('fonoaudiologia');
    expect(inferDocumentSpecialty({ title: 'Relatorio TO sensorial.pdf' })).toBe('terapia_ocupacional');
    expect(inferDocumentSpecialty({ title: 'Avaliacao Psicologia ABA.pdf' })).toBe('psicologia');
    expect(inferDocumentSpecialty({ title: 'Laudo Neuropediatria.pdf' })).toBe('neuropediatria');
    expect(inferDocumentSpecialty({ title: 'doc.pdf', resourceType: 'education_plan' })).toBe('escola');
    expect(inferDocumentSpecialty({ title: 'comprovante.pdf' })).toBe('outro');
  });

  it('groups auxiliary specialties into the "outro" filter chip', () => {
    expect(specialtyToFilterKey('fonoaudiologia')).toBe('fonoaudiologia');
    expect(specialtyToFilterKey('psicopedagogia')).toBe('outro');
    expect(specialtyToFilterKey('fisioterapia')).toBe('outro');
  });

  it('converts YYYY-MM-DD reminder dates to midday UTC ISO datetimes', () => {
    expect(toDueAtIso('2027-02-08')).toBe('2027-02-08T12:00:00.000Z');
  });
});

describe('ReportAnalyzeModal', () => {
  it('shows the calm analyzing state while waiting for the API', () => {
    mocks.analyze.mockReturnValue(new Promise(() => {}));
    renderModal();
    expect(screen.getByText(/Lendo o relatório de Lucas com calma/)).toBeInTheDocument();
  });

  it('renders summary, highlights, and saves all checked suggestions with exact API payloads', async () => {
    mocks.analyze.mockResolvedValue(makeResult());
    const { onApplied, onClose, onAnalyzed } = renderModal();

    expect(await screen.findByText(/Lucas apresentou ótimos avanços/)).toBeInTheDocument();
    expect(screen.getByText('Dra. Marina Silva')).toBeInTheDocument();
    expect(screen.getByText('Aumentou o uso de frases curtas com apoio visual.')).toBeInTheDocument();
    expect(onAnalyzed).toHaveBeenCalledWith('doc-42', expect.objectContaining({ specialty: 'fonoaudiologia' }));

    await userEvent.click(screen.getByRole('button', { name: 'Atualizar perfil de Lucas (4)' }));

    await waitFor(() => {
      expect(mocks.createGoal).toHaveBeenCalledWith('tok-123', {
        childId: 'child-1',
        title: 'Pedir ajuda com duas palavras',
        domain: 'comunicacao',
        description: 'Praticar em casa e na terapia com pista visual.',
      });
      expect(mocks.createMilestone).toHaveBeenCalledWith('tok-123', {
        childId: 'child-1',
        title: 'Combina duas palavras espontaneamente',
        category: 'communication',
        status: 'achieved',
        notes: 'Observado em 4 sessões consecutivas.',
      });
      expect(mocks.createLearning).toHaveBeenCalledWith('tok-123', {
        childId: 'child-1',
        title: 'Cartões visuais antes da transição',
        category: 'communication',
        summary: 'Reduz frustração ao encerrar uma brincadeira.',
        outcome: 'effective',
        sourceType: 'ai_extracted',
        sourceId: 'doc-42',
      });
      expect(mocks.createReminder).toHaveBeenCalledWith('tok-123', {
        childId: 'child-1',
        title: 'Nova devolutiva de fonoaudiologia',
        dueAt: '2027-02-08T12:00:00.000Z',
      });
    });

    expect(onApplied).toHaveBeenCalledWith('doc-42', expect.any(Object), 4);
    expect(onClose).toHaveBeenCalled();
  });

  it('respects unchecked suggestion cards and updates the CTA count', async () => {
    mocks.analyze.mockResolvedValue(makeResult());
    renderModal();

    const learningCheckbox = await screen.findByLabelText(/Cartões visuais antes da transição/);
    await userEvent.click(learningCheckbox);

    expect(screen.getByRole('button', { name: 'Atualizar perfil de Lucas (3)' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Atualizar perfil de Lucas (3)' }));

    await waitFor(() => {
      expect(mocks.createGoal).toHaveBeenCalledTimes(1);
      expect(mocks.createMilestone).toHaveBeenCalledTimes(1);
      expect(mocks.createReminder).toHaveBeenCalledTimes(1);
      expect(mocks.createLearning).not.toHaveBeenCalled();
    });
  });

  it('handles partial errors gracefully and retries only the failed item', async () => {
    mocks.analyze.mockResolvedValue(makeResult());
    mocks.createLearning.mockRejectedValueOnce(new Error('network blip'));
    const { onClose, onApplied } = renderModal();

    await userEvent.click(await screen.findByRole('button', { name: 'Atualizar perfil de Lucas (4)' }));

    expect(await screen.findByText(/Salvamos 3 item\(ns\), mas 1 não pôde ser salvo/)).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    expect(onApplied).toHaveBeenCalledWith('doc-42', expect.any(Object), 3);

    // Retry saves only the remaining failed learning item
    mocks.createLearning.mockResolvedValueOnce({ id: 'l-1' });
    await userEvent.click(screen.getByRole('button', { name: 'Atualizar perfil de Lucas (1)' }));

    await waitFor(() => {
      expect(mocks.createGoal).toHaveBeenCalledTimes(1);
      expect(mocks.createMilestone).toHaveBeenCalledTimes(1);
      expect(mocks.createReminder).toHaveBeenCalledTimes(1);
      expect(mocks.createLearning).toHaveBeenCalledTimes(2);
      expect(onClose).toHaveBeenCalled();
    });
  });

  it('shows a warm friendly message for 429 rate-limit errors and allows retrying', async () => {
    mocks.analyze.mockRejectedValueOnce({ status: 429 });
    renderModal();

    expect(await screen.findByText(/Muitas leituras seguidas/)).toBeInTheDocument();

    mocks.analyze.mockResolvedValueOnce(makeResult({
      suggestedGoals: [],
      suggestedMilestones: [],
      suggestedLearnings: [],
      suggestedReminder: null,
    }));
    await userEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));

    expect(await screen.findByText(/Resumo pronto! Não encontramos novas metas/)).toBeInTheDocument();
  });

  it('falls back to learning title as summary when learning description is empty', async () => {
    mocks.analyze.mockResolvedValue(
      makeResult({
        suggestedGoals: [],
        suggestedMilestones: [],
        suggestedReminder: null,
        suggestedLearnings: [
          {
            title: 'Fones abafadores no recreio',
            category: 'sensory',
            description: '   ',
            outcome: 'effective',
          },
        ],
      }),
    );
    renderModal();

    await userEvent.click(await screen.findByRole('button', { name: 'Atualizar perfil de Lucas (1)' }));

    await waitFor(() => {
      expect(mocks.createLearning).toHaveBeenCalledWith('tok-123', {
        childId: 'child-1',
        title: 'Fones abafadores no recreio',
        category: 'sensory',
        summary: 'Fones abafadores no recreio',
        outcome: 'effective',
        sourceType: 'ai_extracted',
        sourceId: 'doc-42',
      });
    });
  });
});
