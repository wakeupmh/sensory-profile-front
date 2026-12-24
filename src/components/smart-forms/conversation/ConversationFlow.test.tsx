import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import i18n, { loadAppStrings } from '../../../i18n';
import ConversationFlow from './ConversationFlow';
import { ToastProvider } from '../../../context/ToastContext';
import type { FillHelpers, PreviousForm } from '../helpers/useFillHelpers';
import TideScale from './TideScale';
import { answerLabel, buildSimpleFlow, endsSection, sectionStarts, sectionTilt } from '../simpleFlow';
import { dayPart, isAckTurn, nextVariant, greetingKey, nudgeAfterTurn, paceOf, typingMs, type CompanionSignals } from './companion';
import type { SmartFormAnswerValue, SmartFormPrefillEntry, SmartFormSchema } from '../../../types/smartForms';

vi.mock('../../reminders/NotifyHere', () => ({ default: () => null }));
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

/** Helpers that offer nothing unless a test says otherwise. */
function helpersStub(over: Partial<FillHelpers> = {}): FillHelpers {
  return {
    notesFor: () => [],
    previous: null,
    nextAppointment: null,
    asked: {},
    askDoctor: vi.fn(async () => undefined),
    undoAskDoctor: vi.fn(async () => undefined),
    parts: [],
    createPart: vi.fn(async () => 'https://app.test/f/abc'),
    removePart: vi.fn(async () => undefined),
    remindLater: vi.fn(async () => undefined),
    ...over,
  };
}

function Harness({
  initialAnswers = {},
  initialMeta = {},
  onComplete = vi.fn(),
  helpers,
  onLeave,
  guideSchema = schema,
}: {
  initialAnswers?: Record<string, SmartFormAnswerValue>;
  initialMeta?: Record<string, SmartFormPrefillEntry>;
  onComplete?: () => void;
  helpers?: FillHelpers;
  onLeave?: () => void;
  guideSchema?: SmartFormSchema;
}) {
  const [answers, setAnswers] = useState(initialAnswers);
  const [meta, setMeta] = useState(initialMeta);
  return (
    <ToastProvider>
      <ConversationFlow
        schema={guideSchema}
        answers={answers}
        prefillMeta={meta}
        childName="Lucas Mendes"
        saveStatus="idle"
        onChangeAnswers={(a, m) => {
          setAnswers(a);
          if (m) setMeta(m);
        }}
        onComplete={onComplete}
        helpers={helpers}
        formTitle="Questionário do cuidador"
        onLeave={onLeave}
      />
    </ToastProvider>
  );
}

const flush = () =>
  act(() => {
    vi.advanceTimersByTime(1000);
  });

