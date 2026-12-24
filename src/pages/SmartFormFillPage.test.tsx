import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ToastProvider } from '../context/ToastContext';
import SmartFormFillPage from './SmartFormFillPage';
import type { SmartFormSubmissionContext } from '../types/smartForms';

const api = vi.hoisted(() => ({
  smartFormApi: {
    getSubmission: vi.fn(),
    updateSubmission: vi.fn(async () => ({})),
    completeSubmission: vi.fn(async () => ({})),
    listSubmissions: vi.fn(async () => []),
    retryFailedPages: vi.fn(async () => ({ id: 'tpl-1', status: 'ready' })),
    getTemplate: vi.fn(async () => ({ id: 'tpl-1', status: 'ready' })),
  },
  smartFormPartApi: { list: vi.fn(async () => []), create: vi.fn(), remove: vi.fn() },
  documentApi: { createUploadUrl: vi.fn(), uploadToPresignedUrl: vi.fn() },
  appointmentApi: { list: vi.fn(async () => ({ data: [] })) },
  appointmentPrepApi: { addQuestion: vi.fn(), removeQuestion: vi.fn() },
  learningApi: { list: vi.fn(async () => ({ data: [] })) },
  logApi: { getLogs: vi.fn(async () => ({ data: [] })) },
  medicationApi: { list: vi.fn(async () => []) },
  reminderApi: { create: vi.fn() },
}));

const toastSpy = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
  info: vi.fn(),
}));
vi.mock('../context/ToastContext', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../context/ToastContext')>();
  return { ...actual, useToast: () => toastSpy };
});
vi.mock('../services/api', () => api);
// One stable getToken: a new function per render would reload the submission on every render.
const auth = vi.hoisted(() => ({ getToken: async () => 'token' }));
vi.mock('../context/AuthContext', () => ({ useAuthContext: () => auth }));
vi.mock('../hooks/useDomainPage', () => ({ useDomainPage: () => ({ children: [] }) }));
vi.mock('../components/smart-forms/PrintNudgeModal', () => ({ default: () => null }));

/** A form the compiler never reached: no compile state, no plain questions, no scale groups. */
const uncompiled = {
  formTitle: 'Formulário antigo',
  sections: [
    {
      id: 'geral',
      title: 'Geral',
      fields: [
        { id: 'q1', label: 'Nome da criança', type: 'text' },
        { id: 'q2', label: 'Campo da escola', type: 'text', audience: 'professional' },
      ],
    },
  ],
};

function context(schemaJson: unknown): SmartFormSubmissionContext {
  return {
    submission: {
      id: 'sub-1',
      templateId: 'tpl-1',
      childId: 'child-1',
      title: 'Formulário antigo',
      status: 'draft',
      answersJson: {},
      prefillMetaJson: {},
      layoutOverridesJson: {},
      currentStep: 0,
      updatedAt: '2026-01-01T00:00:00Z',
      completedAt: null,
    },
    template: { id: 'tpl-1', schemaJson, sourceMime: 'application/pdf' },
    pageDownloadUrls: [],
    sourceDownloadUrl: null,
  } as unknown as SmartFormSubmissionContext;
}

function renderPage() {
  return render(
    <ToastProvider>
      <MemoryRouter initialEntries={['/forms/fill/sub-1']}>
        <Routes>
          <Route path="/forms/fill/:submissionId" element={<SmartFormFillPage />} />
          <Route path="/forms" element={<p>lista</p>} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>,
  );
}

