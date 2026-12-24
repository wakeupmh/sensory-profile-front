import { describe, expect, it } from 'vitest';
import type { SmartFormAnswerValue, SmartFormField, SmartFormPrefillEntry, SmartFormSchema } from '../../types/smartForms';
import {
  answerLabel,
  buildSimpleFlow,
  choiceOptions,
  crossedMilestone,
  firstPendingStepIndex,
  personalize,
  pickWidget,
  questionText,
  simpleHelpText,
  spokenQuestion,
} from './simpleFlow';

const freq = ['Quase sempre', 'Frequentemente', 'Metade do tempo', 'Ocasionalmente', 'Quase nunca'].map((label, i) => ({
  value: `o${i}`,
  label,
}));

const schema: SmartFormSchema = {
  formTitle: 'Questionário do cuidador',
  compile: { status: 'done', cursor: 5, total: 5, version: 1 },
  scaleGroups: [
    {
      id: 'sg_1',
      intro: 'Pense em como {crianca} age no dia a dia.',
      options: [
        { value: 'o0', plainLabel: 'Quase todo dia', hint: '9 de cada 10 vezes', level: 5 },
        { value: 'o1', plainLabel: 'Muitas vezes', hint: null },
        { value: 'o2', plainLabel: 'Metade das vezes', hint: null },
        { value: 'o3', plainLabel: 'Às vezes', hint: null },
        { value: 'o4', plainLabel: 'Quase nunca', hint: null },
      ],
    },
  ],
  sections: [
    {
      id: 'dados',
      title: 'Dados',
      fields: [
        { id: 'nome', label: 'Primeiro nome da criança', plainQuestion: 'Qual é o primeiro nome de {crianca}?', type: 'text' },
        { id: 'interno', label: 'Cálculo da idade', type: 'text', audience: 'office' },
        { id: 'exam', label: 'Nome do examinador', type: 'text', audience: 'professional' },
      ],
    },
    {
      id: 'aud',
      title: 'Sons',
      fields: [
        {
          id: 'a1',
          label: 'Reage fortemente a sons inesperados',
          originalLabel: 'Reage fortemente a sons inesperados',
          plainQuestion: '{crianca} se assusta muito com barulhos de surpresa?',
          example: 'Ex.: liquidificador, buzina, balão estourando.',
          type: 'single_choice',
          options: freq,
          scaleGroupId: 'sg_1',
        },
        {
          id: 'a2',
          label: 'Tapa os ouvidos',
          plainQuestion: '{crianca} tapa os ouvidos?',
          type: 'single_choice',
          options: freq,
          scaleGroupId: 'sg_1',
        },
      ],
    },
  ],
};

