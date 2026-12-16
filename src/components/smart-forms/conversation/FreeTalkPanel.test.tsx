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
});
