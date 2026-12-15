import { describe, expect, it } from 'vitest';
import type { SmartFormAnswerValue, SmartFormPrefillEntry, SmartFormSchema } from '../../types/smartForms';
import {
  buildSimpleFlow,
  choiceOptions,
  crossedMilestone,
  firstPendingStepIndex,
  questionText,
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
  it('hides professional/office fields, inserts one scale intro, and computes stats', () => {
    const flow = buildSimpleFlow(schema, { nome: 'Lucas' }, { nome: { prefillKey: 'child.name', sourceLabel: 'Perfil', verified: false } });
    expect(flow.steps.map((s) => s.kind)).toEqual(['intro', 'question', 'scaleIntro', 'question', 'question', 'review']);
    expect(flow.stats).toMatchObject({ totalOnPaper: 5, questionCount: 3, prefilledCount: 1, professionalCount: 2, remainingCount: 2 });
    expect(flow.professionalFields.map((f) => f.id)).toEqual(['interno', 'exam']);
  });

  it('resumes at the first unanswered or unconfirmed question', () => {
    const meta: Record<string, SmartFormPrefillEntry> = { nome: { prefillKey: 'child.name', sourceLabel: 'Perfil', verified: false } };
    const flow = buildSimpleFlow(schema, { nome: 'Lucas' }, meta);
    // Only Vela's unconfirmed pre-fill: the caregiver hasn't started, show the intro.
    expect(firstPendingStepIndex(flow, { nome: 'Lucas' }, meta)).toBe(0);
    expect(firstPendingStepIndex(flow, { nome: 'Lucas', a1: 'o0' }, meta)).toBe(1);
    const verified = { nome: { ...meta.nome, verified: true } };
    expect(firstPendingStepIndex(flow, { nome: 'Lucas' }, verified)).toBe(2); // the block's scale explainer, before its first question
    expect(firstPendingStepIndex(flow, {}, {})).toBe(0);
  });

  it('personalizes with the first name and uses plain option labels', () => {
    const a1 = schema.sections[1].fields[0];
    expect(questionText(a1, 'Lucas Mendes', 'a criança')).toBe('Lucas se assusta muito com barulhos de surpresa?');
    expect(questionText(a1, '', 'a criança')).toBe('a criança se assusta muito com barulhos de surpresa?');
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
  });
});
