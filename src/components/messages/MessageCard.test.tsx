import { beforeAll, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import i18n from '../../i18n';
import MessageCard from './MessageCard';

vi.mock('../design-system/DictateButton', () => ({ default: () => null }));

beforeAll(async () => {
  await i18n.changeLanguage('pt-BR');
});

const field = () => screen.getByRole('textbox', { name: 'Texto: Escola' });

describe('MessageCard', () => {
  it('segue o texto novo enquanto a pessoa não mexeu', () => {
    const { rerender } = render(<MessageCard title="Escola" source="Olá." />);
    rerender(<MessageCard title="Escola" source="Olá. Ana toma Risperidona." />);
    expect(field()).toHaveValue('Olá. Ana toma Risperidona.');
  });

  it('não apaga o que a pessoa digitou quando os dados chegam depois', () => {
    const { rerender } = render(<MessageCard title="Escola" source="Olá." />);
    fireEvent.change(field(), { target: { value: 'Olá, professora.' } });
    rerender(<MessageCard title="Escola" source="Olá. Ana toma Risperidona." />);
    expect(field()).toHaveValue('Olá, professora.');
  });

  it('quando o aparelho recusa o envio, sugere copiar em vez de falhar calado', async () => {
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: vi.fn(async () => { throw new DOMException('no', 'NotAllowedError'); }),
    });
    render(<MessageCard title="Escola" source="Olá." />);
    fireEvent.click(screen.getByRole('button', { name: 'Enviar' }));
    await waitFor(() => expect(screen.getByText('Este aparelho não permite enviar daqui. Use Copiar.')).toBeInTheDocument());
    Object.defineProperty(navigator, 'share', { configurable: true, value: undefined });
  });
});
