/**
 * Pure helpers for the "Modo simples" Smart Form flow: one plain-language
 * question at a time, built from the compiler metadata on the template.
 */
import type {
  SmartFormAnswerValue,
  SmartFormField,
  SmartFormPrefillEntry,
  SmartFormScaleGroup,
  SmartFormSchema,
} from '../../types/smartForms';

export type SimpleStep =
  | { kind: 'intro' }
  | { kind: 'scaleIntro'; group: SmartFormScaleGroup }
  | { kind: 'question'; field: SmartFormField; sectionTitle: string; questionIndex: number }
  | { kind: 'review' };

export interface SimpleFlowStats {
  /** Every field printed on the paper. */
  totalOnPaper: number;
  /** Fields the caregiver is asked (excludes professional/office). */
  questionCount: number;
  /** Caregiver questions Vela already filled (to confirm). */
  prefilledCount: number;
  /** Fields left for the professional or office. */
  professionalCount: number;
  /** Caregiver questions still unanswered. */
  remainingCount: number;
  estimatedMinutes: number;
}

export interface SimpleFlow {
  steps: SimpleStep[];
  stats: SimpleFlowStats;
  professionalFields: SmartFormField[];
}

export function isAnswered(value: SmartFormAnswerValue | undefined): boolean {
  if (value === null || value === undefined || value === '') return false;
  if (Array.isArray(value)) return value.length > 0;
  return true;
}

export const isForCaregiver = (f: SmartFormField) => (f.audience ?? 'caregiver') === 'caregiver';

/** Seconds a typical caregiver needs per question type (used for the time estimate). */
const SECONDS_BY_TYPE: Record<SmartFormField['type'], number> = {
  single_choice: 7,
  boolean: 5,
  scale: 7,
  multi_choice: 15,
  date: 15,
  text: 25,
  textarea: 60,
  signature: 15,
};

export function buildSimpleFlow(
  schema: SmartFormSchema,
  answers: Record<string, SmartFormAnswerValue>,
  prefillMeta: Record<string, SmartFormPrefillEntry>,
): SimpleFlow {
  const groups = new Map((schema.scaleGroups ?? []).map((g) => [g.id, g]));
  const introducedGroups = new Set<string>();
  const steps: SimpleStep[] = [{ kind: 'intro' }];
  const professionalFields: SmartFormField[] = [];

  let totalOnPaper = 0;
  let questionIndex = 0;
  let prefilledCount = 0;
  let remainingCount = 0;
  let remainingSeconds = 0;

  for (const section of schema.sections ?? []) {
    for (const field of section.fields) {
      totalOnPaper += 1;
      if (!isForCaregiver(field)) {
        professionalFields.push(field);
        continue;
      }
      const group = field.scaleGroupId ? groups.get(field.scaleGroupId) : undefined;
      if (group && !introducedGroups.has(group.id)) {
        introducedGroups.add(group.id);
        steps.push({ kind: 'scaleIntro', group });
      }
      steps.push({ kind: 'question', field, sectionTitle: section.title, questionIndex });
      questionIndex += 1;
      if (prefillMeta[field.id]) prefilledCount += 1;
      if (!isAnswered(answers[field.id])) {
        remainingCount += 1;
        remainingSeconds += SECONDS_BY_TYPE[field.type] ?? 15;
      }
    }
  }
  steps.push({ kind: 'review' });

  return {
    steps,
    professionalFields,
    stats: {
      totalOnPaper,
      questionCount: questionIndex,
      prefilledCount,
      professionalCount: professionalFields.length,
      remainingCount,
      estimatedMinutes: Math.max(1, Math.round(remainingSeconds / 60)),
    },
  };
}

/** Whether the caregiver answered anything themselves (Vela's unconfirmed pre-fills don't count). */
export function hasStarted(
  flow: SimpleFlow,
  answers: Record<string, SmartFormAnswerValue>,
  prefillMeta: Record<string, SmartFormPrefillEntry>,
): boolean {
  return flow.steps.some(
    (s) =>
      s.kind === 'question' &&
      isAnswered(answers[s.field.id]) &&
      !(prefillMeta[s.field.id] && !prefillMeta[s.field.id].verified),
  );
}

