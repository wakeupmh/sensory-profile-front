import { describe, expect, it } from 'vitest';
import { addDaysToIsoDate, renewalReminderDueAt, toMedicationPayload } from './prescriptionPlan';
import { reminderDueAt } from './afterVisitSave';

const item = { key: 'k', name: ' Ritalina ', dosage: '', frequency: '2x', durationDays: 30, instructions: null, checked: true };

describe('prescriptionPlan', () => {
  it('soma dias no calendário, cruzando o mês', () => {
    expect(addDaysToIsoDate('2026-12-01', 30)).toBe('2026-12-31');
    expect(addDaysToIsoDate('2026-12-15', 20)).toBe('2027-01-04');
  });

  it('endDate só existe com data da receita e duração', () => {
    expect(toMedicationPayload(item, 'c1', { doctorName: null, prescriptionDate: '2026-12-01' }).endDate).toBe('2026-12-31');
    expect(toMedicationPayload(item, 'c1', { doctorName: null, prescriptionDate: null }).endDate).toBeNull();
    expect(toMedicationPayload({ ...item, durationDays: null }, 'c1', { doctorName: null, prescriptionDate: '2026-12-01' }).endDate).toBeNull();
  });

  it('nome é aparado e campos vazios viram null', () => {
    const payload = toMedicationPayload(item, 'c1', { doctorName: '  ', prescriptionDate: 'não é data' });
    expect(payload).toEqual({
      childId: 'c1',
      name: 'Ritalina',
      dosage: null,
      frequency: '2x',
      prescribingDoctor: null,
      startDate: null,
      endDate: null,
      notes: null,
      active: true,
    });
  });

  it('lembrete: 7 dias antes da validade, ou no dia da validade quando faltam menos de 7', () => {
    const now = new Date(2026, 11, 1, 10, 0);
    expect(renewalReminderDueAt('2027-01-31', now)).toBe(reminderDueAt('2027-01-24'));
    expect(renewalReminderDueAt('2026-12-05', now)).toBe(reminderDueAt('2026-12-05'));
    expect(renewalReminderDueAt('2026-11-30', now)).toBeNull();
  });
});
