import { describe, expect, it } from 'vitest';
import type { ChildData } from '../../services/api';
import { childFor, logPayload, occurredAt, reminderPayload, toDrafts, type Draft } from './speechDraft';

const kids = [{ id: 'lia', name: 'Lia Souza' }, { id: 'theo', name: 'Théo' }] as ChildData[];
const ctx = { today: '2026-12-22', now: new Date(2026, 11, 22, 15, 0), notInformed: 'Não informado' };
const draft = (item: Draft['item']): Draft => ({ id: '1', item, childId: 'lia', on: true, status: 'idle' });

describe('childFor', () => {
  const speech = 'A Lia dormiu mal e não quis almoço. O Theo riu no parque.';
  it('follows the last name said, accents aside', () => {
    expect(childFor(speech, 'não quis almoço', kids, 'theo')).toBe('lia');
    expect(childFor(speech, 'riu no parque', kids, 'lia')).toBe('theo');
  });
  it('uses the chosen child when no name was said, and never matches inside a word', () => {
    expect(childFor('A família dormiu mal', 'dormiu mal', kids, 'theo')).toBe('theo');
  });
});

describe('occurredAt', () => {
  it('is now for today, noon for another day, and never in the future', () => {
    expect(occurredAt('2026-12-22', null, ctx.today, ctx.now)).toBe(ctx.now.toISOString());
    expect(occurredAt('2026-12-21', null, ctx.today, ctx.now)).toBe(new Date(2026, 11, 21, 12, 0).toISOString());
    expect(occurredAt('2026-12-22', '20:00', ctx.today, ctx.now)).toBe(ctx.now.toISOString());
  });
});

describe('payloads', () => {
  it('keeps the own words and the leftover as notes', () => {
    const p = logPayload(draft({ kind: 'log', logType: 'sleep', quote: 'dormiu mal', date: ctx.today, time: null, data: { quality: 1 } }), 'dei dipirona às 8', ctx);
    expect(p).toMatchObject({ childId: 'lia', logType: 'sleep', data: { quality: 1 }, notes: 'dormiu mal\ndei dipirona às 8' });
  });
  it('fills what a crisis needs without repeating the words', () => {
    const p = logPayload(draft({ kind: 'log', logType: 'abc', quote: 'gritou', date: ctx.today, time: null, data: { behavior: 'gritou' } }), null, ctx);
    expect(p.data).toEqual({ antecedent: 'Não informado', behavior: 'gritou', consequence: 'Não informado' });
    expect(p.notes).toBeNull();
  });
  it('a reminder with no day is not sendable', () => {
    const item = { kind: 'reminder', quote: 'pediu o laudo', title: 'Laudo', date: null, time: null } as const;
    expect(reminderPayload(draft(item))).toBeNull();
    expect(reminderPayload(draft({ ...item, date: '2026-12-25' }))?.dueAt).toBe('2026-12-25T00:00:00.000Z');
    // 21:30 já é o dia seguinte em UTC: o instante vai inteiro, marcado como hora.
    expect(reminderPayload(draft({ ...item, date: '2026-12-25', time: '21:30' }))).toMatchObject({
      dueAt: new Date(2026, 11, 25, 21, 30).toISOString(),
      hasTime: true,
    });
  });
  it('every understood item starts on, with its own key', () => {
    const drafts = toDrafts('riu e riu', { items: [{ kind: 'moment', quote: 'riu' }, { kind: 'moment', quote: 'riu' }], rest: [] }, kids, 'lia');
    expect(drafts.every((d) => d.on && d.status === 'idle')).toBe(true);
    expect(new Set(drafts.map((d) => d.id)).size).toBe(2);
  });
});