describe('simpleFlow', () => {
  it('keeps professional fields visible and badged, hides office-only boxes, inserts one scale intro, and computes stats', () => {
    const flow = buildSimpleFlow(schema, { nome: 'Lucas' }, { nome: { prefillKey: 'child.name', sourceLabel: 'Perfil', verified: false } });
    expect(flow.steps.map((s) => s.kind)).toEqual(['intro', 'question', 'question', 'scaleIntro', 'question', 'question', 'review']);
    expect(flow.stats).toMatchObject({ totalOnPaper: 5, questionCount: 4, prefilledCount: 1, professionalCount: 2, remainingCount: 3 });
    expect(flow.professionalFields.map((f) => f.id)).toEqual(['interno', 'exam']);
  });

  it('resumes at the first unanswered or unconfirmed question', () => {
    const meta: Record<string, SmartFormPrefillEntry> = { nome: { prefillKey: 'child.name', sourceLabel: 'Perfil', verified: false } };
    const flow = buildSimpleFlow(schema, { nome: 'Lucas' }, meta);
    // Only Vela's unconfirmed pre-fill: the caregiver hasn't started, show the intro.
    expect(firstPendingStepIndex(flow, { nome: 'Lucas' }, meta)).toBe(0);
    expect(firstPendingStepIndex(flow, { nome: 'Lucas', a1: 'o0' }, meta)).toBe(1);
    const verified = { nome: { ...meta.nome, verified: true } };
    // Professional field 'exam' is visible at step 2; once answered, step 3 is the scale intro.
    expect(firstPendingStepIndex(flow, { nome: 'Lucas', exam: 'Dra. Ana' }, verified)).toBe(3);
    expect(firstPendingStepIndex(flow, {}, {})).toBe(0);
  });

  it('shows original paper text by default, puts simple explanation below as help, and handles {Criança} with cedilla', () => {
    const a1 = schema.sections[1].fields[0];
    expect(questionText(a1, 'Lucas Mendes', 'a criança')).toBe('Reage fortemente a sons inesperados');
    expect(simpleHelpText(a1, 'Lucas Mendes', 'a criança')).toBe('Lucas se assusta muito com barulhos de surpresa?');
    expect(simpleHelpText(a1, '', 'a criança')).toBe('a criança se assusta muito com barulhos de surpresa?');
    expect(personalize('Como {Criança} dorme?', 'Lucas Mendes', 'a criança')).toBe('Como Lucas dorme?');
    expect(choiceOptions(a1, schema)[0]).toMatchObject({ label: 'Quase todo dia', hint: '9 de cada 10 vezes', original: 'Quase sempre', level: 5 });
  });

  it('falls back to the printed label when a field has no plain question', () => {
    const bare = { id: 'x', label: 'Nome da escola', type: 'text' } as const;
    expect(questionText(bare, 'Lucas', 'a criança')).toBe('Nome da escola');
  });

  it('builds a flow for a schema without compiler output, without crashing', () => {
    const bare = {
      sections: [
        {
          id: 'geral',
          title: 'Geral',
          fields: [
            { id: 'q1', label: 'Nome da criança', type: 'text' },
            { id: 'q2', label: 'Escolhas', type: 'multi_choice', options: [{ value: 'a', label: 'A' }] },
          ],
        },
        { id: 'vazio', title: 'Sem campos' },
      ],
    } as unknown as SmartFormSchema;
    const answers: Record<string, SmartFormAnswerValue> = { q2: 'a' };
    const flow = buildSimpleFlow(bare, answers, {});
    expect(flow.steps.map((s) => s.kind)).toEqual(['intro', 'question', 'question', 'review']);
    expect(flow.stats.questionCount).toBe(2);
    expect(choiceOptions({ id: 'q2', label: 'Escolhas', type: 'multi_choice', options: [{ value: 'a', label: 'A' }] }, bare)).toEqual([
      { value: 'a', label: 'A', hint: null, level: null },
    ]);
  });

  it('detects milestone crossings only for long-enough forms', () => {
    expect(crossedMilestone(4, 5, 20)).toBe(25);
    expect(crossedMilestone(9, 10, 20)).toBe(50);
    expect(crossedMilestone(4, 16, 20)).toBe(75);
    expect(crossedMilestone(5, 6, 20)).toBeNull();
    expect(crossedMilestone(1, 3, 4)).toBeNull();
  });

  it('builds the read-aloud text with example and options', () => {
    expect(spokenQuestion('Lucas tapa os ouvidos?', 'Ex.: na festa.', ['Sim', 'Não'], 'As opções são:')).toBe(
      'Lucas tapa os ouvidos? na festa. As opções são: Sim; Não.',
    );
    expect(
      spokenQuestion(
        'Reage fortemente a sons inesperados',
        'Ex.: na festa.',
        ['Sim', 'Não'],
        'As opções são:',
        'Lucas se assusta com barulhos de surpresa?',
      ),
    ).toBe(
      'Reage fortemente a sons inesperados Lucas se assusta com barulhos de surpresa? na festa. As opções são: Sim; Não.',
    );
  });
});

