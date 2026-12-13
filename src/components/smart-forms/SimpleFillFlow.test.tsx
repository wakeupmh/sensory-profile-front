import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import i18n from '../../i18n';
import SimpleFillFlow from './SimpleFillFlow';
import {
  buildSimpleFlow,
  choiceOptions,
  crossedMilestone,
  firstPendingStepIndex,
  questionText,
  spokenQuestion,
} from './simpleFlow';
vi.mock('../design-system/DictateButton', () => ({ default: () => null }));
window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;

import type { SmartFormAnswerValue, SmartFormPrefillEntry, SmartFormSchema } from '../../types/smartForms';

const freq = ['Quase sempre', 'Frequentemente', 'Metade do tempo', 'Ocasionalmente', 'Quase nunca'].map(
  (label, i) => ({ value: `o${i}`, label }),
);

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

describe('simpleFlow helpers', () => {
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

function Harness({ onComplete = vi.fn() }: { onComplete?: () => void }) {
  const [answers, setAnswers] = useState<Record<string, SmartFormAnswerValue>>({});
  const [meta, setMeta] = useState<Record<string, SmartFormPrefillEntry>>({});
  return (
    <SimpleFillFlow
      schema={schema}
      answers={answers}
      prefillMeta={meta}
      childName="Lucas Mendes"
      pageUrls={[]}
      saveStatus="idle"
      onChangeAnswers={(a, m) => {
        setAnswers(a);
        if (m) setMeta(m);
      }}
      onComplete={onComplete}
      onSwitchToClassic={vi.fn()}
    />
  );
}

describe('SimpleFillFlow', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('pt-BR');
    vi.useFakeTimers();
  });

  it('walks one plain question at a time, auto-advancing on a tap, to the review', async () => {
    const onComplete = vi.fn();
    render(<Harness onComplete={onComplete} />);

    expect(screen.getByText('No papel há 5 campos.')).toBeInTheDocument();
    expect(screen.getByText('2 campos são do profissional. Pode deixar em branco.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Começar' }));

    expect(screen.getByRole('heading', { name: 'Qual é o primeiro nome de Lucas?' })).toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Lucas' } });
    fireEvent.click(screen.getByRole('button', { name: 'Próxima' }));

    expect(screen.getByRole('heading', { name: 'Pense em como Lucas age no dia a dia.' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Entendi, vamos lá' }));

    expect(screen.getByRole('heading', { name: 'Lucas se assusta muito com barulhos de surpresa?' })).toBeInTheDocument();
    expect(screen.getByText('Ex.: liquidificador, buzina, balão estourando.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: /Quase todo dia/ }));
    act(() => {
      vi.runAllTimers();
    });

    expect(screen.getByRole('heading', { name: 'Lucas tapa os ouvidos?' })).toBeInTheDocument();
    // Keyboard shortcut: "4" picks the 4th option.
    fireEvent.keyDown(window, { key: '4' });
    act(() => {
      vi.runAllTimers();
    });

    expect(screen.getByRole('heading', { name: 'Pronto! Tudo respondido.' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Concluir e ver o papel preenchido' }));
    expect(onComplete).toHaveBeenCalled();
  });

  it('lets the caregiver skip and lists skipped questions on review', () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: 'Começar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Pular por agora' }));
    fireEvent.click(screen.getByRole('button', { name: 'Entendi, vamos lá' }));
    fireEvent.click(screen.getByRole('button', { name: 'Pular por agora' }));
    fireEvent.click(screen.getByRole('button', { name: 'Pular por agora' }));

    expect(screen.getByRole('heading', { name: 'Quase lá!' })).toBeInTheDocument();
    expect(screen.getByText('3 perguntas ficaram para depois:')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Lucas tapa os ouvidos?' }));
    expect(screen.getByRole('heading', { name: 'Lucas tapa os ouvidos?' })).toBeInTheDocument();
  });

  it('offers a one-tap "Mudar" after an auto-advanced answer', () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: 'Começar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Pular por agora' }));
    fireEvent.click(screen.getByRole('button', { name: 'Entendi, vamos lá' }));
    fireEvent.click(screen.getByRole('radio', { name: /Muitas vezes/ }));
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(screen.getByRole('heading', { name: 'Lucas tapa os ouvidos?' })).toBeInTheDocument();
    expect(screen.getByText('Marcado: Muitas vezes')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Mudar' }));
    expect(screen.getByRole('heading', { name: 'Lucas se assusta muito com barulhos de surpresa?' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Muitas vezes/ })).toHaveAttribute('aria-checked', 'true');
  });

  it('reads the question aloud on demand and remembers auto read-aloud', () => {
    const speak = vi.fn();
    const cancel = vi.fn();
    class FakeUtterance {
      text: string;
      lang = '';
      rate = 1;
      voice: unknown = null;
      onstart: (() => void) | null = null;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(text: string) {
        this.text = text;
      }
    }
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: { speak, cancel, getVoices: () => [], addEventListener: vi.fn(), removeEventListener: vi.fn() },
    });
    localStorage.clear();

    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: 'Começar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ouvir a pergunta' }));
    expect(speak).toHaveBeenCalledTimes(1);
    expect((speak.mock.calls[0][0] as FakeUtterance).text).toBe('Qual é o primeiro nome de Lucas?');

    fireEvent.click(screen.getByRole('button', { name: 'Ler em voz alta' }));
    expect(localStorage.getItem('vela.smartForms.readAloud')).toBe('1');
    expect(speak).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByRole('button', { name: 'Pular por agora' }));
    expect((speak.mock.calls[speak.mock.calls.length - 1][0] as FakeUtterance).text).toContain('Pense em como Lucas age no dia a dia.');

    vi.unstubAllGlobals();
    delete (window as unknown as { speechSynthesis?: unknown }).speechSynthesis;
  });
});
