/**
 * Pure helpers for the "Modo simples" Smart Form flow: one plain-language
 * question at a time, built from the compiler metadata on the template.
 */
import type {
  SmartFormAnswerValue,
  SmartFormField,
  SmartFormFieldWidget,
  SmartFormPrefillEntry,
  SmartFormScaleGroup,
  SmartFormSchema,
} from '../../types/smartForms';

export type SimpleStep =
  | { kind: 'intro' }
  | { kind: 'scaleIntro'; group: SmartFormScaleGroup }
  | { kind: 'question'; field: SmartFormField; sectionId: string; sectionTitle: string; questionIndex: number }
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
export const isOfficeOnly = (f: SmartFormField) => f.audience === 'office';
export const isForProfessional = (f: SmartFormField) => f.audience === 'professional';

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
    for (const field of section.fields ?? []) {
      totalOnPaper += 1;
      if (isOfficeOnly(field)) {
        professionalFields.push(field);
        continue;
      }
      if (isForProfessional(field)) {
        // Professional fields stay visible and clearly badged in the flow — never hidden.
        professionalFields.push(field);
      }
      const group = field.scaleGroupId ? groups.get(field.scaleGroupId) : undefined;
      if (group && !introducedGroups.has(group.id)) {
        introducedGroups.add(group.id);
        steps.push({ kind: 'scaleIntro', group });
      }
      steps.push({ kind: 'question', field, sectionId: section.id, sectionTitle: section.title, questionIndex });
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

/** Replaces the {crianca} / {Criança} token with the child's first name. */
export function personalize(text: string, childName: string, fallback: string): string {
  const first = childName.trim().split(/\s+/)[0] || fallback;
  return text.replace(/\{crian[cç]a\}/gi, first);
}

const normForCompare = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/**
 * Primary question text shown to the user: preserves the original paper wording
 * by default (`originalLabel || label`).
 */
export function questionText(field: SmartFormField, childName: string, fallback: string): string {
  return personalize(field.originalLabel || field.label, childName, fallback);
}

/**
 * Optional plain-language explanation shown BELOW the original paper question
 * as help — returns null when absent or redundant with the original wording.
 */
export function simpleHelpText(field: SmartFormField, childName: string, fallback: string): string | null {
  if (!field.plainQuestion) return null;
  const orig = questionText(field, childName, fallback);
  const help = personalize(field.plainQuestion, childName, fallback).trim();
  if (!help || normForCompare(help) === normForCompare(orig)) return null;
  return help;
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

/** Progress milestones (percent of caregiver questions answered) worth a cheer. */
export const MILESTONES = [25, 50, 75] as const;

/** The highest milestone crossed when progress goes from `before` to `after` answered, if any. */
export function crossedMilestone(before: number, after: number, total: number): number | null {
  if (total < 8 || after <= before) return null;
  const pct = (n: number) => (n / total) * 100;
  const hit = MILESTONES.filter((m) => pct(before) < m && pct(after) >= m);
  return hit.length ? hit[hit.length - 1] : null;
}

/** Text read aloud for a question: the original question, optional simple help, example and, for choices, options. */
export function spokenQuestion(
  question: string,
  example: string | null | undefined,
  options: string[],
  optionsIntro: string,
  simpleHelp?: string | null,
): string {
  const parts = [question];
  if (simpleHelp) parts.push(simpleHelp);
  if (example) parts.push(example.replace(/^Ex\.:\s*/i, ''));
  if (options.length) parts.push(`${optionsIntro} ${options.join('; ')}.`);
  return parts.join(' ');
}

/**
 * Whether a field can take a given reply widget. Mirrors the backend's check
 * (applyCompileChunk): a widget is only kept when it fits the field's type.
 */
const WIDGET_FITS: Record<SmartFormFieldWidget, (f: SmartFormField) => boolean> = {
  time: (f) => f.type === 'text',
  number: (f) => f.type === 'text',
  yesno: (f) => f.type === 'boolean' || (f.type === 'single_choice' && (f.options?.length ?? 0) === 2),
  tide: (f) => f.type === 'scale' || (f.type === 'single_choice' && Boolean(f.scaleGroupId)),
  date: (f) => f.type === 'date' || f.type === 'text',
  longtext: (f) => f.type === 'text' || f.type === 'textarea',
  chips: (f) => f.type === 'single_choice' || f.type === 'multi_choice',
};

/**
 * The reply widget to show for a field, or null for the default control.
 * Unknown widgets and widgets that don't fit the field's type fall back to null.
 */
export function pickWidget(field: SmartFormField): SmartFormFieldWidget | null {
  const w = field.widget;
  if (!w || !Object.prototype.hasOwnProperty.call(WIDGET_FITS, w)) return null;
  return WIDGET_FITS[w](field) ? w : null;
}

/** Whether a string is a calendar date in YYYY-MM-DD form. */
const isIsoDate = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

/** YYYY-MM-DD as DD/MM/YYYY for the transcript. */
export const dateLabel = (iso: string) => iso.split('-').reverse().join('/');

/** Human-readable label for an answer, used in the conversation transcript. */
export function answerLabel(
  field: SmartFormField,
  schema: SmartFormSchema,
  value: SmartFormAnswerValue | undefined,
  words: { yes: string; no: string; na: string; signed: string },
): string | null {
  if (!isAnswered(value)) return null;
  const widget = pickWidget(field);
  if (widget === 'number' && field.widgetUnit && typeof value !== 'boolean') return `${value} ${field.widgetUnit}`;
  if (widget === 'date' && isIsoDate(value)) return dateLabel(String(value));
  switch (field.type) {
    case 'single_choice':
      return choiceOptions(field, schema).find((o) => o.value === value)?.label ?? String(value);
    case 'multi_choice': {
      const opts = choiceOptions(field, schema);
      const picked = Array.isArray(value) ? value : [value];
      return picked.map((v) => opts.find((o) => o.value === v)?.label ?? String(v)).join(', ');
    }
    case 'boolean':
      return value === true ? words.yes : value === false ? words.no : words.na;
    case 'signature':
      return words.signed;
    case 'date':
      return isIsoDate(value) ? dateLabel(String(value)) : String(value);
    default:
      return String(value);
  }
}

/**
 * Where each block of the form starts in the flow (its scale explainer, if one
 * comes right before its first question), so the guide can open it. Empty
 * for single-block forms: there is nothing to transition between.
 */
export function sectionStarts(flow: SimpleFlow): Map<number, string> {
  const starts = new Map<number, string>();
  let prevSection: string | null = null;
  flow.steps.forEach((s, i) => {
    if (s.kind !== 'question') return;
    if (s.sectionId !== prevSection) {
      starts.set(flow.steps[i - 1]?.kind === 'scaleIntro' ? i - 1 : i, s.sectionId);
      prevSection = s.sectionId;
    }
  });
  return starts.size > 1 ? starts : new Map();
}

/** Whether step `i` is the last caregiver question of its block. */
export function endsSection(flow: SimpleFlow, i: number): boolean {
  const s = flow.steps[i];
  if (s?.kind !== 'question') return false;
  const next = flow.steps.slice(i + 1).find((x) => x.kind === 'question');
  return !next || (next.kind === 'question' && next.sectionId !== s.sectionId);
}

/**
 * Which end of the scale a block's answers lean to: "high" when most sit at
 * the frequent/intense end (levels 4–5), "low" when most are rare/mild (1–2).
 * Needs at least 3 rated answers; mixed answers give null.
 */
export function sectionTilt(
  schema: SmartFormSchema,
  sectionId: string,
  answers: Record<string, SmartFormAnswerValue>,
): 'high' | 'low' | null {
  const section = (schema.sections ?? []).find((s) => s.id === sectionId);
  if (!section) return null;
  const levels = (section.fields ?? []).flatMap((f) => {
    if (f.type !== 'single_choice' || !isAnswered(answers[f.id])) return [];
    const level = choiceOptions(f, schema).find((o) => o.value === answers[f.id])?.level;
    return level == null ? [] : [level];
  });
  if (levels.length < 3) return null;
  const share = (pred: (l: number) => boolean) => levels.filter(pred).length / levels.length;
  if (share((l) => l >= 4) >= 0.6) return 'high';
  if (share((l) => l <= 2) >= 0.6) return 'low';
  return null;
}
