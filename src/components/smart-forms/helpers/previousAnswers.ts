import type {
  SmartFormAnswerValue,
  SmartFormField,
  SmartFormPrefillEntry,
  SmartFormSchema,
} from '../../../types/smartForms';
import { choiceOptions, isAnswered } from '../simpleFlow';

/** Same question on two forms: same words once accents, case, punctuation and the child token are gone. */
export function normalizeQuestion(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\{crianca\}/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function fieldsOf(schema: SmartFormSchema): SmartFormField[] {
  return (schema.sections ?? []).flatMap((s) => s.fields ?? []);
}

/**
 * Fields worth copying from last time: what the family wrote about the child.
 * Not signatures, today's date, office boxes, standardized instrument items
 * (those are a new measurement), or what Vela fills fresh from the profile.
 */
function copyable(field: SmartFormField): boolean {
  if (field.type === 'signature') return false;
  if (field.autoValue) return false;
  if (field.audience && field.audience !== 'caregiver') return false;
  if (field.instrumentRef) return false;
  if (field.velaPrefillKey) return false;
  return true;
}

/** A copied value must still be a valid answer on the new form. */
function fits(field: SmartFormField, schema: SmartFormSchema, value: SmartFormAnswerValue): boolean {
  if (!isAnswered(value)) return false;
  if (field.type === 'single_choice') return choiceOptions(field, schema).some((o) => o.value === value);
  if (field.type === 'multi_choice') {
    const allowed = new Set(choiceOptions(field, schema).map((o) => o.value));
    return Array.isArray(value) && value.every((v) => allowed.has(String(v)));
  }
  if (field.type === 'scale') {
    const n = Number(value);
    return Number.isFinite(n) && n >= (field.scaleMin ?? 1) && n <= (field.scaleMax ?? 5);
  }
  return true;
}

/**
 * Answers from a previous form mapped onto the current one: by field id when
 * it is the same template, by the question's words otherwise.
 */
export function matchPrevious(
  current: SmartFormSchema,
  previous: { schema: SmartFormSchema; answers: Record<string, SmartFormAnswerValue>; sameTemplate: boolean },
): Record<string, SmartFormAnswerValue> {
  const out: Record<string, SmartFormAnswerValue> = {};
  const byWords = new Map<string, string>();
  if (!previous.sameTemplate) {
    for (const f of fieldsOf(previous.schema)) {
      const key = normalizeQuestion(f.plainQuestion || f.label);
      if (key && !byWords.has(key)) byWords.set(key, f.id);
    }
  }
  for (const field of fieldsOf(current)) {
    if (!copyable(field)) continue;
    const sourceId = previous.sameTemplate ? field.id : byWords.get(normalizeQuestion(field.plainQuestion || field.label));
    if (!sourceId) continue;
    const value = previous.answers[sourceId];
    if (value !== undefined && fits(field, current, value)) out[field.id] = value;
  }
  return out;
}

/**
 * Fills the blanks with last time's answers, each marked to confirm with one
 * tap ("Está certo"), the same way Vela's own prefill works.
 */
export function applyPrevious(
  answers: Record<string, SmartFormAnswerValue>,
  meta: Record<string, SmartFormPrefillEntry>,
  previous: Record<string, SmartFormAnswerValue>,
  sourceLabel: string,
): { answers: Record<string, SmartFormAnswerValue>; meta: Record<string, SmartFormPrefillEntry>; count: number } {
  const nextAnswers = { ...answers };
  const nextMeta = { ...meta };
  let count = 0;
  for (const [id, value] of Object.entries(previous)) {
    if (isAnswered(nextAnswers[id])) continue;
    nextAnswers[id] = value;
    nextMeta[id] = { prefillKey: 'form.previous', sourceLabel, verified: false };
    count += 1;
  }
  return { answers: nextAnswers, meta: nextMeta, count };
}

const same = (a: SmartFormAnswerValue, b: SmartFormAnswerValue) =>
  Array.isArray(a) && Array.isArray(b)
    ? a.length === b.length && [...a].map(String).sort().join('\u0000') === [...b].map(String).sort().join('\u0000')
    : String(a) === String(b);

/** "12 iguais, 3 mudaram": confirmed copies against what was there last time. */
export function compareWithPrevious(
  answers: Record<string, SmartFormAnswerValue>,
  meta: Record<string, SmartFormPrefillEntry>,
  previous: Record<string, SmartFormAnswerValue>,
): { same: number; changed: number } {
  let s = 0;
  let c = 0;
  for (const [id, value] of Object.entries(previous)) {
    const m = meta[id];
    if (!m || m.prefillKey !== 'form.previous' || !m.verified) continue;
    if (!isAnswered(answers[id])) continue;
    if (same(answers[id], value)) s += 1;
    else c += 1;
  }
  return { same: s, changed: c };
}
