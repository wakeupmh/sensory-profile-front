import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n, { loadAppStrings } from '../../../i18n';
import type { SmartFormField, SmartFormSchema } from '../../../types/smartForms';
import FreeTalkPanel from './FreeTalkPanel';

const mockConverse = vi.fn();

vi.mock('../../../context/AuthContext', () => ({
  useAuthContext: () => ({ getToken: async () => 'test-token' }),
}));

vi.mock('../../../services/api/smartForms', () => ({
  smartFormApi: {
    converse: (...args: unknown[]) => mockConverse(...args),
  },
}));

vi.mock('../../design-system/DictateButton', () => ({
  default: () => null,
}));

const field: SmartFormField = {
  id: 'f_sound',
  label: 'Sensibilidade a sons',
  plainQuestion: 'Barulhos altos incomodam?',
  type: 'single_choice',
  options: [
    { value: 'always', label: 'Quase sempre' },
    { value: 'sometimes', label: 'Às vezes' },
  ],
};

const schema: SmartFormSchema = {
  sections: [{ id: 's1', title: 'Rotina', fields: [field] }],
};

describe('FreeTalkPanel', () => {
  beforeAll(async () => {
    await loadAppStrings(['pt-BR', 'en-US']);
    await i18n.changeLanguage('pt-BR');
  });

  beforeEach(() => {
    mockConverse.mockReset();
  });

  it('extracts multiple answers from natural speech and applies only checked chips', async () => {
    mockConverse.mockResolvedValue({
      empathyReply: 'Entendi, barulho forte e acordar à noite cansam mesmo.',
      extracted: [
        { fieldId: 'f_sound', fieldLabel: 'Barulhos altos', value: 'always', displayLabel: 'Quase sempre' },
        { fieldId: 'f_sleep', fieldLabel: 'Horário de dormir', value: '21:00', displayLabel: '21h' },
      ],
      clarification: null,
      suggestedReplies: [],
    });

    const onApplyBatch = vi.fn();
    render(
      <FreeTalkPanel
        submissionId="sub-1"
        field={field}
        schema={schema}
        childName="Lucas"
        onApplyBatch={onApplyBatch}
        onAnswerCurrent={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Contar do meu jeito/i }));
    const box = screen.getByRole('textbox');
    fireEvent.change(box, { target: { value: 'Ele tapa os ouvidos sempre e dorme às 21h' } });
    fireEvent.click(screen.getByRole('button', { name: /Enviar para a Vela/i }));

    await waitFor(() => expect(screen.getByTestId('generative-extract-card')).toBeInTheDocument());
    expect(screen.getByText(/Entendi, barulho forte/i)).toBeInTheDocument();

    // Uncheck f_sleep, confirm only f_sound
    fireEvent.click(screen.getByRole('button', { name: /Horário de dormir/i }));
    fireEvent.click(screen.getByRole('button', { name: /Confirmar 1 resposta/i }));

    expect(onApplyBatch).toHaveBeenCalledWith({ f_sound: 'always' });
  });

  it('names the child in chip labels instead of showing {crianca}', async () => {
    mockConverse.mockResolvedValue({
      empathyReply: 'Obrigada por contar.',
      extracted: [{ fieldId: 'f_sound', fieldLabel: '{crianca} tapa os ouvidos', value: 'always', displayLabel: 'Quase sempre' }],
      clarification: null,
      suggestedReplies: [],
    });
    render(
      <FreeTalkPanel
        submissionId="sub-1"
        field={field}
        schema={schema}
        childName="Lucas Souza"
        onApplyBatch={vi.fn()}
        onAnswerCurrent={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Contar do meu jeito/i }));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Tapa os ouvidos sempre' } });
    fireEvent.click(screen.getByRole('button', { name: /Enviar para a Vela/i }));

    await waitFor(() => expect(screen.getByTestId('generative-extract-card')).toBeInTheDocument());
    expect(screen.getByRole('button', { name: /Lucas tapa os ouvidos/ })).toBeInTheDocument();
    expect(screen.queryByText(/\{crianca\}/)).not.toBeInTheDocument();
  });

  it('explains the current question and lets the caregiver tap an example to answer', async () => {
    mockConverse.mockResolvedValue({
      empathyReply: 'Claro, te explico sem pressa.',
      extracted: [],
      clarification: 'Quer saber se sons como liquidificador ou secador fazem ele tapar os ouvidos.',
      suggestedReplies: ['Quase sempre', 'Às vezes'],
    });

    const onAnswerCurrent = vi.fn();
    render(
      <FreeTalkPanel
        submissionId="sub-1"
        field={field}
        schema={schema}
        childName="Lucas"
        onApplyBatch={vi.fn()}
        onAnswerCurrent={onAnswerCurrent}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Como assim\?/i }));
    await waitFor(() => expect(screen.getByText(/liquidificador ou secador/i)).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: 'Quase sempre' }));
    expect(onAnswerCurrent).toHaveBeenCalledWith('always');
  });

  it('personalizes {crianca} placeholders in extracted chip labels and shows skip count', async () => {
    mockConverse.mockResolvedValue({
      empathyReply: 'Anotado sobre {crianca}!',
      extracted: [
        { fieldId: 'f_sound', fieldLabel: '{crianca} se incomoda com sons', value: 'always', displayLabel: 'Quase sempre' },
        { fieldId: 'f_sleep', fieldLabel: 'Sono de {crianca}', value: '21:00', displayLabel: '21h' },
      ],
      clarification: null,
      suggestedReplies: [],
    });

    render(
      <FreeTalkPanel
        submissionId="sub-1"
        field={field}
        schema={schema}
        childName="Lucas Silva"
        onApplyBatch={vi.fn()}
        onAnswerCurrent={vi.fn()}
      />,
    );

    expect(screen.getByTestId('free-talk-companion-bar')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Contar do meu jeito/i }));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Dorme às 21h' } });
    fireEvent.click(screen.getByRole('button', { name: /Enviar para a Vela/i }));

    await waitFor(() => expect(screen.getByTestId('generative-extract-card')).toBeInTheDocument());
    expect(screen.queryByText(/\{crianca\}/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Lucas se incomoda com sons/i)).toBeInTheDocument();
    expect(screen.getByText(/Sono de Lucas/i)).toBeInTheDocument();
    expect(screen.getByTestId('generative-skip-count')).toHaveTextContent('Pula 2 perguntas');

    // Unchecking one updates the skip count to singular
    fireEvent.click(screen.getByRole('button', { name: /Sono de Lucas/i }));
    expect(screen.getByTestId('generative-skip-count')).toHaveTextContent('Pula 1 pergunta');
  });

  it('allows inline editing of both choice and text extracted chips before confirming', async () => {
    mockConverse.mockResolvedValue({
      empathyReply: 'Entendi!',
      extracted: [
        { fieldId: 'f_sound', fieldLabel: 'Barulhos altos', value: 'always', displayLabel: 'Quase sempre' },
        { fieldId: 'f_sleep', fieldLabel: 'Horário de dormir', value: '21:00', displayLabel: '21h' },
      ],
      clarification: null,
      suggestedReplies: [],
    });

    const onApplyBatch = vi.fn();
    render(
      <FreeTalkPanel
        submissionId="sub-1"
        field={field}
        schema={schema}
        childName="Lucas"
        onApplyBatch={onApplyBatch}
        onAnswerCurrent={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Contar do meu jeito/i }));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Sons e sono' } });
    fireEvent.click(screen.getByRole('button', { name: /Enviar para a Vela/i }));

    await waitFor(() => expect(screen.getByTestId('generative-extract-card')).toBeInTheDocument());

    // Inline edit single_choice chip (f_sound): switch from "Quase sempre" to "Às vezes"
    fireEvent.click(screen.getByTestId('edit-extracted-f_sound'));
    fireEvent.click(screen.getByRole('button', { name: 'Às vezes' }));
    expect(screen.getByRole('button', { name: /Barulhos altos: Às vezes/i })).toBeInTheDocument();

    // Inline edit free-text chip (f_sleep): change "21:00" to "20:30"
    fireEvent.click(screen.getByTestId('edit-extracted-f_sleep'));
    const editInput = screen.getByRole('textbox', { name: 'Horário de dormir' });
    fireEvent.change(editInput, { target: { value: '20:30' } });
    fireEvent.click(screen.getByRole('button', { name: /Salvar ajuste/i }));
    expect(screen.getByRole('button', { name: /Horário de dormir: 20:30/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Confirmar 2 respostas/i }));
    expect(onApplyBatch).toHaveBeenCalledWith({ f_sound: 'sometimes', f_sleep: '20:30' });
  });

  it('respects reducedMotion preference on the generative confirmation card', async () => {
    document.documentElement.dataset.reducedMotion = 'true';
    try {
      mockConverse.mockResolvedValue({
        empathyReply: 'Entendi!',
        extracted: [
          { fieldId: 'f_sound', fieldLabel: 'Barulhos altos', value: 'always', displayLabel: 'Quase sempre' },
        ],
        clarification: null,
        suggestedReplies: [],
      });

      render(
        <FreeTalkPanel
          submissionId="sub-1"
          field={field}
          schema={schema}
          childName="Lucas"
          onApplyBatch={vi.fn()}
          onAnswerCurrent={vi.fn()}
        />,
      );

      fireEvent.click(screen.getByRole('button', { name: /Contar do meu jeito/i }));
      fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Sempre' } });
      fireEvent.click(screen.getByRole('button', { name: /Enviar para a Vela/i }));

      const card = await waitFor(() => screen.getByTestId('generative-extract-card'));
      expect(card).not.toHaveClass('vg-msg-in');
    } finally {
      delete document.documentElement.dataset.reducedMotion;
    }
  });

  it('auto-scrolls the free-talk composer into view when opened, respecting reducedMotion', () => {
    const scrollSpy = vi.fn();
    Element.prototype.scrollIntoView = scrollSpy;

    render(
      <FreeTalkPanel
        submissionId="sub-1"
        field={field}
        schema={schema}
        childName="Lucas"
        onApplyBatch={vi.fn()}
        onAnswerCurrent={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Contar do meu jeito/i }));
    expect(scrollSpy).toHaveBeenCalledWith({ block: 'nearest', behavior: 'smooth' });
  });

  it('preserves the typed message and keeps the composer open when extraction returns 0 matches', async () => {
    mockConverse.mockResolvedValue({
      empathyReply: 'Não achei campos específicos ainda, pode detalhar?',
      extracted: [],
      clarification: null,
      suggestedReplies: [],
    });

    render(
      <FreeTalkPanel
        submissionId="sub-1"
        field={field}
        schema={schema}
        childName="Lucas"
        onApplyBatch={vi.fn()}
        onAnswerCurrent={vi.fn()}
      />,
    );

    const paragraph = 'Hoje ele ficou muito agitado na volta da escola e não quis jantar.';
    fireEvent.click(screen.getByRole('button', { name: /Contar do meu jeito/i }));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: paragraph } });
    fireEvent.click(screen.getByRole('button', { name: /Enviar para a Vela/i }));

    await waitFor(() => expect(screen.getByText(/Não achei campos específicos/i)).toBeInTheDocument());
    expect(screen.getByRole('textbox')).toHaveValue(paragraph);
  });
});
