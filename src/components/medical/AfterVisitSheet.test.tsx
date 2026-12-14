import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import i18n from '../../i18n';
import { ToastProvider } from '../../context/ToastContext';
import AfterVisitSheet from './AfterVisitSheet';

const api = vi.hoisted(() => ({
  appointmentApi: { update: vi.fn(), get: vi.fn() },
  appointmentPrepApi: { get: vi.fn(), updateQuestion: vi.fn() },
  medicationApi: { update: vi.fn() },
  reminderApi: { create: vi.fn() },
}));
const auth = vi.hoisted(() => ({ getToken: vi.fn(async () => 'tok') }));

vi.mock('../../services/api', () => api);
vi.mock('../../context/AuthContext', () => ({ useAuthContext: () => auth }));

const appointment = { id: 'a1', childId: 'c1', occurredAt: '2026-11-01T13:00:00.000Z', summary: 'Antes' };
const meds = [{ id: 'm1', name: 'Risperidona', dosage: '0,5 mg' }];

beforeAll(async () => {
  await i18n.changeLanguage('pt-BR');
});

beforeEach(() => {
  vi.clearAllMocks();
  api.appointmentPrepApi.get.mockResolvedValue({
    appointment,
    questions: [{ id: 'q1', childId: 'c1', appointmentId: 'a1', text: 'Pode aumentar?', answer: null, askedAt: null, position: 0, createdAt: '', updatedAt: '' }],
    summary: {},
  });
  api.appointmentApi.update.mockResolvedValue({});
  api.medicationApi.update.mockResolvedValue({});
  api.reminderApi.create.mockResolvedValue({});
  api.appointmentPrepApi.updateQuestion.mockResolvedValue({});
});

const renderSheet = (onSaved = vi.fn()) =>
  render(
    <ToastProvider>
      <AfterVisitSheet appointment={appointment} activeMeds={meds} onClose={vi.fn()} onSaved={onSaved} />
    </ToastProvider>,
  );

describe('AfterVisitSheet', () => {
  it('mostra o que será feito antes de salvar, e salva só o que foi confirmado', async () => {
    const onSaved = vi.fn();
    renderSheet(onSaved);
    await waitFor(() => expect(screen.getByText('Pode aumentar?')).toBeInTheDocument());

    fireEvent.change(document.querySelector('#after-visit-texto') as HTMLTextAreaElement, {
      target: { value: 'Retorno em 3 meses. Aumentar a risperidona para 1 mg.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Procurar pedidos no texto' }));

    expect(screen.getByText('O que eu encontrei')).toBeInTheDocument();
    expect(screen.getByText(/Marcar o retorno para/)).toBeInTheDocument();

    fireEvent.change(document.querySelector('#after-visit-dose-s1-medication') as HTMLInputElement, {
      target: { value: '1 mg' },
    });
    expect(screen.getByText('Trocar a dose de Risperidona para 1 mg')).toBeInTheDocument();

    const save = screen.getByRole('button', { name: 'Salvar' });
    await waitFor(() => expect(save).toBeEnabled());
    fireEvent.click(save);

    await waitFor(() => expect(screen.getByText('Pronto. Veja o que ficou salvo.')).toBeInTheDocument());
    expect(api.appointmentApi.update).toHaveBeenCalledWith('tok', 'a1', expect.objectContaining({
      summary: 'Antes\n\nRetorno em 3 meses. Aumentar a risperidona para 1 mg.',
      followUpDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
    }));
    expect(api.medicationApi.update).toHaveBeenCalledWith('tok', 'm1', { dosage: '1 mg' });
    // O retorno vai só para o follow-up: nada de lembrete duplicado.
    expect(api.reminderApi.create).not.toHaveBeenCalled();
    expect(onSaved).toHaveBeenCalled();
  });

  it('não troca a dose quando o campo ficou vazio', async () => {
    renderSheet();
    await waitFor(() => expect(screen.getByText('Pode aumentar?')).toBeInTheDocument());
    fireEvent.change(document.querySelector('#after-visit-texto') as HTMLTextAreaElement, {
      target: { value: 'Aumentar a risperidona para 1 mg.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Procurar pedidos no texto' }));
    const save = screen.getByRole('button', { name: 'Salvar' });
    await waitFor(() => expect(save).toBeEnabled());
    fireEvent.click(save);
    await waitFor(() => expect(api.appointmentApi.update).toHaveBeenCalled());
    expect(api.medicationApi.update).not.toHaveBeenCalled();
  });

  it('salva a resposta digitada para a pergunta da consulta', async () => {
    renderSheet();
    await waitFor(() => expect(screen.getByText('Pode aumentar?')).toBeInTheDocument());
    fireEvent.change(document.querySelector('#after-visit-resp-q1') as HTMLTextAreaElement, { target: { value: 'Sim, com cuidado' } });
    const save = screen.getByRole('button', { name: 'Salvar' });
    await waitFor(() => expect(save).toBeEnabled());
    fireEvent.click(save);
    await waitFor(() => expect(api.appointmentPrepApi.updateQuestion).toHaveBeenCalledWith('tok', 'a1', 'q1', { answer: 'Sim, com cuidado' }));
  });

  it('não deixa salvar um resumo novo quando o resumo antigo não carregou', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    api.appointmentApi.get.mockRejectedValue(new Error('offline'));
    const noSummary = { id: 'a1', childId: 'c1', occurredAt: appointment.occurredAt };
    render(
      <ToastProvider>
        <AfterVisitSheet appointment={noSummary} activeMeds={meds} onClose={vi.fn()} onSaved={vi.fn()} />
      </ToastProvider>,
    );
    await waitFor(() => expect(api.appointmentApi.get).toHaveBeenCalled());
    fireEvent.change(document.querySelector('#after-visit-texto') as HTMLTextAreaElement, {
      target: { value: 'Tudo certo.' },
    });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled());
    // Mesmo esperando, continua travado: salvar apagaria o resumo antigo.
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled();
  });

  it('libera salvar quando o resumo antigo carrega', async () => {
    api.appointmentApi.get.mockResolvedValue({ ...appointment, summary: 'Velho' });
    const noSummary = { id: 'a1', childId: 'c1', occurredAt: appointment.occurredAt };
    render(
      <ToastProvider>
        <AfterVisitSheet appointment={noSummary} activeMeds={meds} onClose={vi.fn()} onSaved={vi.fn()} />
      </ToastProvider>,
    );
    fireEvent.change(document.querySelector('#after-visit-texto') as HTMLTextAreaElement, {
      target: { value: 'Tudo certo.' },
    });
    const save = screen.getByRole('button', { name: 'Salvar' });
    await waitFor(() => expect(save).toBeEnabled());
    fireEvent.click(save);
    await waitFor(() => expect(api.appointmentApi.update).toHaveBeenCalledWith('tok', 'a1', expect.objectContaining({
      summary: 'Velho\n\nTudo certo.',
    })));
  });
});
