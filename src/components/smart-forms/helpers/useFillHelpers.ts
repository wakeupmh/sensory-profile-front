import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuthContext } from '../../../context/AuthContext';
import {
  appointmentApi,
  appointmentPrepApi,
  learningApi,
  logApi,
  medicationApi,
  reminderApi,
  smartFormApi,
  smartFormPartApi,
} from '../../../services/api';
import type { MedicalAppointmentSummary } from '../../../types/medical';
import type {
  SmartFormAnswerValue,
  SmartFormField,
  SmartFormPart,
  SmartFormSchema,
  SmartFormSubmission,
} from '../../../types/smartForms';
import { buildNotes, notesFor, type VelaNote } from './velaNotes';
import { matchPrevious } from './previousAnswers';

const NOTES_WINDOW_DAYS = 30;
const PREVIOUS_CANDIDATES = 3;
/** Below this many shared questions, an older form is a different form. */
const MIN_MATCHES = 3;

export interface PreviousForm {
  title: string;
  completedAt: string | null;
  answers: Record<string, SmartFormAnswerValue>;
}

export interface AskedDoctor {
  appointmentId: string;
  questionId: string;
}

/** Everything the fill flow can offer beyond the form itself. Each part is optional and fails quietly. */
export interface FillHelpers {
  notesFor: (field: SmartFormField) => string[];
  previous: PreviousForm | null;
  nextAppointment: MedicalAppointmentSummary | null;
  asked: Record<string, AskedDoctor>;
  askDoctor: (field: SmartFormField, questionText: string) => Promise<void>;
  undoAskDoctor: (fieldId: string) => Promise<void>;
  parts: SmartFormPart[];
  createPart: (fieldIds: string[], recipientLabel: string) => Promise<string>;
  removePart: (id: string) => Promise<void>;
  remindLater: (title: string, dueAt: Date) => Promise<void>;
}

const askedKey = (submissionId: string) => `vela.smartForms.askedDoctor.${submissionId}`;

function readAsked(submissionId: string): Record<string, AskedDoctor> {
  try {
    const raw = localStorage.getItem(askedKey(submissionId));
    const parsed = raw ? (JSON.parse(raw) as unknown) : {};
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, AskedDoctor>) : {};
  } catch {
    return {};
  }
}

