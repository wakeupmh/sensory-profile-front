import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import i18n from '../../i18n';
import AppointmentPrepView, { goalProgressText } from './AppointmentPrepView';
import { upcomingFromShared } from './SharedUpcomingPrepLinks';
import type { AppointmentPrep, AppointmentQuestion } from '../../types/appointmentPrep';

const q = (over: Partial<AppointmentQuestion> = {}): AppointmentQuestion => ({
  id: 'q1', childId: 'c1', appointmentId: 'a1', text: 'Ajustar a dose?', answer: null, askedAt: null,
  position: 0, createdAt: '2026-12-10T10:00:00Z', updatedAt: '2026-12-10T10:00:00Z', ...over,
});

const prep = (over: Partial<AppointmentPrep['summary']> = {}, questions = [q()]): AppointmentPrep => ({
  appointment: { id: 'a1', childId: 'c1', doctorName: 'Dra. Ana', specialty: 'Neuro', clinicName: null, occurredAt: '2026-12-15T13:00:00Z' },
  questions,
  summary: {
    period: { from: '2026-11-01T00:00:00Z', to: '2026-12-13T00:00:00Z', basis: 'previous_appointment' },
    previousAppointment: { id: 'p', occurredAt: '2026-11-01T12:00:00Z', doctorName: 'Dra. Ana', specialty: 'Neuro', summary: 'Iniciou melatonina' },
    logs: { totalCount: 15, byType: { sleep: 12, mood: 3 } },
    goals: [{ id: 'g', title: 'Pedir ajuda', measure: 'support', unit: null, baselineValue: 0, targetValue: 4, startValue: 1, latestValue: 3, entriesInPeriod: 2 }],
    medications: { active: [{ id: 'm', name: 'Melatonina', dosage: '1mg', frequency: null }], changes: [{ id: 'm2', name: 'Risperidona', dosage: null, change: 'stopped', date: '2026-12-01' }] },
    therapy: { sessionCount: 6, byType: { ot: 6 } },
    notableEvents: [{ kind: 'assessment', date: '2026-12-05T00:00:00Z', label: 'spm2' }],
    ...over,
  },
});

describe('AppointmentPrepView', () => {
  it('família: adiciona, marca como perguntada e remove com confirmação', async () => {
    await i18n.changeLanguage('pt-BR');
    const onAdd = vi.fn().mockResolvedValue(undefined);
    const onToggleAsked = vi.fn().mockResolvedValue(undefined);
    const onRemove = vi.fn().mockResolvedValue(undefined);
    render(<AppointmentPrepView prep={prep()} editable onAdd={onAdd} onToggleAsked={onToggleAsked} onRemove={onRemove} />);

    fireEvent.change(screen.getByLabelText('Nova pergunta'), { target: { value: '  Dormir tarde? ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar' }));
    await waitFor(() => expect(onAdd).toHaveBeenCalledWith('Dormir tarde?'));

    fireEvent.click(screen.getByRole('checkbox'));
    expect(onToggleAsked).toHaveBeenCalledWith(expect.objectContaining({ id: 'q1' }));

    fireEvent.click(screen.getByRole('button', { name: 'Remover a pergunta: Ajustar a dose?' }));
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Remover' }));
    expect(onRemove).toHaveBeenCalledWith(expect.objectContaining({ id: 'q1' }));
  });

  it('mostra o resumo do período reaproveitado', async () => {
    await i18n.changeLanguage('pt-BR');
    render(<AppointmentPrepView prep={prep()} editable={false} />);
    expect(screen.getByText(/Desde a consulta anterior/)).toBeInTheDocument();
    expect(screen.getByText('Iniciou melatonina')).toBeInTheDocument();
    expect(screen.getByText(/de muita ajuda para pouca ajuda/)).toBeInTheDocument();
    expect(screen.getByText(/Parou Risperidona/)).toBeInTheDocument();
    expect(screen.getByText('6 sessões no período')).toBeInTheDocument();
  });

  it('profissional: só leitura, e os blocos não concedidos (null) somem', async () => {
    await i18n.changeLanguage('pt-BR');
    render(<AppointmentPrepView prep={prep({ logs: null, goals: null, therapy: null })} editable={false} />);
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Nova pergunta')).not.toBeInTheDocument();
    expect(screen.queryByText('Registros')).not.toBeInTheDocument();
    expect(screen.queryByText('Metas')).not.toBeInTheDocument();
    expect(screen.queryByText('Terapias')).not.toBeInTheDocument();
    expect(screen.getByText('Medicamentos')).toBeInTheDocument();
    expect(screen.getByText('Ajustar a dose?')).toBeInTheDocument();
  });

  it('tem os textos em en-US', async () => {
    await i18n.changeLanguage('en-US');
    render(<AppointmentPrepView prep={prep({}, [])} editable />);
    expect(screen.getByRole('heading', { name: 'Prepare for the appointment' })).toBeInTheDocument();
    expect(screen.getByText(/You can keep adding/)).toBeInTheDocument();
    await i18n.changeLanguage('pt-BR');
  });
});

describe('goalProgressText', () => {
  const t = i18n.t.bind(i18n) as unknown as (k: string, o?: Record<string, unknown>) => string;
  it('medida numérica usa a unidade, e sem registros diz isso', async () => {
    await i18n.changeLanguage('pt-BR');
    const g = { id: 'g', title: 'x', measure: 'number' as const, unit: 'palavras', baselineValue: 2, targetValue: 10, startValue: null, latestValue: 5, entriesInPeriod: 1 };
    expect(goalProgressText(g, t)).toBe('de 2 palavras para 5 palavras (1 registro no período)');
    expect(goalProgressText({ ...g, latestValue: null }, t)).toBe('sem registros de progresso');
  });
});

