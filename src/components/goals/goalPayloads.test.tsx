import { beforeAll, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import i18n from '../../i18n';
import GoalForm from './GoalForm';
import GoalProgressForm from './GoalProgressForm';

/**
 * Os nomes dos campos são o contrato com o backend (goalValidation.ts): o zod
 * de lá descarta chaves desconhecidas em silêncio, então um nome errado não
 * dá erro — a linha de base e o alvo simplesmente nunca eram gravados.
 */

vi.mock('../../context/AuthContext', () => ({
  useAuthContext: () => ({ getToken: vi.fn().mockResolvedValue('t') }),
}));
vi.mock('../../services/api', () => ({
  therapyApi: { getSessions: vi.fn().mockResolvedValue({ data: [] }) },
}));

beforeAll(async () => {
  await i18n.changeLanguage('pt-BR');
});

describe('payloads de metas', () => {
  it('uma meta nova é acompanhada pela ajuda que precisa, sem inventar números', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<GoalForm childId="c1" onSubmit={onSubmit} onCancel={() => {}} />);

    await userEvent.type(screen.getByLabelText(/O que a criança vai conseguir fazer/), 'Escovar os dentes');
    await userEvent.click(screen.getByRole('button', { name: 'Autocuidado' }));
    await userEvent.click(screen.getByRole('button', { name: /salvar/i }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Escovar os dentes', domain: 'autocuidado', measure: 'support', baselineValue: null, targetValue: 4, unit: null }),
    );
  });

  it('com números, envia baselineValue, targetValue e masteryCriteria', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<GoalForm childId="c1" onSubmit={onSubmit} onCancel={() => {}} />);

    await userEvent.type(screen.getByLabelText(/O que a criança vai conseguir fazer/), 'Pedir água');
    await userEvent.click(screen.getByRole('radio', { name: /Com números/ }));
    await userEvent.clear(screen.getByLabelText('Hoje está em'));
    await userEvent.type(screen.getByLabelText('Hoje está em'), '2');
    await userEvent.type(screen.getByLabelText(/Quer chegar a/), '10');
    await userEvent.type(screen.getByLabelText(/critério/i), '3 de 5 tentativas');
    await userEvent.click(screen.getByRole('button', { name: /salvar/i }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ measure: 'number', baselineValue: 2, targetValue: 10, masteryCriteria: '3 de 5 tentativas' }),
    );
  });

  it('com números, só deixa salvar quando há um alvo', async () => {
    const onSubmit = vi.fn();
    render(<GoalForm childId="c1" onSubmit={onSubmit} onCancel={() => {}} />);
    await userEvent.type(screen.getByLabelText(/O que a criança vai conseguir fazer/), 'Pedir água');
    await userEvent.click(screen.getByRole('radio', { name: /Com números/ }));
    expect(screen.getByRole('button', { name: /salvar/i })).toBeDisabled();
  });

  it('o progresso envia recordedAt no dia escolhido', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<GoalProgressForm isOpen onClose={() => {}} childId="c1" onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText(/valor/i), '4');
    const date = screen.getByLabelText(/data/i);
    await userEvent.clear(date);
    await userEvent.type(date, '2026-11-21');
    await userEvent.click(screen.getByRole('button', { name: /salvar/i }));

    const payload = onSubmit.mock.calls[0][0];
    expect(payload).toMatchObject({ value: 4 });
    // O dia local escolhido, em qualquer fuso de -11h a +11h.
    expect(new Date(payload.recordedAt).getDate()).toBe(21);
    expect(payload.recordedAt).toMatch(/Z$/);
  });

  it('numa meta por ajuda, o registro é um gesto no horizonte', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<GoalProgressForm isOpen onClose={() => {}} childId="c1" measure="support" goalTitle="Escovar os dentes" onSubmit={onSubmit} />);

    expect(screen.getByText('Escovar os dentes')).toBeInTheDocument();
    expect(screen.queryByLabelText(/valor/i)).not.toBeInTheDocument();
    // jsdom has no layout for the drag; the radio's keyboard path picks the stop.
    fireEvent.click(screen.getByRole('radio', { name: 'Sem ajuda' }));
    await act(() => new Promise((r) => setTimeout(r, 400)));
    await userEvent.click(screen.getByRole('button', { name: /salvar/i }));
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ value: 4 });
  });
});