describe('ConversationFlow', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('pt-BR');
    vi.useFakeTimers();
    localStorage.clear();
    sessionStorage.clear();
  });

  it('chats through every question, keeping answers in the transcript', () => {
    const onComplete = vi.fn();
    render(<Harness onComplete={onComplete} />);
    const log = screen.getByRole('log');

    expect(within(log).getByText(/(Bom dia|Boa tarde|Boa noite)! Eu sou a Vela. Vou te fazer umas perguntas sobre Lucas/)).toBeInTheDocument();
    expect(screen.getByText(/1 campo é do profissional/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Vamos lá!' }));
    flush();

    expect(screen.getByText('Nome')).toBeInTheDocument();
    expect(screen.getByText('Qual é o nome de Lucas?')).toBeInTheDocument();
    expect(screen.queryByText(/Que bom te ver de novo/)).toBeNull();
    fireEvent.change(screen.getByRole('textbox', { name: 'Nome' }), { target: { value: 'Lucas' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar' }));
    flush();

    // Professional field stays visible with explicit badge and can be skipped or answered.
    expect(screen.getByTestId('professional-field-badge')).toHaveTextContent('Para o profissional');
    expect(screen.getByText('Examinador')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: 'Examinador' }), { target: { value: 'Dra. Ana' } });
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
    fireEvent.click(screen.getByRole('button', { name: 'Tapa os ouvidos' }));
    fireEvent.click(screen.getByRole('radio', { name: /Às vezes/ }));
    flush();
    expect(screen.getByRole('button', { name: 'Mudar resposta: Às vezes' })).toBeInTheDocument();
    expect(screen.getByText(/Pronto! Tudo respondido./)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Concluir e ver o papel preenchido' }));
    expect(onComplete).toHaveBeenCalled();
  });

  it('reopens a past answer in place without moving the conversation', () => {
    render(<Harness initialAnswers={{ nome: 'Lucas', exam: 'Dra. Ana', a1: 'o0' }} initialMeta={{}} />);
    // Resumes at the second scale question (original paper text + simple help below).
    expect(screen.getByText('Tapa os ouvidos')).toBeInTheDocument();
    expect(screen.getByText('Lucas tapa os ouvidos?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Mudar resposta: Quase todo dia' }));
    fireEvent.click(screen.getAllByRole('radio', { name: /Muitas vezes/ })[0]);
    flush();
    expect(screen.getByRole('button', { name: 'Mudar resposta: Muitas vezes' })).toBeInTheDocument();
    // Still on the same live question.
    expect(screen.getByText('Tapa os ouvidos')).toBeInTheDocument();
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
    expect(screen.getByRole('textbox', { name: 'Nome' })).toHaveValue('Lucas');
  });

  it('reads both the original paper question and the simple explanation when clicking Ouvir a pergunta', () => {
    const speakSpy = vi.fn();
    const cancelSpy = vi.fn();
    class FakeUtterance {
      text: string;
      lang = '';
      rate = 1;
      constructor(text: string) {
        this.text = text;
      }
    }
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        speak: speakSpy,
        cancel: cancelSpy,
        getVoices: () => [],
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      },
    });

    try {
      render(<Harness initialAnswers={{ nome: 'Lucas', exam: 'Dra. Ana' }} initialMeta={{}} />);
      fireEvent.click(screen.getByRole('button', { name: 'Entendi, vamos lá' }));
      flush();

      fireEvent.click(screen.getByRole('button', { name: 'Ouvir a pergunta' }));
      expect(speakSpy).toHaveBeenCalledTimes(1);
      const spoken = (speakSpy.mock.calls[0][0] as FakeUtterance).text;
      expect(spoken).toContain('Reage fortemente a sons inesperados');
      expect(spoken).toContain('Lucas se assusta com barulhos de surpresa?');
    } finally {
      vi.unstubAllGlobals();
      delete (window as unknown as Record<string, unknown>).speechSynthesis;
    }
  });
});