describe('upcomingFromShared', () => {
  it('lê upcomingAppointments da rota compartilhada e só guarda as futuras, em ordem', () => {
    const now = Date.parse('2026-12-13T00:00:00Z');
    const out = upcomingFromShared({
      upcomingAppointments: [
        { id: 'past', occurredAt: '2026-12-01T10:00:00Z', doctorName: 'A', specialty: null },
        { id: 'later', occurredAt: '2026-12-20T10:00:00Z', doctorName: null, specialty: 'Fono' },
        { id: 'soon', occurredAt: '2026-12-14T10:00:00Z', doctorName: 'Dra. Ana', specialty: 'Neuro' },
      ],
    }, now);
    expect(out.map((a) => a.id)).toEqual(['soon', 'later']);
    expect(out[0].who).toBe('Dra. Ana · Neuro');
    expect(upcomingFromShared(undefined, now)).toEqual([]);
  });
});

// ─── Page wiring ──────────────────────────────────────────────────────

const apiMocks = vi.hoisted(() => ({
  get: vi.fn(),
  addQuestion: vi.fn(),
  updateQuestion: vi.fn(),
  removeQuestion: vi.fn(),
  getAppointmentPrep: vi.fn(),
  list: vi.fn(),
}));

vi.mock('../../context/AuthContext', () => ({
  useAuthContext: () => ({ getToken: async () => 't', isLoaded: true, session: { user: { id: 'u' } } }),
}));

vi.mock('../../services/api', () => ({
  appointmentPrepApi: {
    get: apiMocks.get,
    addQuestion: apiMocks.addQuestion,
    updateQuestion: apiMocks.updateQuestion,
    removeQuestion: apiMocks.removeQuestion,
  },
  sharedChildrenApi: { getAppointmentPrep: apiMocks.getAppointmentPrep },
  appointmentApi: { list: apiMocks.list },
}));

import AppointmentPrepPage from '../../pages/AppointmentPrepPage';
import UpcomingConsultPrompt from './UpcomingConsultPrompt';

describe('AppointmentPrepPage', () => {
  it('família: carrega pela rota própria e grava a pergunta nova', async () => {
    await i18n.changeLanguage('pt-BR');
    apiMocks.get.mockResolvedValue(prep({}, []));
    apiMocks.addQuestion.mockResolvedValue(q({ id: 'q9', text: 'Nova?' }));
    render(
      <MemoryRouter initialEntries={['/medical/appointments/a1/prep']}>
        <Routes><Route path="/medical/appointments/:appointmentId/prep" element={<AppointmentPrepPage />} /></Routes>
      </MemoryRouter>,
    );
    await screen.findByText('Perguntas para levar');
    expect(apiMocks.get).toHaveBeenCalledWith('t', 'a1', expect.anything());
    fireEvent.change(screen.getByLabelText('Nova pergunta'), { target: { value: 'Nova?' } });
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar' }));
    expect(await screen.findByText('Nova?')).toBeInTheDocument();
    expect(apiMocks.addQuestion).toHaveBeenCalledWith('t', 'a1', 'Nova?');
  });

  it('profissional: usa a rota compartilhada e é só leitura', async () => {
    apiMocks.getAppointmentPrep.mockResolvedValue(prep());
    render(
      <MemoryRouter initialEntries={['/shared/children/c1/appointments/a1/prep']}>
        <Routes><Route path="/shared/children/:childId/appointments/:appointmentId/prep" element={<AppointmentPrepPage shared />} /></Routes>
      </MemoryRouter>,
    );
    await screen.findByText('Ajustar a dose?');
    expect(apiMocks.getAppointmentPrep).toHaveBeenCalledWith('t', 'c1', 'a1', expect.anything());
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('mostra erro quando não tem acesso', async () => {
    apiMocks.get.mockRejectedValue(new Error('404'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <MemoryRouter initialEntries={['/medical/appointments/zz/prep']}>
        <Routes><Route path="/medical/appointments/:appointmentId/prep" element={<AppointmentPrepPage />} /></Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível abrir');
  });
});

describe('UpcomingConsultPrompt', () => {
  it('pede só as consultas dos próximos 3 dias e liga ao preparo', async () => {
    apiMocks.list.mockResolvedValue({ data: [{ id: 'a1', childId: 'c1', doctorName: 'Dra. Ana', specialty: null, clinicName: null, occurredAt: '2026-12-15T13:00:00Z', summary: null, followUpDate: null, createdAt: '' }], total: 1, page: 1, limit: 5 });
    render(<MemoryRouter><UpcomingConsultPrompt childNames={{ c1: 'Bia' }} /></MemoryRouter>);
    const link = await screen.findByRole('link', { name: /Preparar consulta/ });
    expect(link).toHaveAttribute('href', '/medical/appointments/a1/prep');
    expect(screen.getByText(/Bia/)).toBeInTheDocument();
    const params = apiMocks.list.mock.calls[0][1];
    const span = Date.parse(params.to) - Date.parse(params.from);
    expect(span).toBe(3 * 24 * 60 * 60 * 1000);
  });

  it('sem consulta próxima não mostra nada', async () => {
    apiMocks.list.mockResolvedValue({ data: [], total: 0, page: 1, limit: 5 });
    const { container } = render(<MemoryRouter><UpcomingConsultPrompt /></MemoryRouter>);
    await waitFor(() => expect(apiMocks.list).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });
});
