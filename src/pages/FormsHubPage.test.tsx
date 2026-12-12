import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { ToastProvider } from '../context/ToastContext';
import type { SmartFormSubmission, SmartFormTemplate } from '../types/smartForms';

const listSubmissionsMock = vi.fn();
const listTemplatesMock = vi.fn();
const createSubmissionMock = vi.fn();
const deleteSubmissionMock = vi.fn();
const navigateMock = vi.fn();

const mockChildrenState = {
  children: [{ id: 'child-1', name: 'Lucas' }],
  childrenLoaded: true,
  childrenError: null as string | null,
  reloadChildren: vi.fn(),
  selectedChildId: 'child-1',
  setSelectedChildId: vi.fn(),
  effectiveChildId: 'child-1',
  getTokenRef: { current: async () => 'token-123' },
};

vi.mock('react-router-dom', async (importOriginal) => {
  const real = await importOriginal<typeof import('react-router-dom')>();
  return {
    ...real,
    useNavigate: () => navigateMock,
  };
});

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

vi.mock('../services/api', async (importOriginal) => {
  const real = await importOriginal<typeof import('../services/api')>();
  return {
    ...real,
    smartFormApi: {
      ...real.smartFormApi,
      listSubmissions: (...args: unknown[]) => listSubmissionsMock(...args),
      listTemplates: (...args: unknown[]) => listTemplatesMock(...args),
      createSubmission: (...args: unknown[]) => createSubmissionMock(...args),
      deleteSubmission: (...args: unknown[]) => deleteSubmissionMock(...args),
    },
  };
});

import FormsHubPage from './FormsHubPage';

function makeSubmission(overrides: Partial<SmartFormSubmission> = {}): SmartFormSubmission {
  return {
    id: 'sub-1',
    templateId: 'tpl-1',
    childId: 'child-1',
    userId: 'user-1',
    authorUserId: null,
    title: 'Anamnese Escolar 2026',
    answersJson: { q1: 'Lucas' },
    prefillMetaJson: {},
    layoutOverridesJson: {},
    currentStep: 0,
    status: 'draft',
    completedAt: null,
    createdAt: '2026-12-10T10:00:00.000Z',
    updatedAt: '2026-12-11T10:00:00.000Z',
    ...overrides,
  };
}

function makeTemplate(overrides: Partial<SmartFormTemplate> = {}): SmartFormTemplate {
  return {
    id: 'tpl-1',
    userId: 'user-1',
    title: 'PEI Escola Modelo',
    sourceFilename: 'pei.pdf',
    sourceMime: 'application/pdf',
    pageCount: 3,
    parsedPagesCount: 3,
    parsingStartedAt: null,
    schemaJson: { sections: [] },
    hasAcroform: false,
    status: 'ready',
    errorMessage: null,
    createdAt: '2026-12-10T10:00:00.000Z',
    updatedAt: '2026-12-10T10:00:00.000Z',
    ...overrides,
  };
}

function renderHub() {
  return render(
    <MemoryRouter>
      <ToastProvider>
        <FormsHubPage />
      </ToastProvider>
    </MemoryRouter>,
  );
}

describe('FormsHubPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listSubmissionsMock.mockResolvedValue([
      makeSubmission({ id: 'sub-1', title: 'Anamnese Escolar 2026', status: 'draft' }),
      makeSubmission({ id: 'sub-2', title: 'Triagem Fono', status: 'completed' }),
    ]);
    listTemplatesMock.mockResolvedValue([makeTemplate()]);
  });

  it('renders custom submissions, built-in Vela forms, and filters drafts vs completed', async () => {
    const user = userEvent.setup();
    renderHub();

    await waitFor(() => {
      expect(screen.getByText('Anamnese Escolar 2026')).toBeInTheDocument();
      expect(screen.getByText('Triagem Fono')).toBeInTheDocument();
    });

    const tabs = screen.getAllByRole('tab');
    await user.click(tabs[1]); // drafts
    expect(screen.getByText('Anamnese Escolar 2026')).toBeInTheDocument();
    expect(screen.queryByText('Triagem Fono')).not.toBeInTheDocument();

    await user.click(tabs[2]); // completed
    expect(screen.getByText('Triagem Fono')).toBeInTheDocument();
    expect(screen.queryByText('Anamnese Escolar 2026')).not.toBeInTheDocument();

    await user.click(tabs[3]); // reusable templates
    expect(screen.getByText('PEI Escola Modelo')).toBeInTheDocument();
  });

  it('starts a new submission from a reusable template', async () => {
    const user = userEvent.setup();
    createSubmissionMock.mockResolvedValueOnce(makeSubmission({ id: 'sub-99' }));
    renderHub();

    await waitFor(() => expect(screen.getByText('Anamnese Escolar 2026')).toBeInTheDocument());
    const tabs = screen.getAllByRole('tab');
    await user.click(tabs[3]);

    await user.click(screen.getByRole('button', { name: /useTemplate|Usar este modelo|Fill for/i }));
    await waitFor(() => {
      expect(createSubmissionMock).toHaveBeenCalledWith('token-123', {
        templateId: 'tpl-1',
        childId: 'child-1',
        title: 'PEI Escola Modelo',
      });
      expect(navigateMock).toHaveBeenCalledWith('/forms/sub-99');
    });
  });

  it('deletes a submission after confirmation', async () => {
    const user = userEvent.setup();
    deleteSubmissionMock.mockResolvedValueOnce(undefined);
    renderHub();

    await waitFor(() => expect(screen.getByText('Anamnese Escolar 2026')).toBeInTheDocument());
    const deleteButtons = screen.getAllByRole('button', { name: /Anamnese Escolar 2026/i });
    await user.click(deleteButtons[deleteButtons.length - 1]);

    await user.click(screen.getByRole('button', { name: /confirmDelete|Excluir|Delete/i }));
    await waitFor(() => {
      expect(deleteSubmissionMock).toHaveBeenCalledWith('token-123', 'sub-1');
    });
  });
});