describe('the companion inside the conversation', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('pt-BR');
    vi.useFakeTimers();
    localStorage.clear();
    sessionStorage.clear();
  });

  it('greets a returning caregiver differently', () => {
    localStorage.setItem('vela.companion', JSON.stringify({ pace: 'steady', visits: 2 }));
    render(<Harness />);
    expect(screen.getByText(/Que bom te ver de novo/)).toBeInTheDocument();
  });

  it('counts a visit once per session, so a remount is not "again"', () => {
    const first = render(<Harness />);
    first.unmount();
    render(<Harness />);
    expect(screen.queryByText(/Que bom te ver de novo/)).toBeNull();
    expect(JSON.parse(localStorage.getItem('vela.companion') ?? '{}').visits).toBe(1);
  });

  it('offers help after a quiet while on a tap question, and reassures after several skips', () => {
    render(<Harness initialAnswers={{ nome: 'Lucas', exam: 'Dra. Ana' }} initialMeta={{}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Entendi, vamos lá' }));
    flush();
    act(() => {
      vi.advanceTimersByTime(26_000);
    });
    expect(screen.getByText(/Sem pressa. Se essa estiver difícil/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Pular esta' }));
    flush();
    fireEvent.click(screen.getByRole('button', { name: 'Pular' }));
    flush();
    // Only two skips in a row here (the name was answered): no "confused" nudge yet.
    expect(screen.queryByText(/Essas perguntas estão difíceis/)).toBeNull();
    expect(screen.getByText(/Quase lá!/)).toBeInTheDocument();
  });

  it('shows the voyage as the progress bar', () => {
    render(<Harness initialAnswers={{ nome: 'Lucas', exam: 'Dra. Ana', a1: 'o0' }} />);
    expect(screen.getByRole('progressbar', { name: 'Viagem do formulário: 3 de 4 respondidas' })).toHaveAttribute('aria-valuenow', '75');
  });
});

describe('companion rules', () => {
  const base: CompanionSignals = { durations: [], answeredSinceRest: 0, skipsInRow: 0, listens: 0, autoRead: false, shown: [] };
  it('picks the most caring nudge, each once', () => {
    expect(nudgeAfterTurn(base)).toBeNull();
    expect(nudgeAfterTurn({ ...base, skipsInRow: 3 })).toBe('confused');
    expect(nudgeAfterTurn({ ...base, skipsInRow: 3, shown: ['confused'] })).toBeNull();
    expect(nudgeAfterTurn({ ...base, answeredSinceRest: 20 })).toBe('rest');
    expect(nudgeAfterTurn({ ...base, listens: 2 })).toBe('offerVoice');
    expect(nudgeAfterTurn({ ...base, listens: 2, autoRead: true })).toBeNull();
  });
  it('reads the pace and the clock', () => {
    expect(paceOf([2, 3, 2])).toBe('quick');
    expect(paceOf([20, 30, 18, 25])).toBe('unhurried');
    expect(paceOf([2])).toBe('steady');
    expect(typingMs('quick')).toBeLessThan(typingMs('unhurried'));
    expect(dayPart(new Date(2026, 0, 1, 6))).toBe('dawn');
    expect(dayPart(new Date(2026, 0, 1, 22))).toBe('night');
    expect(greetingKey(new Date(2026, 0, 1, 14))).toBe('afternoon');
    expect(isAckTurn(5)).toBe(true);
    expect(isAckTurn(6)).toBe(false);
  });

  it('never repeats a recent phrasing', () => {
    const history: number[] = [];
    for (let i = 0; i < 40; i++) {
      const v = nextVariant(12, history);
      expect(history.slice(-6)).not.toContain(v);
      history.push(v);
    }
    expect(nextVariant(1, [0])).toBe(0);
    expect(nextVariant(3, [0, 1], () => 0.99)).toBe(2);
  });
});

// Same questions, but the sounds block has 3 rated items and compiler-written guide lines.
const guided: SmartFormSchema = {
  ...schema,
  sections: [
    schema.sections[0],
    {
      ...schema.sections[1],
      guide: {
        intro: 'Agora algumas perguntas sobre barulhos.',
        reactionHigh: 'Pelo que você contou, sons aparecem muito para {crianca}.',
        reactionLow: 'Pelo que você marcou, sons quase não incomodam {crianca}.',
      },
      fields: [
        ...schema.sections[1].fields,
        { id: 'a3', label: 'Grita', plainQuestion: '{crianca} grita com barulho?', type: 'single_choice', options: freq, scaleGroupId: 'sg_1' },
      ],
    },
  ],
};

describe('content-aware guide', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('pt-BR');
    vi.useFakeTimers();
    localStorage.clear();
    sessionStorage.clear();
  });

  it('finds block starts, block ends and which way the answers lean', () => {
    const flow = buildSimpleFlow(guided, {}, {});
    // intro, nome, exam (visible professional), scaleIntro, a1, a2, a3, review
    expect([...sectionStarts(flow).entries()]).toEqual([[1, 'dados'], [3, 'sons']]);
    expect(endsSection(flow, 5)).toBe(false);
    expect(endsSection(flow, 6)).toBe(true);
    expect(sectionTilt(guided, 'sons', { a1: 'o0', a2: 'o1', a3: 'o0' })).toBe('high');
    expect(sectionTilt(guided, 'sons', { a1: 'o2', a2: 'o2', a3: 'o2' })).toBe('low');
    expect(sectionTilt(guided, 'sons', { a1: 'o0', a2: 'o2', a3: 'o1' })).toBe('high');
    expect(sectionTilt(guided, 'sons', { a1: 'o0', a2: 'o2' })).toBeNull();
    // Single-block forms have no transitions.
    expect(sectionStarts(buildSimpleFlow({ ...guided, sections: [guided.sections[1]] }, {}, {})).size).toBe(0);
  });

  it('opens the block with its own line and reacts to what was marked', () => {
    function GuidedHarness() {
      const [answers, setAnswers] = useState<Record<string, SmartFormAnswerValue>>({ nome: 'Lucas', exam: 'Dra. Ana' });
      return (
        <ConversationFlow
          schema={guided}
          answers={answers}
          prefillMeta={{}}
          childName="Lucas"
          saveStatus="idle"
          onChangeAnswers={(a) => setAnswers(a)}
          onComplete={vi.fn()}
        />
      );
    }
    render(<GuidedHarness />);
    expect(screen.getByText('Agora algumas perguntas sobre barulhos.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Entendi, vamos lá' }));
    flush();
    for (const label of [/Quase todo dia/, /Muitas vezes/, /Quase todo dia/]) {
      fireEvent.click(screen.getByRole('radio', { name: label }));
      flush();
    }
    expect(screen.getByText('Pelo que você contou, sons aparecem muito para Lucas.')).toBeInTheDocument();
  });
});

