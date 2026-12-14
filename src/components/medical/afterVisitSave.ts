import { appointmentApi, appointmentPrepApi, medicationApi, reminderApi } from '../../services/api';
import type { VisitSuggestion } from './afterVisit';

/** Hora padrão dos lembretes criados pela consulta (9h, horário local). */
const REMINDER_HOUR = 9;

export interface AfterVisitInput {
  childId: string;
  appointmentId: string;
  /** Texto digitado ou ditado pela família. Vazio = não mexe no resumo. */
  noteText: string;
  /** Resumo que já existe na consulta; o novo texto é acrescentado depois dele. */
  existingSummary: string | null;
  suggestions: VisitSuggestion[];
  /** medicationId → nova dose. Só entra quando a família preencheu. */
  newDoses: Record<string, string>;
  /** questionId → resposta. Só entra quando não está vazia. */
  answers: Record<string, string>;
}

export interface AfterVisitReminderPlan {
  title: string;
  /** YYYY-MM-DD, como o usuário escolheu. */
  date: string;
  dueAt: string;
  kind: VisitSuggestion['kind'];
}

export interface AfterVisitPlan {
  /** Texto final do resumo, ou null quando não há nada novo para salvar. */
  summary: string | null;
  /** Data do retorno marcada, ou null. */
  followUpDate: string | null;
  reminders: AfterVisitReminderPlan[];
  medicationUpdates: Array<{ medicationId: string; medicationName: string; dosage: string }>;
  answerUpdates: Array<{ questionId: string; answer: string }>;
}

export interface AfterVisitResult {
  summarySaved: boolean;
  followUpSaved: boolean;
  reminders: { created: number; failed: number };
  medications: { updated: number; failed: number };
  answers: { saved: number; failed: number };
}

/** Converte "YYYY-MM-DD" para ISO às 9h locais. */
export function reminderDueAt(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d, REMINDER_HOUR, 0).toISOString();
}

/** Monta o que será feito, sem chamar nenhuma API. A tela mostra este plano antes de salvar. */
export function buildAfterVisitPlan(input: AfterVisitInput): AfterVisitPlan {
  const checked = input.suggestions.filter((s) => s.checked);
  const note = input.noteText.trim();
  const existing = input.existingSummary?.trim() ?? '';
  const summary = note ? (existing ? `${existing}\n\n${note}` : note) : null;

  const returns = checked.filter((s) => s.kind === 'return' && s.date);
  const followUpDate = returns.length > 0 ? returns[0].date : null;

  // O retorno marcado na consulta já vira lembrete sozinho ("Retorno: …", a partir
  // da data de retorno); criar outro duplicaria na lista e no e-mail do dia.
  const reminders: AfterVisitReminderPlan[] = checked
    .filter((s) => s !== returns[0])
    .filter((s) => (s.kind === 'exam' || s.kind === 'return' || s.kind === 'other') && s.date && s.text.trim())
    .map((s) => ({ title: s.text.trim(), date: s.date as string, dueAt: reminderDueAt(s.date as string), kind: s.kind }));

  const medicationUpdates = checked
    .filter((s) => s.kind === 'medication' && s.medicationId && input.newDoses[s.medicationId]?.trim())
    .map((s) => ({
      medicationId: s.medicationId as string,
      medicationName: s.medicationName ?? '',
      dosage: input.newDoses[s.medicationId as string].trim(),
    }));

  const answerUpdates = Object.entries(input.answers)
    .map(([questionId, answer]) => ({ questionId, answer: answer.trim() }))
    .filter((a) => a.answer.length > 0);

  return { summary, followUpDate, reminders, medicationUpdates, answerUpdates };
}

/**
 * Executa o plano. Cada passo é independente: se um falha, os outros seguem,
 * e o resultado diz quantos deram certo.
 */
export async function saveAfterVisit(
  token: string | null,
  input: AfterVisitInput,
): Promise<AfterVisitResult> {
  const plan = buildAfterVisitPlan(input);
  const result: AfterVisitResult = {
    summarySaved: false,
    followUpSaved: false,
    reminders: { created: 0, failed: 0 },
    medications: { updated: 0, failed: 0 },
    answers: { saved: 0, failed: 0 },
  };

  if (plan.summary !== null || plan.followUpDate !== null) {
    try {
      await appointmentApi.update(token, input.appointmentId, {
        ...(plan.summary !== null ? { summary: plan.summary } : {}),
        ...(plan.followUpDate !== null ? { followUpDate: plan.followUpDate } : {}),
      });
      result.summarySaved = plan.summary !== null;
      result.followUpSaved = plan.followUpDate !== null;
    } catch (err) {
      console.error(err);
    }
  }

  for (const reminder of plan.reminders) {
    try {
      await reminderApi.create(token, { childId: input.childId, title: reminder.title, dueAt: reminder.dueAt });
      result.reminders.created += 1;
    } catch (err) {
      console.error(err);
      result.reminders.failed += 1;
    }
  }

  for (const change of plan.medicationUpdates) {
    try {
      await medicationApi.update(token, change.medicationId, { dosage: change.dosage });
      result.medications.updated += 1;
    } catch (err) {
      console.error(err);
      result.medications.failed += 1;
    }
  }

  for (const answer of plan.answerUpdates) {
    try {
      await appointmentPrepApi.updateQuestion(token, input.appointmentId, answer.questionId, { answer: answer.answer });
      result.answers.saved += 1;
    } catch (err) {
      console.error(err);
      result.answers.failed += 1;
    }
  }

  return result;
}
