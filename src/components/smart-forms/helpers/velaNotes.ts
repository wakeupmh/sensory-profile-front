import type { TFunction } from 'i18next';
import type { AbcData, DailyLog, FoodData, SleepData, ToiletingData } from '../../../types/logs';
import type { Learning } from '../../../types/learnings';
import type { Medication } from '../../../types/medical';
import type { SmartFormField } from '../../../types/smartForms';

/** What a question is about, so Vela can offer what the family already noted. */
export type NoteTopic = 'sleep' | 'food' | 'crisis' | 'calming' | 'meds' | 'toileting';

const TOPIC_WORDS: Array<[NoteTopic, RegExp]> = [
  ['sleep', /(dorm|sono|sleep|acorda|cochil|\bnap\b|noite|night|bedtime)/i],
  ['food', /(aliment|comida|\bcome\b|comer|refei|seletiv|\bfood|\beat|meal|lanche|almo[cç]o|jantar|card[aá]pio)/i],
  ['crisis', /(crise|birra|agress|meltdown|tantrum|comportament|behaviou?r|desregul|irrita)/i],
  ['calming', /(acalm|\bcalm|regula|estrat[eé]gia|o que (ajuda|funciona)|what helps|sooth|conforto)/i],
  ['meds', /(medica|rem[eé]dio|medication|medicine)/i],
  ['toileting', /(banheiro|desfralde|fralda|xixi|toilet|potty|desfraldad)/i],
];

/** Topics a question touches, from its plain wording, original label and example. */
export function topicsFor(field: Pick<SmartFormField, 'label' | 'plainQuestion' | 'originalLabel' | 'example'>): NoteTopic[] {
  const text = [field.plainQuestion, field.label, field.originalLabel, field.example].filter(Boolean).join(' ');
  return TOPIC_WORDS.filter(([, re]) => re.test(text)).map(([topic]) => topic);
}

/** Free-text questions only: a note is text to drop into an answer. */
export function acceptsNotes(field: SmartFormField): boolean {
  return (field.type === 'text' || field.type === 'textarea') && (!field.audience || field.audience === 'caregiver');
}

export interface VelaNote {
  topic: NoteTopic;
  text: string;
}

export interface NoteSources {
  logs: DailyLog[];
  learnings: Learning[];
  medications: Medication[];
}