/** First step that still needs the caregiver (unanswered or unconfirmed), else review. */
export function firstPendingStepIndex(
  flow: SimpleFlow,
  answers: Record<string, SmartFormAnswerValue>,
  prefillMeta: Record<string, SmartFormPrefillEntry>,
): number {
  if (!hasStarted(flow, answers, prefillMeta)) return 0;
  const idx = flow.steps.findIndex(
    (s) =>
      s.kind === 'question' &&
      (!isAnswered(answers[s.field.id]) || (prefillMeta[s.field.id] && !prefillMeta[s.field.id].verified)),
  );
  if (idx === -1) return flow.steps.length - 1;
  // Resuming at the first question of a block? Show that block's scale explainer first.
  const prev = flow.steps[idx - 1];
  if (prev?.kind === 'scaleIntro') {
    const groupStarted = flow.steps.some(
      (s) => s.kind === 'question' && s.field.scaleGroupId === prev.group.id && isAnswered(answers[s.field.id]),
    );
    if (!groupStarted) return idx - 1;
  }
  return idx;
}

/** Replaces the {crianca} token with the child's first name. */
export function personalize(text: string, childName: string, fallback: string): string {
  const first = childName.trim().split(/\s+/)[0] || fallback;
  return text.replace(/\{crianca\}/gi, first);
}

/** The best question text available for a field, personalized. */
export function questionText(field: SmartFormField, childName: string, fallback: string): string {
  return personalize(field.plainQuestion || field.label, childName, fallback);
}

/** Choice options for a field, with plain labels from its scale group when present. */
export function choiceOptions(
  field: SmartFormField,
  schema: SmartFormSchema,
): Array<{ value: string; label: string; hint?: string | null; original?: string; level?: number | null }> {
  const group = field.scaleGroupId ? schema.scaleGroups?.find((g) => g.id === field.scaleGroupId) : undefined;
  const plain = new Map(group?.options.map((o) => [o.value, o]) ?? []);
  return (field.options ?? []).map((o) => {
    const p = plain.get(o.value);
    return p && p.plainLabel !== o.label
      ? { value: o.value, label: p.plainLabel, hint: p.hint, original: o.label, level: p.level ?? null }
      : { value: o.value, label: o.label, hint: p?.hint ?? null, level: p?.level ?? null };
  });
}

/** Whether this template has compiler output worth using the simple flow for. */
export function hasCompiledFlow(schema: SmartFormSchema | null | undefined): boolean {
  if (!schema) return false;
  return schema.compile?.status === 'done';
}

/** Progress milestones (percent of caregiver questions answered) worth a cheer. */
export const MILESTONES = [25, 50, 75] as const;

/** The highest milestone crossed when progress goes from `before` to `after` answered, if any. */
export function crossedMilestone(before: number, after: number, total: number): number | null {
  if (total < 8 || after <= before) return null;
  const pct = (n: number) => (n / total) * 100;
  const hit = MILESTONES.filter((m) => pct(before) < m && pct(after) >= m);
  return hit.length ? hit[hit.length - 1] : null;
}

/** Text read aloud for a question: the question, its example and, for choices, the options. */
export function spokenQuestion(
  question: string,
  example: string | null | undefined,
  options: string[],
  optionsIntro: string,
): string {
  const parts = [question];
  if (example) parts.push(example.replace(/^Ex\.:\s*/i, ''));
  if (options.length) parts.push(`${optionsIntro} ${options.join('; ')}.`);
  return parts.join(' ');
}

/** Human-readable label for an answer, used in the conversation transcript. */
export function answerLabel(
  field: SmartFormField,
  schema: SmartFormSchema,
  value: SmartFormAnswerValue | undefined,
  words: { yes: string; no: string; na: string; signed: string },
): string | null {
  if (!isAnswered(value)) return null;
  switch (field.type) {
    case 'single_choice':
      return choiceOptions(field, schema).find((o) => o.value === value)?.label ?? String(value);
    case 'multi_choice': {
      const opts = choiceOptions(field, schema);
      return (value as string[]).map((v) => opts.find((o) => o.value === v)?.label ?? v).join(', ');
    }
    case 'boolean':
      return value === true ? words.yes : value === false ? words.no : words.na;
    case 'signature':
      return words.signed;
    case 'date': {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value));
      return m ? `${m[3]}/${m[2]}/${m[1]}` : String(value);
    }
    default:
      return String(value);
  }
}