describe('pickWidget', () => {
  const two = [
    { value: 'sim', label: 'Sim' },
    { value: 'nao', label: 'Não' },
  ];
  const three = [...two, { value: 'x', label: 'Às vezes' }];
  const f = (over: Partial<SmartFormField>): SmartFormField => ({ id: 'q', label: 'Q', type: 'text', ...over });

  // [field, expected widget or null]
  const table: Array<[string, SmartFormField, ReturnType<typeof pickWidget>]> = [
    ['time on text', f({ type: 'text', widget: 'time' }), 'time'],
    ['time on textarea', f({ type: 'textarea', widget: 'time' }), null],
    ['time on boolean', f({ type: 'boolean', widget: 'time' }), null],
    ['number on text', f({ type: 'text', widget: 'number', widgetUnit: 'horas' }), 'number'],
    ['number on date', f({ type: 'date', widget: 'number' }), null],
    ['yesno on boolean', f({ type: 'boolean', widget: 'yesno' }), 'yesno'],
    ['yesno on 2-option choice', f({ type: 'single_choice', options: two, widget: 'yesno' }), 'yesno'],
    ['yesno on 3-option choice', f({ type: 'single_choice', options: three, widget: 'yesno' }), null],
    ['yesno on text', f({ type: 'text', widget: 'yesno' }), null],
    ['tide on scale', f({ type: 'scale', widget: 'tide' }), 'tide'],
    ['tide on grouped choice', f({ type: 'single_choice', options: three, scaleGroupId: 'sg_1', widget: 'tide' }), 'tide'],
    ['tide on ungrouped choice', f({ type: 'single_choice', options: three, widget: 'tide' }), null],
    ['tide on text', f({ type: 'text', widget: 'tide' }), null],
    ['date on text', f({ type: 'text', widget: 'date' }), 'date'],
    ['date on date', f({ type: 'date', widget: 'date' }), 'date'],
    ['date on textarea', f({ type: 'textarea', widget: 'date' }), null],
    ['longtext on text', f({ type: 'text', widget: 'longtext' }), 'longtext'],
    ['longtext on textarea', f({ type: 'textarea', widget: 'longtext' }), 'longtext'],
    ['longtext on date', f({ type: 'date', widget: 'longtext' }), null],
    ['chips on single choice', f({ type: 'single_choice', options: three, widget: 'chips' }), 'chips'],
    ['chips on multi choice', f({ type: 'multi_choice', options: three, widget: 'chips' }), 'chips'],
    ['chips on text', f({ type: 'text', widget: 'chips' }), null],
    ['unknown widget', f({ type: 'text', widget: 'slider' as SmartFormField['widget'] }), null],
    ['constructor name is not a widget', f({ type: 'text', widget: 'constructor' as SmartFormField['widget'] }), null],
    ['widget absent', f({ type: 'text' }), null],
    ['widget null', f({ type: 'text', widget: null }), null],
  ];

  it.each(table)('%s', (_name, field, expected) => {
    expect(pickWidget(field)).toBe(expected);
  });
});

describe('answerLabel for widgets', () => {
  const words = { yes: 'Sim', no: 'Não', na: 'Não se aplica', signed: 'Assinado' };
  const sch = { sections: [] } as SmartFormSchema;
  it('labels a time, a number with its unit, a yes/no and a date the way the transcript shows them', () => {
    expect(answerLabel({ id: 't', label: 'Hora', type: 'text', widget: 'time' }, sch, '21:30', words)).toBe('21:30');
    expect(answerLabel({ id: 'n', label: 'Sono', type: 'text', widget: 'number', widgetUnit: 'horas' }, sch, '8', words)).toBe('8 horas');
    expect(answerLabel({ id: 'n', label: 'Sono', type: 'text', widget: 'number' }, sch, '8', words)).toBe('8');
    expect(answerLabel({ id: 'b', label: 'B', type: 'boolean', widget: 'yesno' }, sch, true, words)).toBe('Sim');
    expect(answerLabel({ id: 'd', label: 'D', type: 'text', widget: 'date' }, sch, '2026-03-12', words)).toBe('12/03/2026');
  });
  it('ignores a widget that does not fit the field', () => {
    expect(answerLabel({ id: 'n', label: 'Sono', type: 'textarea', widget: 'number', widgetUnit: 'horas' }, sch, '8', words)).toBe('8');
  });
});
