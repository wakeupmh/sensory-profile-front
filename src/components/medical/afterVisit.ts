// Leitura do texto que a família anota depois da consulta. Função pura: não
// salva nada. Devolve sugestões que a família confere (e pode editar) antes
// de salvar. Não entende o texto de verdade: procura palavras conhecidas.

export type VisitSuggestionKind = 'exam' | 'return' | 'medication' | 'other';

export interface VisitSuggestion {
  id: string;
  kind: VisitSuggestionKind;
  /** Texto editável. Vira o título do lembrete quando a sugestão gera um. */
  text: string;
  checked: boolean;
  /** YYYY-MM-DD (data local). Retorno: a data calculada. Exame e outro: quando lembrar. */
  date: string | null;
  medicationId?: string;
  medicationName?: string;
  /** Dose citada no texto ("1 mg"). Só sugestão: nunca vira alteração sozinha. */
  suggestedDose?: string;
}

export interface ActiveMedicationRef {
  id: string;
  name: string;
}

const EXAM_TERMS = [
  'exame', 'exames', 'hemograma', 'eletroencefalograma', 'eeg', 'ressonancia',
  'tomografia', 'ultrassom', 'audiometria', 'raio x', 'colesterol', 'tsh', 'ferritina',
];

const MEDICATION_VERBS = [
  'aumentar', 'aumenta', 'aumentou', 'aumente',
  'diminuir', 'diminui', 'diminuiu', 'diminua',
  'reduzir', 'reduz', 'reduziu', 'reduza',
  'trocar', 'troca', 'trocou', 'troque',
  'suspender', 'suspende', 'suspendeu', 'suspenda',
  'comecar', 'comeca', 'comecou', 'comece',
  'iniciar', 'inicia', 'iniciou', 'inicie',
];

const MODAL_RE = /\b(precisa|precisamos|precisar|preciso|tem que|tem de|deve|devem|devemos)\b/;
const RETURN_RE = /\b(retorno|voltar|volta|voltar a)\b/;
const MEDICATION_VERB_RE = new RegExp(`\\b(${MEDICATION_VERBS.join('|')})\\b`);
const EXAM_RE = new RegExp(`\\b(${EXAM_TERMS.join('|')})\\b`);
const DOSE_RE = /(\d+(?:[.,]\d+)?)\s*(mg|ml|mcg)\b/;
const DURATION_RE = /(\d{1,3}|um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|quinze|vinte)\s*(dias?|semanas?|mes|meses|anos?)\b/;
const DATE_RE = /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/;

const NUMBER_WORDS: Record<string, number> = {
  um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7,
  oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, quinze: 15, vinte: 20,
};

const MAX_TITLE = 255;
/** Data padrão para exame e "outro": uma semana a partir de hoje. */
const DEFAULT_REMINDER_DAYS = 7;

/** Minúsculas e sem acento, para casar palavras ("três" = "tres", "exame" = "Exame"). */
export function normalizeForMatch(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/** YYYY-MM-DD no fuso local (sem passar por UTC, que muda o dia). */
export function toLocalISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addUnits(base: Date, amount: number, unit: string): Date {
  const next = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  if (unit.startsWith('dia')) {
    next.setDate(next.getDate() + amount);
  } else if (unit.startsWith('semana')) {
    next.setDate(next.getDate() + amount * 7);
  } else if (unit.startsWith('mes')) {
    const day = next.getDate();
    next.setDate(1);
    next.setMonth(next.getMonth() + amount);
    const lastDay = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
    next.setDate(Math.min(day, lastDay));
  } else {
    next.setFullYear(next.getFullYear() + amount);
  }
  return next;
}

function parseAmount(raw: string): number | null {
  if (/^\d+$/.test(raw)) return Number(raw);
  return NUMBER_WORDS[raw] ?? null;
}

/** "em 3 meses" → hoje + 3 meses. Null quando não há prazo no trecho. */
export function returnDateFromDuration(normalizedSentence: string, today: Date): string | null {
  const match = DURATION_RE.exec(normalizedSentence);
  if (!match) return null;
  const amount = parseAmount(match[1]);
  if (amount === null || amount <= 0) return null;
  return toLocalISODate(addUnits(today, amount, match[2]));
}

/** "dia 10/03" → 10 de março; sem ano, usa o próximo que não está no passado. */
function dateFromDayMonth(sentence: string, today: Date): string | null {
  const match = DATE_RE.exec(sentence);
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]) - 1;
  if (day < 1 || day > 31 || month < 0 || month > 11) return null;
  let year = match[3] ? Number(match[3]) : today.getFullYear();
  if (year < 100) year += 2000;
  let candidate = new Date(year, month, day);
  if (!match[3] && candidate < new Date(today.getFullYear(), today.getMonth(), today.getDate())) {
    candidate = new Date(year + 1, month, day);
  }
  return toLocalISODate(candidate);
}