describe('SmartFormFillPage', () => {
  beforeEach(() => {
    localStorage.clear();
    api.smartFormApi.getSubmission.mockResolvedValue(context(uncompiled));
  });

  it('always fills the form as a conversation, with no mode switcher, even when the form is not compiled', async () => {
    renderPage();
    expect(await screen.findByRole('log', { name: 'Conversa com a Vela' })).toBeInTheDocument();
    expect(screen.queryByRole('radiogroup')).toBeNull();
    expect(screen.getByText(/Eu sou a Vela/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Pedir para alguém responder' })).toBeInTheDocument();
  });

  it('uses the printed labels for the questions of a form without compiler output', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Vamos lá!' }));
    expect(await screen.findByText('Nome da criança')).toBeInTheDocument();
  });

  it('pauses back to the forms list', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Pausar' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Sair sem lembrete' }));
    expect(await screen.findByText('lista')).toBeInTheDocument();
  });

  it('flushes pending debounced autosave when clicking the top back button and warns on beforeunload', async () => {
    api.smartFormApi.updateSubmission.mockClear();
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Vamos lá!' }));
    const input = await screen.findByRole('textbox');
    fireEvent.change(input, { target: { value: 'Léo' } });
    fireEvent.submit(input.closest('form')!);

    const unloadEvent = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(unloadEvent);
    expect(unloadEvent.defaultPrevented).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: /Voltar/i }));
    expect(await screen.findByText('lista')).toBeInTheDocument();
    expect(api.smartFormApi.updateSubmission).toHaveBeenCalledWith(
      'token',
      'sub-1',
      expect.objectContaining({ answersJson: expect.objectContaining({ q1: 'Léo' }) }),
    );
  });

  it('flushes pending answers before retrying, keeps edits typed while waiting, and reports remaining failed pages instead of false success', async () => {
    api.smartFormApi.updateSubmission.mockClear();
    api.smartFormApi.retryFailedPages.mockClear();
    toastSpy.success.mockClear();
    toastSpy.error.mockClear();

    const twoCaregiverFields = {
      formTitle: 'Formulário antigo',
      sections: [
        {
          id: 'geral',
          title: 'Geral',
          fields: [
            { id: 'q1', label: 'Nome da criança', type: 'text' },
            { id: 'q2', label: 'Observações da família', type: 'text' },
          ],
        },
      ],
      failedPages: [{ page: 3, reason: 'parse_error' }],
    };

    const withFailed = context(twoCaregiverFields);
    const stillFailed = context(twoCaregiverFields);

    api.smartFormApi.getSubmission.mockResolvedValueOnce(withFailed).mockResolvedValueOnce(stillFailed);

    let resolveRetry!: (value: { id: string; status: string }) => void;
    api.smartFormApi.retryFailedPages.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveRetry = resolve;
        }),
    );

    renderPage();
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/página\(s\) 3/i);

    // Start answering q1 so a debounced autosave is pending before clicking retry.
    fireEvent.click(await screen.findByRole('button', { name: 'Vamos lá!' }));
    const input = await screen.findByRole('textbox');
    fireEvent.change(input, { target: { value: 'Léo' } });
    fireEvent.submit(input.closest('form')!);

    const retryBtn = screen.getByRole('button', { name: /Ler de novo páginas com falha/i });
    fireEvent.click(retryBtn);

    await waitFor(() => {
      expect(api.smartFormApi.updateSubmission).toHaveBeenCalledWith(
        'token',
        'sub-1',
        expect.objectContaining({ answersJson: expect.objectContaining({ q1: 'Léo' }) }),
      );
      expect(api.smartFormApi.retryFailedPages).toHaveBeenCalledWith('token', 'tpl-1');
    });

    // While retry is waiting, user answers q2 locally; server still returns empty answersJson.
    const nextInput = await screen.findByRole('textbox');
    fireEvent.change(nextInput, { target: { value: 'Digitado na espera' } });
    fireEvent.submit(nextInput.closest('form')!);

    resolveRetry({ id: 'tpl-1', status: 'ready' });

    // Must warn that page 3 still failed (not show false success).
    await waitFor(() => {
      expect(toastSpy.error).toHaveBeenCalledWith(expect.stringMatching(/Ainda não foi possível ler a\(s\) página\(s\) 3/i));
    });
    expect(toastSpy.success).not.toHaveBeenCalled();
    // Answer typed while waiting must still be visible in the conversation transcript (not wiped).
    expect(screen.getByText('Digitado na espera')).toBeInTheDocument();
  });

  it('shows success toast only when failedPages becomes empty after retry', async () => {
    toastSpy.success.mockClear();
    toastSpy.error.mockClear();
    api.smartFormApi.retryFailedPages.mockReset();
    api.smartFormApi.retryFailedPages.mockResolvedValue({ id: 'tpl-1', status: 'ready' });
    api.smartFormApi.getSubmission
      .mockResolvedValueOnce(
        context({
          ...uncompiled,
          failedPages: [{ page: 3, reason: 'parse_error' }],
        }),
      )
      .mockResolvedValueOnce(context(uncompiled));

    renderPage();
    const retryBtn = await screen.findByRole('button', { name: /Ler de novo páginas com falha/i });
    fireEvent.click(retryBtn);

    await waitFor(() => {
      expect(toastSpy.success).toHaveBeenCalledWith(expect.stringMatching(/Releitura das páginas com falha concluída/i));
    });
    expect(toastSpy.error).not.toHaveBeenCalled();
  });
});
