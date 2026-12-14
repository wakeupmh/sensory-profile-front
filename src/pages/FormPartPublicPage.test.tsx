import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const getPublic = vi.fn();
const answerPublic = vi.fn();
vi.mock('../services/api', () => ({
  smartFormPartApi: {
    getPublic: (...a: unknown[]) => getPublic(...a),
    answerPublic: (...a: unknown[]) => answerPublic(...a),
  },
}));

import FormPartPublicPage from './FormPartPublicPage';

function renderAt(token: string) {
  return render(
    <MemoryRouter initialEntries={[`/f/${token}`]}>
      <Routes><Route path="/f/:token" element={<FormPartPublicPage />} /></Routes>
    </MemoryRouter>,
  );
}

const part = {
  formTitle: 'Anamnese',
  childFirstName: 'Lia',
  recipientLabel: 'Avó',
  answered: false,
  expiresAt: '2026-12-28T00:00:00Z',
  questions: [
    { id: 'q1', type: 'boolean', question: 'Lia dorme bem?', options: [] },
    { id: 'q2', type: 'textarea', question: 'Como é a rotina?', options: [] },
  ],
};

beforeEach(() => {
  getPublic.mockReset();
  answerPublic.mockReset();
  window.scrollTo = vi.fn();
});

describe('FormPartPublicPage (pedir a outra pessoa)', () => {
  it('mostra só as perguntas escolhidas e envia as respostas', async () => {
    getPublic.mockResolvedValue(part);
    answerPublic.mockResolvedValue(undefined);
    renderAt('tok');
    expect(await screen.findByText('Lia dorme bem?')).toBeInTheDocument();
    expect(screen.getByText('Como é a rotina?')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Enviar respostas' }));
    expect(await screen.findByText('Responda pelo menos uma pergunta.')).toBeInTheDocument();
    expect(answerPublic).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('radio', { name: 'Sim' }));
    await userEvent.click(screen.getByRole('button', { name: 'Enviar respostas' }));
    expect(answerPublic).toHaveBeenCalledWith('tok', { q1: true });
    expect(await screen.findByText(/Obrigado!/)).toBeInTheDocument();
  });

  it('link já respondido não mostra as perguntas', async () => {
    getPublic.mockResolvedValue({ ...part, answered: true });
    renderAt('tok');
    expect(await screen.findByText('Este pedido já foi respondido. Obrigado!')).toBeInTheDocument();
    expect(screen.queryByText('Lia dorme bem?')).not.toBeInTheDocument();
  });

  it('link vencido: mensagem calma', async () => {
    getPublic.mockRejectedValue({ response: { status: 410 } });
    renderAt('old');
    expect(await screen.findByText('Este link venceu ou foi cancelado.')).toBeInTheDocument();
  });
});
