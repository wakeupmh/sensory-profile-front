import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { VisitSuggestion } from './afterVisit';

const api = vi.hoisted(() => ({
  appointmentApi: { update: vi.fn(), get: vi.fn() },
  appointmentPrepApi: { updateQuestion: vi.fn(), get: vi.fn() },
  medicationApi: { update: vi.fn() },
  reminderApi: { create: vi.fn() },
}));

vi.mock('../../services/api', () => api);

import { buildAfterVisitPlan, saveAfterVisit, reminderDueAt, type AfterVisitInput } from './afterVisitSave';

const base = (over: Partial<AfterVisitInput> = {}): AfterVisitInput => ({
  childId: 'c1',
  appointmentId: 'a1',
  noteText: '',
  existingSummary: null,
  suggestions: [],
  newDoses: {},
  answers: {},
  ...over,
});

const exam: VisitSuggestion = { id: 'e', kind: 'exam', text: 'Fazer hemograma', checked: true, date: '2026-12-21' };
const ret: VisitSuggestion = { id: 'r', kind: 'return', text: 'Retorno em 3 meses', checked: true, date: '2027-03-14' };
const med: VisitSuggestion = {
  id: 'm', kind: 'medication', text: 'Aumentar a risperidona para 1 mg', checked: true, date: null,
  medicationId: 'm1', medicationName: 'Risperidona', suggestedDose: '1 mg',
};

beforeEach(() => {
  vi.clearAllMocks();
  api.appointmentApi.update.mockResolvedValue({});
  api.reminderApi.create.mockResolvedValue({});
  api.medicationApi.update.mockResolvedValue({});
  api.appointmentPrepApi.updateQuestion.mockResolvedValue({});
});

describe('buildAfterVisitPlan', () => {
  it('acrescenta o texto ao resumo existente', () => {
    const plan = buildAfterVisitPlan(base({ noteText: '  Dormir melhor  ', existingSummary: 'Consulta inicial' }));
    expect(plan.summary).toBe('Consulta inicial\n\nDormir melhor');
  });

  it('não mexe no resumo quando o texto está vazio', () => {
    expect(buildAfterVisitPlan(base({ existingSummary: 'antigo' })).summary).toBeNull();
  });

  it('usa a data do retorno marcado como follow-up e cria lembrete para ele', () => {
    const plan = buildAfterVisitPlan(base({ suggestions: [ret] }));
    expect(plan.followUpDate).toBe('2027-03-14');
    expect(plan.reminders).toEqual([
      { title: 'Retorno em 3 meses', date: '2027-03-14', dueAt: reminderDueAt('2027-03-14'), kind: 'return' },
    ]);
  });

  it('deixa de fora o que foi desmarcado', () => {
    const plan = buildAfterVisitPlan(base({ suggestions: [{ ...exam, checked: false }] }));
    expect(plan.reminders).toEqual([]);
  });

  it('só troca a dose quando a família preencheu o campo', () => {
    expect(buildAfterVisitPlan(base({ suggestions: [med] })).medicationUpdates).toEqual([]);
    const plan = buildAfterVisitPlan(base({ suggestions: [med], newDoses: { m1: ' 1,5 mg ' } }));
    expect(plan.medicationUpdates).toEqual([{ medicationId: 'm1', medicationName: 'Risperidona', dosage: '1,5 mg' }]);
  });

  it('ignora respostas vazias', () => {
    const plan = buildAfterVisitPlan(base({ answers: { q1: 'Sim', q2: '   ' } }));
    expect(plan.answerUpdates).toEqual([{ questionId: 'q1', answer: 'Sim' }]);
  });
});

describe('saveAfterVisit', () => {
  it('chama cada API certa com o token e os dados do plano', async () => {
    const result = await saveAfterVisit('tok', base({
      noteText: 'Consulta de hoje',
      existingSummary: 'Antes',
      suggestions: [exam, ret, med],
      newDoses: { m1: '1 mg' },
      answers: { q1: 'Pode aumentar' },
    }));

    expect(api.appointmentApi.update).toHaveBeenCalledWith('tok', 'a1', {
      summary: 'Antes\n\nConsulta de hoje',
      followUpDate: '2027-03-14',
    });
    expect(api.reminderApi.create).toHaveBeenCalledTimes(2);
    expect(api.reminderApi.create).toHaveBeenCalledWith('tok', {
      childId: 'c1', title: 'Fazer hemograma', dueAt: reminderDueAt('2026-12-21'),
    });
    expect(api.medicationApi.update).toHaveBeenCalledWith('tok', 'm1', { dosage: '1 mg' });
    expect(api.appointmentPrepApi.updateQuestion).toHaveBeenCalledWith('tok', 'a1', 'q1', { answer: 'Pode aumentar' });

    expect(result).toEqual({
      summarySaved: true,
      followUpSaved: true,
      reminders: { created: 2, failed: 0 },
      medications: { updated: 1, failed: 0 },
      answers: { saved: 1, failed: 0 },
    });
  });

  it('não chama a consulta quando não há nada para ela', async () => {
    await saveAfterVisit('tok', base({ suggestions: [exam] }));
    expect(api.appointmentApi.update).not.toHaveBeenCalled();
    expect(api.reminderApi.create).toHaveBeenCalledTimes(1);
  });

  it('segue com os outros passos quando um falha e conta o que falhou', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    api.reminderApi.create.mockRejectedValueOnce(new Error('offline'));
    const result = await saveAfterVisit('tok', base({ suggestions: [exam, ret], answers: { q1: 'x' } }));
    expect(result.reminders).toEqual({ created: 1, failed: 1 });
    expect(result.answers.saved).toBe(1);
  });
});