export function useFillHelpers(submission: SmartFormSubmission, schema: SmartFormSchema): FillHelpers {
  const { t } = useTranslation();
  const { getToken } = useAuthContext();
  const { id: submissionId, childId, templateId } = submission;
  const [notes, setNotes] = useState<VelaNote[]>([]);
  const [previous, setPrevious] = useState<PreviousForm | null>(null);
  const [nextAppointment, setNextAppointment] = useState<MedicalAppointmentSummary | null>(null);
  const [asked, setAsked] = useState<Record<string, AskedDoctor>>(() => readAsked(submissionId));
  const [parts, setParts] = useState<SmartFormPart[]>([]);

  // What the family already noted: logs of the last month, what worked, active medicines.
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    (async () => {
      const token = await getToken();
      const from = new Date(Date.now() - NOTES_WINDOW_DAYS * 86_400_000).toISOString();
      const [logs, learnings, medications] = await Promise.all([
        logApi.getLogs(token, { childId, from, page: 1, limit: 200 }, signal).then((p) => p.data ?? []).catch(() => []),
        learningApi
          .list(token, { childId, outcome: 'effective', status: 'active', page: 1, limit: 20 }, signal)
          .then((p) => p.data ?? [])
          .catch(() => []),
        medicationApi.list(token, { childId, active: true }, signal).catch(() => []),
      ]);
      if (!signal.aborted) setNotes(buildNotes({ logs, learnings, medications }, t));
    })();
    return () => controller.abort();
  }, [childId, getToken, t]);

  // The last similar form: same template first, else a recent one sharing enough questions.
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    (async () => {
      try {
        const token = await getToken();
        const done = (await smartFormApi.listSubmissions(token, { childId, status: 'completed' }, signal))
          .filter((s) => s.id !== submissionId)
          .sort((a, b) => (b.completedAt ?? b.updatedAt).localeCompare(a.completedAt ?? a.updatedAt));
        const ordered = [...done.filter((s) => s.templateId === templateId), ...done.filter((s) => s.templateId !== templateId)];
        for (const candidate of ordered.slice(0, PREVIOUS_CANDIDATES)) {
          const ctx = await smartFormApi.getSubmission(token, candidate.id, signal);
          if (!ctx.template.schemaJson) continue;
          const sameTemplate = candidate.templateId === templateId;
          const answers = matchPrevious(schema, {
            schema: ctx.template.schemaJson,
            answers: ctx.submission.answersJson ?? {},
            sameTemplate,
          });
          if (Object.keys(answers).length >= (sameTemplate ? 1 : MIN_MATCHES)) {
            if (!signal.aborted) setPrevious({ title: candidate.title, completedAt: candidate.completedAt, answers });
            return;
          }
        }
      } catch {
        /* no previous form: the flow works as before */
      }
    })();
    return () => controller.abort();
  }, [childId, submissionId, templateId, schema, getToken]);

  // The next appointment, where a "ask the doctor" question can go.
  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        const token = await getToken();
        const page = await appointmentApi.list(token, { childId, from: new Date().toISOString(), page: 1, limit: 20 }, controller.signal);
        const upcoming = (page.data ?? [])
          .filter((a) => new Date(a.occurredAt).getTime() > Date.now())
          .sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
        if (!controller.signal.aborted) setNextAppointment(upcoming[0] ?? null);
      } catch {
        /* without an appointment the button just does not show */
      }
    })();
    return () => controller.abort();
  }, [childId, getToken]);

  const loadParts = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const token = await getToken();
        const list = await smartFormPartApi.list(token, submissionId, signal);
        if (!signal?.aborted) setParts(list);
      } catch {
        /* the list is a convenience */
      }
    },
    [getToken, submissionId],
  );
  useEffect(() => {
    const controller = new AbortController();
    void loadParts(controller.signal);
    return () => controller.abort();
  }, [loadParts]);

  const persistAsked = useCallback(
    (next: Record<string, AskedDoctor>) => {
      setAsked(next);
      try {
        localStorage.setItem(askedKey(submissionId), JSON.stringify(next));
      } catch {
        /* storage is optional */
      }
    },
    [submissionId],
  );

  const askDoctor = useCallback(
    async (field: SmartFormField, questionText: string) => {
      if (!nextAppointment || asked[field.id]) return;
      const token = await getToken();
      const q = await appointmentPrepApi.addQuestion(token, nextAppointment.id, questionText);
      persistAsked({ ...asked, [field.id]: { appointmentId: nextAppointment.id, questionId: q.id } });
    },
    [nextAppointment, asked, getToken, persistAsked],
  );

  const undoAskDoctor = useCallback(
    async (fieldId: string) => {
      const hit = asked[fieldId];
      if (!hit) return;
      const rest = { ...asked };
      delete rest[fieldId];
      persistAsked(rest);
      try {
        const token = await getToken();
        await appointmentPrepApi.removeQuestion(token, hit.appointmentId, hit.questionId);
      } catch {
        persistAsked({ ...rest, [fieldId]: hit });
        throw new Error('undo failed');
      }
    },
    [asked, getToken, persistAsked],
  );

  const createPart = useCallback(
    async (fieldIds: string[], recipientLabel: string) => {
      const token = await getToken();
      const created = await smartFormPartApi.create(token, submissionId, { fieldIds, recipientLabel });
      await loadParts();
      return `${window.location.origin}/f/${created.token}`;
    },
    [getToken, submissionId, loadParts],
  );

  const removePart = useCallback(
    async (id: string) => {
      const token = await getToken();
      await smartFormPartApi.remove(token, submissionId, id);
      setParts((prev) => prev.filter((p) => p.id !== id));
    },
    [getToken, submissionId],
  );

  const remindLater = useCallback(
    async (title: string, dueAt: Date) => {
      const token = await getToken();
      await reminderApi.create(token, { childId, title, dueAt: dueAt.toISOString(), hasTime: true, notes: t('formHelp.pause.reminderNotes') });
    },
    [childId, getToken, t],
  );

  const notesForField = useCallback((field: SmartFormField) => notesFor(field, notes), [notes]);

  return useMemo(
    () => ({
      notesFor: notesForField,
      previous,
      nextAppointment,
      asked,
      askDoctor,
      undoAskDoctor,
      parts,
      createPart,
      removePart,
      remindLater,
    }),
    [notesForField, previous, nextAppointment, asked, askDoctor, undoAskDoctor, parts, createPart, removePart, remindLater],
  );
}