function splitSentences(text: string): string[] {
  // O ponto só separa quando não está entre dígitos (1.5 mg fica inteiro).
  return text
    .split(/(?<!\d)\.|\.(?!\d)|[!?;\n]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

function clampTitle(text: string): string {
  return text.length > MAX_TITLE ? `${text.slice(0, MAX_TITLE - 1)}…` : text;
}

/**
 * Sugere, a partir do texto livre da consulta, o que vale agendar ou anotar:
 * exames, retorno (com data), troca de remédio (com dose citada) e o resto
 * que fala de "precisa/tem que/deve".
 */
export function parseVisitNotes(
  text: string,
  activeMeds: ReadonlyArray<ActiveMedicationRef>,
  today: Date = new Date(),
  /** Dia da consulta: "retorno em 3 meses" conta a partir dele, não de quando a família escreve. */
  visitDate: Date = today,
): VisitSuggestion[] {
  const suggestions: VisitSuggestion[] = [];
  const defaultReminderDate = toLocalISODate(addUnits(today, DEFAULT_REMINDER_DAYS, 'dias'));
  const medsByLength = [...activeMeds].sort((a, b) => b.name.length - a.name.length);

  splitSentences(text).forEach((sentence, index) => {
    const norm = normalizeForMatch(sentence);
    const base = { id: `s${index}`, checked: true };
    let produced = false;

    if (RETURN_RE.test(norm)) {
      const date = dateFromDayMonth(sentence, today) ?? returnDateFromDuration(norm, visitDate);
      if (date) {
        suggestions.push({ ...base, id: `s${index}-return`, kind: 'return', text: clampTitle(sentence), date });
        produced = true;
      }
    }

    if (MEDICATION_VERB_RE.test(norm)) {
      const med = medsByLength.find((m) => {
        const name = normalizeForMatch(m.name).trim();
        return name.length > 0 && new RegExp(`\\b${escapeRegExp(name)}\\b`).test(norm);
      });
      if (med) {
        const doseMatch = DOSE_RE.exec(sentence);
        suggestions.push({
          ...base,
          id: `s${index}-medication`,
          kind: 'medication',
          text: clampTitle(sentence),
          date: null,
          medicationId: med.id,
          medicationName: med.name,
          suggestedDose: doseMatch ? `${doseMatch[1]} ${doseMatch[2]}` : undefined,
        });
        produced = true;
      }
    }

    if (!produced && EXAM_RE.test(norm)) {
      suggestions.push({
        ...base,
        id: `s${index}-exam`,
        kind: 'exam',
        text: clampTitle(sentence),
        date: returnDateFromDuration(norm, today) ?? defaultReminderDate,
      });
      produced = true;
    }

    if (!produced && (MODAL_RE.test(norm) || MEDICATION_VERB_RE.test(norm) || RETURN_RE.test(norm))) {
      suggestions.push({
        ...base,
        id: `s${index}-other`,
        kind: 'other',
        text: clampTitle(sentence),
        date: returnDateFromDuration(norm, today) ?? defaultReminderDate,
      });
    }
  });

  return suggestions;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
