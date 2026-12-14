import { describe, expect, it } from 'vitest';
import type { TFunction } from 'i18next';
import type { DailyLog } from '../../../types/logs';
import type { Learning } from '../../../types/learnings';
import type { Medication } from '../../../types/medical';
import type { SmartFormField, SmartFormSchema } from '../../../types/smartForms';
import { appendNote, buildNotes, notesFor, prefillSource, topicsFor } from './velaNotes';
import { applyPrevious, compareWithPrevious, matchPrevious, normalizeQuestion } from './previousAnswers';
import { reminderTimes } from './PauseSheet';

const t = ((key: string, opts?: Record<string, unknown>) => (opts ? `${key} ${JSON.stringify(opts)}` : key)) as unknown as TFunction;

const field = (over: Partial<SmartFormField>): SmartFormField =>
  ({ id: 'f', type: 'textarea', label: '', audience: 'caregiver', ...over }) as SmartFormField;

const log = (logType: string, data: unknown) => ({ logType, data }) as unknown as DailyLog;

describe('velaNotes', () => {
  it('finds topics in the question wording', () => {
    expect(topicsFor(field({ label: 'Como é o sono dela?' }))).toEqual(['sleep']);
    expect(topicsFor(field({ label: 'O que ajuda a acalmar nas crises?' }))).toEqual(['crisis', 'calming']);
    expect(topicsFor(field({ label: 'Nome da escola' }))).toEqual([]);
  });

  it('builds notes only where there is enough data', () => {
    const notes = buildNotes(
      {
        logs: [
          log('sleep', { bedtime: '23:30', waketime: '07:00', wakings: 2 }),
          log('sleep', { bedtime: '00:30', waketime: '07:00', wakings: 2 }),
          log('food', { accepted: ['Arroz', 'banana'], refused: ['Carne'] }),
          log('food', { accepted: ['arroz'], refused: [] }),
          log('abc', { antecedent: 'Barulho alto' }),
          log('toileting', { independent: true }),
        ],
        learnings: [
          { title: 'Cantinho escuro', outcome: 'effective', status: 'active', appliedCount: 3 },
          { title: 'Ignorado', outcome: 'ineffective', status: 'active', appliedCount: 9 },
        ] as unknown as Learning[],
        medications: [{ name: 'Melatonina', dosage: '1mg', active: true }, { name: 'Antiga', active: false }] as unknown as Medication[],
      },
      t,
    );
    const text = notes.map((n) => `${n.topic}:${n.text}`).join('\n');
    expect(text).toContain('sleep:formHelp.notes.sleep {"bed":"00:00","wake":"07:00"}');
    expect(text).toContain('formHelp.notes.wakings {"count":2}');
    expect(text).toContain('food:formHelp.notes.eats {"items":"Arroz"}');
    expect(text).not.toContain('refuses');
    expect(text).toContain('crisis:formHelp.notes.crises {"count":1}');
    expect(text).not.toContain('triggers');
    expect(text).toContain('calming:formHelp.notes.worked {"items":"Cantinho escuro"}');
    expect(text).toContain('meds:formHelp.notes.meds {"items":"Melatonina 1mg"}');
    expect(text).not.toContain('toileting');
  });

  it('offers notes only on caregiver free-text questions', () => {
    const notes = [
      { topic: 'sleep' as const, text: 'A' },
      { topic: 'sleep' as const, text: 'A' },
      { topic: 'food' as const, text: 'B' },
    ];
    expect(notesFor(field({ label: 'Sono' }), notes)).toEqual(['A']);
    expect(notesFor(field({ label: 'Sono', type: 'single_choice' }), notes)).toEqual([]);
    expect(notesFor(field({ label: 'Sono', audience: 'professional' }), notes)).toEqual([]);
  });

  it('appends a note as its own sentence, once', () => {
    expect(appendNote('', 'Dorme às 21h.')).toBe('Dorme às 21h.');
    expect(appendNote('Acorda cedo', 'Dorme às 21h.')).toBe('Acorda cedo. Dorme às 21h.');
    expect(appendNote('Acorda cedo!', 'Dorme às 21h.')).toBe('Acorda cedo! Dorme às 21h.');
    expect(appendNote('Dorme às 21h.', 'Dorme às 21h.')).toBe('Dorme às 21h.');
  });

  it('names where a prefilled answer came from', () => {
    expect(prefillSource({ prefillKey: 'form.helper', sourceLabel: 'Ana' }, t)).toBe('formHelp.helper.source {"name":"Ana"}');
    expect(prefillSource({ prefillKey: 'form.previous', sourceLabel: 'Da última vez' }, t)).toBe('Da última vez');
    expect(prefillSource({ prefillKey: 'child.name', sourceLabel: 'Perfil' }, t)).toBe('smartForms.simple.prefilledFrom {"source":"Perfil"}');
  });
});

const schema = (fields: Array<Partial<SmartFormField>>): SmartFormSchema =>
  ({ sections: [{ id: 's', title: 'S', fields: fields.map((f) => field(f)) }] }) as unknown as SmartFormSchema;

describe('previousAnswers', () => {
  it('normalizes accents, case, punctuation and the child token', () => {
    expect(normalizeQuestion('Como {crianca} DORME à noite?')).toBe('como dorme a noite');
  });

  it('matches by id on the same template and by words on another', () => {
    const current = schema([
      { id: 'a', label: 'Como dorme?' },
      { id: 'b', label: 'Escolha', type: 'single_choice', options: [{ value: 'x', label: 'X' }] } as Partial<SmartFormField>,
      { id: 'c', label: 'Assinatura', type: 'signature' },
      { id: 'd', label: 'Nota', type: 'scale', scaleMin: 1, scaleMax: 5 } as Partial<SmartFormField>,
    ]);
    const same = matchPrevious(current, {
      schema: current,
      answers: { a: 'Bem', b: 'gone', c: 'sig', d: 9 },
      sameTemplate: true,
    });
    expect(same).toEqual({ a: 'Bem' });

    const other = matchPrevious(current, {
      schema: schema([{ id: 'zz', label: 'como DORME' }]),
      answers: { zz: 'Mal' },
      sameTemplate: false,
    });
    expect(other).toEqual({ a: 'Mal' });
  });

  it('fills only blanks, marked unverified, and compares confirmed copies', () => {
    const applied = applyPrevious({ a: 'Já tinha' }, {}, { a: 'Velho', b: 'Igual', c: 'Antes' }, 'Da última vez');
    expect(applied.count).toBe(2);
    expect(applied.answers).toEqual({ a: 'Já tinha', b: 'Igual', c: 'Antes' });
    expect(applied.meta.b).toEqual({ prefillKey: 'form.previous', sourceLabel: 'Da última vez', verified: false });

    const meta = {
      b: { ...applied.meta.b, verified: true },
      c: { ...applied.meta.c, verified: true },
    };
    expect(compareWithPrevious({ ...applied.answers, c: 'Mudou' }, meta, { a: 'Velho', b: 'Igual', c: 'Antes' })).toEqual({
      same: 1,
      changed: 1,
    });
  });
});

describe('reminderTimes', () => {
  it('offers tonight only when it is more than an hour away', () => {
    const afternoon = reminderTimes(new Date(2026, 11, 14, 15, 0));
    expect(afternoon.today?.getHours()).toBe(20);
    expect(afternoon.tomorrow.getDate()).toBe(15);
    expect(reminderTimes(new Date(2026, 11, 14, 19, 30)).today).toBeNull();
    expect(reminderTimes(new Date(2026, 11, 14, 22, 0)).today).toBeNull();
  });
});