const toMinutes = (hhmm: string) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(hhmm);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
const toHHMM = (mins: number) => {
  const m = ((Math.round(mins) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};
function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}
/** Bedtimes after midnight count as late evening, so 23:30 and 00:30 average to midnight. */
const bedMinutes = (hhmm: string) => {
  const m = toMinutes(hhmm);
  return m == null ? null : m < 12 * 60 ? m + 1440 : m;
};

function topItems(lists: Array<string[] | undefined>, min = 2, max = 3): string[] {
  const count = new Map<string, { label: string; n: number }>();
  for (const list of lists) {
    for (const raw of new Set((list ?? []).map((s) => s.trim()).filter(Boolean))) {
      const key = raw.toLocaleLowerCase();
      const hit = count.get(key) ?? { label: raw, n: 0 };
      hit.n += 1;
      count.set(key, hit);
    }
  }
  return [...count.values()]
    .filter((c) => c.n >= min)
    .sort((a, b) => b.n - a.n)
    .slice(0, max)
    .map((c) => c.label);
}

const ofType = <T>(logs: DailyLog[], type: DailyLog['logType']) =>
  logs.filter((l) => l.logType === type).map((l) => l.data as T);

/** Short sentences from the last weeks of logs and what worked; only what has enough data to say. */
export function buildNotes(sources: NoteSources, t: TFunction): VelaNote[] {
  const notes: VelaNote[] = [];
  const { logs, learnings, medications } = sources;

  const sleep = ofType<SleepData>(logs, 'sleep');
  const beds = sleep.map((s) => (s.bedtime ? bedMinutes(s.bedtime) : null)).filter((m): m is number => m != null);
  const wakes = sleep.map((s) => (s.waketime ? toMinutes(s.waketime) : null)).filter((m): m is number => m != null);
  if (beds.length >= 2 && wakes.length >= 2) {
    const wakings = sleep.map((s) => s.wakings).filter((w): w is number => typeof w === 'number');
    const avg = wakings.length ? Math.round(wakings.reduce((a, b) => a + b, 0) / wakings.length) : 0;
    const base = t('formHelp.notes.sleep', { bed: toHHMM(median(beds)), wake: toHHMM(median(wakes)) });
    notes.push({ topic: 'sleep', text: avg > 0 ? `${base} ${t('formHelp.notes.wakings', { count: avg })}` : base });
  }

  const food = ofType<FoodData>(logs, 'food');
  const eats = topItems(food.map((f) => f.accepted));
  const refuses = topItems(food.map((f) => f.refused));
  if (eats.length) notes.push({ topic: 'food', text: t('formHelp.notes.eats', { items: eats.join(', ') }) });
  if (refuses.length) notes.push({ topic: 'food', text: t('formHelp.notes.refuses', { items: refuses.join(', ') }) });

  const abc = ofType<AbcData>(logs, 'abc');
  if (abc.length > 0) {
    notes.push({ topic: 'crisis', text: t('formHelp.notes.crises', { count: abc.length }) });
    const triggers = topItems(abc.map((a) => (a.antecedent ? [a.antecedent] : [])), 2, 2);
    if (triggers.length) notes.push({ topic: 'crisis', text: t('formHelp.notes.triggers', { items: triggers.join('; ') }) });
  }

  const worked = learnings
    .filter((l) => l.outcome === 'effective' && l.status === 'active')
    .sort((a, b) => b.appliedCount - a.appliedCount)
    .slice(0, 3)
    .map((l) => l.title.trim())
    .filter(Boolean);
  if (worked.length) {
    const text = t('formHelp.notes.worked', { items: worked.join('; ') });
    notes.push({ topic: 'calming', text }, { topic: 'crisis', text });
  }

  const meds = medications
    .filter((m) => m.active)
    .map((m) => [m.name, m.dosage, m.frequency ? `(${m.frequency})` : null].filter(Boolean).join(' '));
  if (meds.length) notes.push({ topic: 'meds', text: t('formHelp.notes.meds', { items: meds.join('; ') }) });

  const toilet = ofType<ToiletingData>(logs, 'toileting').filter((d) => typeof d.independent === 'boolean');
  if (toilet.length >= 3) {
    const alone = toilet.filter((d) => d.independent).length;
    notes.push({ topic: 'toileting', text: t('formHelp.notes.toileting', { alone, total: toilet.length }) });
  }

  return notes;
}

/** The notes that fit a question, without repeats. */
export function notesFor(field: SmartFormField, notes: VelaNote[]): string[] {
  if (!acceptsNotes(field)) return [];
  const topics = new Set(topicsFor(field));
  if (topics.size === 0) return [];
  return [...new Set(notes.filter((n) => topics.has(n.topic)).map((n) => n.text))].slice(0, 3);
}

/** Adds a note to whatever was already typed, as its own sentence. */
export function appendNote(current: string, note: string): string {
  const prev = current.trim();
  if (!prev) return note;
  if (prev.includes(note)) return prev;
  return /[.!?…]$/.test(prev) ? `${prev} ${note}` : `${prev}. ${note}`;
}

/** Where a pre-filled answer came from, in words: Vela's data, last time, or another person. */
export function prefillSource(meta: { prefillKey: string; sourceLabel: string }, t: TFunction): string {
  if (meta.prefillKey === 'form.helper') return t('formHelp.helper.source', { name: meta.sourceLabel });
  if (meta.prefillKey === 'form.previous') return meta.sourceLabel;
  return t('smartForms.simple.prefilledFrom', { source: meta.sourceLabel });
}

/** The bare source, for tags and asides: "Respondido por Ana", "Da última vez (…)", "Perfil da criança". */
export function shortSource(meta: { prefillKey: string; sourceLabel: string }, t: TFunction): string {
  return meta.prefillKey === 'form.helper' ? t('formHelp.helper.source', { name: meta.sourceLabel }) : meta.sourceLabel;
}
