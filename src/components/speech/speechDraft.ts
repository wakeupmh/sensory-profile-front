import { toReminderWhen } from '../../utils/reminderDate';
import type { ChildData } from '../../services/api';
import type { CreateLogPayload, LogData } from '../../types/logs';
import type { CreateReminderPayload } from '../../types/reminders';
import type { SortedItem, SortedSpeech } from '../../types/speech';
import type { KnownMedicine } from './doses';

export type DraftStatus = 'idle' | 'saved' | 'queued' | 'error';

/** Um item na tela: o que foi entendido, para quem, e se a pessoa quer guardar. */
export interface Draft {
  /** Também é a chave de idempotência: tentar de novo não duplica o registro. */
  id: string;
  item: SortedItem;
  childId: string;
  on: boolean;
  status: DraftStatus;
  /** Só numa dose: os remédios cadastrados que combinam, um por criança. */
  medicines?: KnownMedicine[];
  /** A hora com que a dose foi enviada: tentar de novo não cria outra. */
  givenAt?: string;
}

const newId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const wordsOf = (s: string) => fold(s).split(/[^\p{L}\p{N}]+/u);

/**
 * De qual criança é este trecho? A última citada pelo nome até o fim dele
 * ("A Lia dormiu mal e não comeu. O Theo riu."); sem nome, a escolhida.
 */
export function childFor(speech: string, quote: string, children: ChildData[], fallback: string): string {
  if (children.length < 2) return fallback;
  const text = speech.replace(/\s+/g, ' ');
  const at = text.indexOf(quote);
  const heard = wordsOf(at < 0 ? quote : text.slice(0, at + quote.length));
  let best = { index: -1, id: fallback };
  for (const child of children) {
    const first = fold(child.name.trim().split(/\s+/)[0] ?? '');
    const index = first ? heard.lastIndexOf(first) : -1;
    if (index > best.index) best = { index, id: child.id };
  }
  return best.id;
}

export function toDrafts(speech: string, sorted: SortedSpeech, children: ChildData[], childId: string): Draft[] {
  return sorted.items.map((item) => ({
    id: newId(),
    item,
    childId: childFor(speech, item.quote, children, childId),
    on: true,
    status: 'idle',
  }));
}

const at = (day: string, time: string) => new Date(`${day}T${time}:00`);

/** Hoje sem hora é agora; outro dia sem hora é meio-dia. Nunca no futuro. */
export function occurredAt(day: string, time: string | null, today: string, now: Date): string {
  if (!time && day === today) return now.toISOString();
  const when = at(day, time ?? '12:00');
  return (when > now ? now : when).toISOString();
}

export function logPayload(
  draft: Draft,
  extraNote: string | null,
  ctx: { today: string; now: Date; notInformed: string },
): CreateLogPayload {
  if (draft.item.kind !== 'log') throw new Error('not a log');
  const { logType, data, quote, date, time } = draft.item;
  const filled = { ...data } as Record<string, unknown>;
  if (logType === 'abc') {
    for (const key of ['antecedent', 'behavior', 'consequence']) {
      if (typeof filled[key] !== 'string' || !(filled[key] as string).trim()) filled[key] = ctx.notInformed;
    }
  }
  // As palavras da pessoa ficam junto do registro, a não ser que já sejam ele.
  const notes = [filled.behavior === quote ? null : quote, extraNote].filter(Boolean).join('\n').slice(0, 2000);
  return {
    childId: draft.childId,
    logType,
    occurredAt: occurredAt(date, time, ctx.today, ctx.now),
    data: filled as unknown as LogData,
    notes: notes || null,
  };
}

export function reminderPayload(draft: Draft): CreateReminderPayload | null {
  if (draft.item.kind !== 'reminder' || !draft.item.date || !draft.item.title.trim()) return null;
  return {
    childId: draft.childId,
    title: draft.item.title.trim(),
    ...toReminderWhen(draft.item.date, draft.item.time),
    notes: draft.item.quote,
  };
}
