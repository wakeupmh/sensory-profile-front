import type { CreateMedicationPayload } from '../../types/medical';
import type { PrescriptionMedication } from '../../types/prescription';
import { reminderDueAt } from './afterVisitSave';

/** Dias antes da validade em que o lembrete de renovação aparece. */
export const RENEWAL_LEAD_DAYS = 7;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const pad = (n: number) => String(n).padStart(2, '0');

function parseIsoDate(date: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function formatIsoDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Soma dias a uma data "YYYY-MM-DD" (calendário local, sem fuso). */
export function addDaysToIsoDate(date: string, days: number): string {
  const base = parseIsoDate(date);
  base.setDate(base.getDate() + days);
  return formatIsoDate(base);
}

/** Data de hoje em "YYYY-MM-DD", no calendário local. */
export function todayIsoDate(now: Date = new Date()): string {
  return formatIsoDate(now);
}

/** "YYYY-MM-DD" para exibição no idioma da tela (sem passar por fuso). */
export function formatIsoForDisplay(date: string, locale: string): string {
  return parseIsoDate(date).toLocaleDateString(locale);
}

export function isIsoDate(value: string | null | undefined): value is string {
  return typeof value === 'string' && ISO_DATE.test(value);
}

/** Dono do item revisado na tela: o que o usuário pode editar, mais o que vem da receita. */
export interface PrescriptionDraftItem {
  key: string;
  name: string;
  dosage: string;
  frequency: string;
  durationDays: number | null;
  instructions: string | null;
  checked: boolean;
}

export function toDraftItems(medications: PrescriptionMedication[]): PrescriptionDraftItem[] {
  return medications.map((m, index) => ({
    key: `rx-${index}`,
    name: m.name ?? '',
    dosage: m.dosage ?? '',
    frequency: m.frequency ?? '',
    durationDays: m.durationDays ?? null,
    instructions: m.instructions ?? null,
    checked: true,
  }));
}

/**
 * Converte um item revisado no payload de POST /api/medical/medications.
 * endDate só existe quando há data da receita e duração; sem isso, fica vazio.
 */
export function toMedicationPayload(
  item: PrescriptionDraftItem,
  childId: string,
  reading: { doctorName: string | null; prescriptionDate: string | null },
): CreateMedicationPayload {
  const startDate = isIsoDate(reading.prescriptionDate) ? reading.prescriptionDate : null;
  const endDate =
    startDate && item.durationDays != null && item.durationDays > 0
      ? addDaysToIsoDate(startDate, item.durationDays)
      : null;
  return {
    childId,
    name: item.name.trim(),
    dosage: item.dosage.trim() || null,
    frequency: item.frequency.trim() || null,
    prescribingDoctor: reading.doctorName?.trim() || null,
    startDate,
    endDate,
    notes: item.instructions?.trim() || null,
    active: true,
  };
}

/**
 * Quando lembrar da renovação: 7 dias antes da validade, ou no próprio dia da
 * validade quando ela está a menos de 7 dias. Null quando a validade já passou.
 */
export function renewalReminderDueAt(validUntil: string, now: Date = new Date()): string | null {
  const validDate = parseIsoDate(validUntil);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const daysLeft = Math.round((validDate.getTime() - today.getTime()) / 86_400_000);
  if (daysLeft < 0) return null;
  if (daysLeft < RENEWAL_LEAD_DAYS) return reminderDueAt(validUntil);
  return reminderDueAt(addDaysToIsoDate(validUntil, -RENEWAL_LEAD_DAYS));
}
