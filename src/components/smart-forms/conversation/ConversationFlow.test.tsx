import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import i18n from '../../../i18n';
import ConversationFlow from './ConversationFlow';
import FillModeSwitcher from '../FillModeSwitcher';
import { answerLabel } from '../simpleFlow';
import type { SmartFormAnswerValue, SmartFormPrefillEntry, SmartFormSchema } from '../../../types/smartForms';

vi.mock('../../design-system/DictateButton', () => ({ default: () => null }));

const freq = ['Quase sempre', 'Frequentemente', 'Às vezes'].map((label, i) => ({ value: `o${i}`, label }));

const schema: SmartFormSchema = {
  formTitle: 'Questionário',
  compile: { status: 'done', cursor: 4, total: 4, version: 1 },
  scaleGroups: [
    {
      id: 'sg_1',
      intro: 'Pense em como {crianca} age no dia a dia.',
      options: [
        { value: 'o0', plainLabel: 'Quase todo dia', hint: '9 de cada 10 vezes', level: 5 },
        { value: 'o1', plainLabel: 'Muitas vezes', hint: null, level: 4 },
        { value: 'o2', plainLabel: 'Às vezes', hint: null, level: 2 },
      ],
    },
  ],
  sections: [
    {
      id: 'dados',
      title: 'Dados',
      fields: [
        { id: 'nome', label: 'Nome', plainQuestion: 'Qual é o nome de {crianca}?', type: 'text' },
        { id: 'exam', label: 'Examinador', type: 'text', audience: 'professional' },
      ],
    },
    {
      id: 'sons',
      title: 'Sons',
      fields: [
        {
          id: 'a1',
          label: 'Reage fortemente a sons inesperados',
          originalLabel: 'Reage fortemente a sons inesperados',
          plainQuestion: '{crianca} se assusta com barulhos de surpresa?',
          type: 'single_choice',
          options: freq,
          scaleGroupId: 'sg_1',
        },
        { id: 'a2', label: 'Tapa os ouvidos', plainQuestion: '{crianca} tapa os ouvidos?', type: 'single_choice', options: freq, scaleGroupId: 'sg_1' },
      ],
    },
  ],
};

function Harness({
  initialAnswers = {},
  initialMeta = {},
  onComplete = vi.fn(),
}: {
  initialAnswers?: Record<string, SmartFormAnswerValue>;
  initialMeta?: Record<string, SmartFormPrefillEntry>;
  onComplete?: () => void;
}) {
  const [answers, setAnswers] = useState(initialAnswers);
  const [meta, setMeta] = useState(initialMeta);
  return (
    <ConversationFlow
      schema={schema}
      answers={answers}
      prefillMeta={meta}
      childName="Lucas Mendes"
      saveStatus="idle"
      onChangeAnswers={(a, m) => {
        setAnswers(a);
        if (m) setMeta(m);
      }}
      onComplete={onComplete}
    />
  );
}

const flush = () =>
  act(() => {
    vi.runAllTimers();
  });

describe('ConversationFlow', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('pt-BR');
    vi.useFakeTimers();
  });

  it('chats through every question, keeping answers in the transcript', () => {
    const onComplete = vi.fn();
    render(<Harness onComplete={onComplete} />);
    const log = screen.getByRole('log');

    expect(within(log).getByText(/Oi! Eu sou a Vela. Vou te fazer umas perguntas sobre Lucas/)).toBeInTheDocument();
    expect(screen.getByText(/1 campo é do profissional/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Vamos lá!' }));
    flush();

    expect(screen.getByText('Qual é o nome de Lucas?')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: 'Qual é o nome de Lucas?' }), { target: { value: 'Lucas' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar' }));
    flush();

    // The answer stays as a reply bubble; the scale block is explained once.
    expect(screen.getByRole('button', { name: 'Mudar resposta: Lucas' })).toBeInTheDocument();
    expect(screen.getByText('Pense em como Lucas age no dia a dia.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Entendi, vamos lá' }));
    flush();

    fireEvent.click(screen.getByRole('radio', { name: /Quase todo dia/ }));
    flush();
    fireEvent.click(screen.getByRole('button', { name: 'Pular' }));
    flush();

    expect(screen.getByText(/Quase lá!/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mudar resposta: Pulei esta' })).toBeInTheDocument();
    // Answer the skipped one from the review chips, inline.
    fireEvent.click(screen.getByRole('button', { name: 'Lucas tapa os ouvidos?' }));
    fireEvent.click(screen.getByRole('radio', { name: /Às vezes/ }));
    expect(screen.getByRole('button', { name: 'Mudar resposta: Às vezes' })).toBeInTheDocument();
    expect(screen.getByText(/Pronto! Tudo respondido./)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Concluir e ver o papel preenchido' }));
    expect(onComplete).toHaveBeenCalled();
  });

  it('reopens a past answer in place without moving the conversation', () => {
    render(<Harness initialAnswers={{ nome: 'Lucas', a1: 'o0' }} initialMeta={{}} />);
    // Resumes at the second scale question.
    expect(screen.getByText('Lucas tapa os ouvidos?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Mudar resposta: Quase todo dia' }));
    fireEvent.click(screen.getAllByRole('radio', { name: /Muitas vezes/ })[0]);
    expect(screen.getByRole('button', { name: 'Mudar resposta: Muitas vezes' })).toBeInTheDocument();
    // Still on the same live question.
    expect(screen.getByText('Lucas tapa os ouvidos?')).toBeInTheDocument();
  });

  it('asks the caregiver to confirm what Vela already knows', () => {
    render(
      <Harness
        initialAnswers={{ nome: 'Lucas', a1: 'o0' }}
        initialMeta={{ nome: { prefillKey: 'child.name', sourceLabel: 'Perfil da criança', verified: false } }}
      />,
    );
    // Already started, so it resumes straight at the unconfirmed pre-fill.
    expect(screen.getByText('Eu já sei esta: Lucas. Está certo?')).toBeInTheDocument();
    expect(screen.getByText('Perfil da criança')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Corrigir' }));
    expect(screen.getByRole('textbox', { name: 'Qual é o nome de Lucas?' })).toHaveValue('Lucas');
  });
});

describe('answerLabel', () => {
  const words = { yes: 'Sim', no: 'Não', na: 'Não se aplica', signed: 'Assinado' };
  it('uses plain labels, dd/mm/yyyy dates and yes/no words', () => {
    const a1 = schema.sections[1].fields[0];
    expect(answerLabel(a1, schema, 'o1', words)).toBe('Muitas vezes');
    expect(answerLabel({ id: 'd', label: 'Data', type: 'date' }, schema, '2026-03-04', words)).toBe('04/03/2026');
    expect(answerLabel({ id: 'b', label: 'B', type: 'boolean' }, schema, false, words)).toBe('Não');
    expect(answerLabel(a1, schema, undefined, words)).toBeNull();
  });
});

describe('FillModeSwitcher', () => {
  it('offers three modes when the form was translated, none otherwise', () => {
    const onChange = vi.fn();
    const { rerender } = render(<FillModeSwitcher mode="simple" onChange={onChange} guidedAvailable />);
    fireEvent.click(screen.getByRole('radio', { name: 'Conversa' }));
    expect(onChange).toHaveBeenCalledWith('chat');
    expect(screen.getByRole('radio', { name: 'Uma por vez' })).toHaveAttribute('aria-checked', 'true');
    rerender(<FillModeSwitcher mode="classic" onChange={onChange} guidedAvailable={false} />);
    expect(screen.queryByRole('radiogroup')).toBeNull();
  });
});