describe('TideScale', () => {
  const opts = [
    { value: 'r', label: 'Quase nunca', level: 1 },
    { value: 'm', label: 'Às vezes', level: 2 },
    { value: 'f', label: 'Quase todo dia', level: 5 },
  ];
  it('answers by dragging the sail along the horizon, settling on the nearest stop', () => {
    vi.useFakeTimers();
    const onAnswer = vi.fn();
    render(<TideScale options={opts} questionLabel="Q" hint="Arraste" onAnswer={onAnswer} />);
    const track = screen.getByRole('radiogroup', { name: 'Q' });
    track.getBoundingClientRect = () => ({ left: 0, width: 200, top: 0, height: 100, right: 200, bottom: 100, x: 0, y: 0, toJSON: () => ({}) });
    fireEvent.pointerDown(track, { clientX: 10, pointerId: 1 });
    fireEvent.pointerMove(track, { clientX: 190, pointerId: 1 });
    expect(screen.getByText('Quase todo dia', { selector: '.tide-label' })).toBeInTheDocument();
    fireEvent.pointerUp(track, { clientX: 180, pointerId: 1 });
    expect(onAnswer).not.toHaveBeenCalled(); // lets the sail settle first
    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(onAnswer).toHaveBeenCalledWith('f', 'Quase todo dia');
  });

  it('keeps every stop a plain radio for taps, keyboards and screen readers', () => {
    vi.useFakeTimers();
    const onAnswer = vi.fn();
    render(<TideScale options={opts} questionLabel="Q" hint="Arraste" onAnswer={onAnswer} />);
    expect(screen.getAllByRole('radio').map((r) => r.getAttribute('aria-label'))).toEqual(['Quase nunca', 'Às vezes', 'Quase todo dia']);
    fireEvent.click(screen.getByRole('radio', { name: 'Às vezes' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Quase nunca' })); // a second tap while settling is ignored
    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(onAnswer).toHaveBeenCalledTimes(1);
    expect(onAnswer).toHaveBeenCalledWith('m', 'Às vezes');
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

describe('the helpers inside the conversation', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('pt-BR');
    vi.useFakeTimers();
    localStorage.clear();
    sessionStorage.clear();
  });

  it('shows Pausar and Pedir para alguém responder in the header, and opens their sheets', () => {
    const onLeave = vi.fn();
    render(<Harness helpers={helpersStub()} onLeave={onLeave} />);

    fireEvent.click(screen.getByRole('button', { name: 'Pedir para alguém responder' }));
    expect(screen.getByText('Pedir a outra pessoa')).toBeInTheDocument();
    expect(screen.getByText('Para quem?')).toBeInTheDocument();
  });

  it('opens the pause sheet and leaves with everything saved', () => {
    const onLeave = vi.fn();
    render(<Harness helpers={helpersStub()} onLeave={onLeave} />);

    fireEvent.click(screen.getByRole('button', { name: 'Pausar' }));
    expect(screen.getByText('Tudo bem parar aqui')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Sair sem lembrete' }));
    expect(onLeave).toHaveBeenCalledTimes(1);
  });

  it('leaves Pausar out when there is no way to leave', () => {
    render(<Harness helpers={helpersStub()} />);
    expect(screen.queryByRole('button', { name: 'Pausar' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Pedir para alguém responder' })).toBeInTheDocument();
  });

  it('offers "Me ajuda com essa" when a question has notes, and answers from one', () => {
    const helpers = helpersStub({ notesFor: (f) => (f.id === 'nome' ? ['Costuma dormir cedo'] : []) });
    render(<Harness helpers={helpers} />);
    fireEvent.click(screen.getByRole('button', { name: 'Vamos lá!' }));
    flush();

    expect(screen.queryByText('Já anotado na Vela')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Me ajuda com essa' }));
    expect(screen.getByText('Já anotado na Vela')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Usar: Costuma dormir cedo' }));
    flush();
    expect(screen.getByRole('button', { name: 'Mudar resposta: Costuma dormir cedo' })).toBeInTheDocument();
  });

  it('proposes last time\'s answer as a quick reply, and keeps it on tap', () => {
    const previous: PreviousForm = { title: 'Questionário antigo', completedAt: null, answers: { a1: 'o1' } };
    render(<Harness initialAnswers={{ nome: 'Lucas', exam: 'Dra. Ana' }} helpers={helpersStub({ previous })} />);
    fireEvent.click(screen.getByRole('button', { name: 'Entendi, vamos lá' }));
    flush();

    expect(screen.getByText('Da última vez você respondeu Muitas vezes — mantém?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Sim, mantém' }));
    flush();
    expect(screen.getByRole('button', { name: 'Mudar resposta: Muitas vezes' })).toBeInTheDocument();
  });

  it('does not offer last time\'s answer for a question already answered', () => {
    const previous: PreviousForm = { title: 'Questionário antigo', completedAt: null, answers: { a1: 'o1' } };
    render(<Harness initialAnswers={{ nome: 'Lucas', a1: 'o0' }} helpers={helpersStub({ previous })} />);
    expect(screen.queryByText(/Da última vez você respondeu/)).toBeNull();
  });
});

describe('a form without compiler output', () => {
  // No compile state, no scale groups, no plain questions: the guide uses the printed labels.
  const bare = {
    formTitle: 'Formulário simples',
    sections: [
      {
        id: 'geral',
        title: 'Geral',
        fields: [
          { id: 'q1', label: 'Nome da criança', type: 'text' },
          { id: 'q2', label: 'Campo da escola', type: 'text', audience: 'professional' },
          { id: 'q3', label: 'Gosta de música?', type: 'boolean', options: undefined },
        ],
      },
    ],
  } as unknown as SmartFormSchema;

  beforeEach(async () => {
    await i18n.changeLanguage('pt-BR');
    vi.useFakeTimers();
    localStorage.clear();
    sessionStorage.clear();
  });

  it('chats through its fields using the labels, keeping the professional field visible and badged', () => {
    render(<Harness guideSchema={bare} helpers={helpersStub()} />);
    expect(screen.getByText(/1 campo é do profissional/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Vamos lá!' }));
    flush();

    expect(screen.getByText('Nome da criança')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: 'Nome da criança' }), { target: { value: 'Lucas' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar' }));
    flush();

    expect(screen.getByRole('button', { name: 'Mudar resposta: Lucas' })).toBeInTheDocument();
    // Professional field is visible and marked, never hidden
    expect(screen.getByTestId('professional-field-badge')).toHaveTextContent('Para o profissional');
    expect(screen.getByText('Campo da escola')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Pular' }));
    flush();
    expect(screen.getByText('Gosta de música?')).toBeInTheDocument();
  });

  it('does not recognise an instrument other than ATEC', () => {
    render(<Harness guideSchema={{ ...bare, knownInstrument: 'mchat-r' } as unknown as SmartFormSchema} />);
    expect(screen.queryByText(/Reconhecemos este questionário/)).toBeNull();
  });

  it('names the ATEC when it is the known instrument', () => {
    render(<Harness guideSchema={{ ...bare, knownInstrument: 'atec' } as SmartFormSchema} />);
    expect(screen.getByText(/Reconhecemos este questionário: ATEC/)).toBeInTheDocument();
  });
});

describe('reply widgets chosen by the compiler', () => {
  beforeAll(async () => {
    await loadAppStrings(['pt-BR', 'en-US']);
  });
  beforeEach(async () => {
    await i18n.changeLanguage('pt-BR');
    vi.useFakeTimers();
    localStorage.clear();
    sessionStorage.clear();
  });

  // One question per widget, then a question whose widget is invalid, then one with none.
  const rotina: SmartFormSchema = {
    formTitle: 'Rotina',
    compile: { status: 'done', cursor: 5, total: 5, version: 1 },
    sections: [
      {
        id: 'rotina',
        title: 'Rotina',
        fields: [
          { id: 'dorme', label: 'Hora de dormir', type: 'text', widget: 'time', plainQuestion: 'Que horas {crianca} costuma dormir?' },
          { id: 'sono', label: 'Horas de sono', type: 'text', widget: 'number', widgetUnit: 'horas', plainQuestion: 'Quantas horas {crianca} dorme?' },
          { id: 'mora', label: 'Mora com irmãos', type: 'boolean', widget: 'yesno', plainQuestion: '{crianca} mora com irmãos?' },
          { id: 'escola', label: 'Escola', type: 'text', widget: 'tide', plainQuestion: 'Qual é a escola?' },
          { id: 'extra', label: 'Algo mais', type: 'text', plainQuestion: 'Algo mais para contar?' },
        ],
      },
    ],
  };

  it('shows the time widget for the live question and transcribes the answer as a time', () => {
    render(<Harness guideSchema={rotina} />);
    fireEvent.click(screen.getByRole('button', { name: 'Vamos lá!' }));
    flush();
    expect(screen.getByText('Que horas Lucas costuma dormir?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '21:30' }));
    flush();
    expect(screen.getByRole('button', { name: 'Mudar resposta: 21:30' })).toBeInTheDocument();
  });

  it('stores the widget answer in the field type format (a string for text, a boolean for boolean)', () => {
    const onChangeAnswers = vi.fn();
    render(
      <ToastProvider>
        <ConversationFlow
          schema={rotina}
          answers={{}}
          prefillMeta={{}}
          childName="Lucas Mendes"
          saveStatus="idle"
          onChangeAnswers={onChangeAnswers}
          onComplete={vi.fn()}
        />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Vamos lá!' }));
    flush();
    fireEvent.click(screen.getByRole('button', { name: '20:00' }));
    expect(onChangeAnswers).toHaveBeenLastCalledWith({ dorme: '20:00' }, undefined);
  });

  it('uses the number widget with its unit, then the yes/no widget', () => {
    render(<Harness guideSchema={rotina} initialAnswers={{ dorme: '21:30' }} />);
    expect(screen.getByText('Horas de sono')).toBeInTheDocument();
    expect(screen.getByText('Quantas horas Lucas dorme?')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: 'Horas de sono' }), { target: { value: '8' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));
    flush();
    expect(screen.getByRole('button', { name: 'Mudar resposta: 8 horas' })).toBeInTheDocument();

    expect(screen.getByText('Mora com irmãos')).toBeInTheDocument();
    expect(screen.getByText('Lucas mora com irmãos?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Sim' }));
    flush();
    expect(screen.getByRole('button', { name: 'Mudar resposta: Sim' })).toBeInTheDocument();
  });

  it('skips a widget question with the same Pular chip as the default controls', () => {
    render(<Harness guideSchema={rotina} initialAnswers={{ dorme: '21:30', sono: '8' }} />);
    expect(screen.getByText('Mora com irmãos')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Pular' }));
    flush();
    expect(screen.getByText('Escola')).toBeInTheDocument();
  });

  it('falls back to the text composer when the widget does not fit the field', () => {
    render(<Harness guideSchema={rotina} initialAnswers={{ dorme: '21:30', sono: '8', mora: true }} />);
    expect(screen.getByText('Escola')).toBeInTheDocument();
    const box = screen.getByRole('textbox', { name: 'Escola' });
    fireEvent.change(box, { target: { value: 'Escola Alfa' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar' }));
    flush();
    expect(screen.getByRole('button', { name: 'Mudar resposta: Escola Alfa' })).toBeInTheDocument();
  });

  it('uses the default control when no widget is given', () => {
    render(<Harness guideSchema={rotina} initialAnswers={{ dorme: '21:30', sono: '8', mora: true, escola: 'Alfa' }} />);
    expect(screen.getByText('Algo mais')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Algo mais' })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Algo mais' })).toBeNull();
  });
});
