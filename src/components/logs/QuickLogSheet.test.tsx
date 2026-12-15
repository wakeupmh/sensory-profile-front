import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import i18n from '../../i18n';
import QuickLogSheet from './QuickLogSheet';
import type { CreateLogPayload } from '../../types/logs';

const success = vi.fn();
const info = vi.fn();
const error = vi.fn();

vi.mock('../../context/ToastContext', () => ({
  useToast: () => ({ success, info, error }),
}));
// Microfone não existe no jsdom; o botão de ditado só atrapalharia aqui.
vi.mock('../design-system/DictateButton', () => ({
  default: () => null,
}));

function renderSheet(props: Partial<React.ComponentProps<typeof QuickLogSheet>> = {}) {
  const onSubmit = vi.fn<(payload: CreateLogPayload, photo?: File | null) => Promise<boolean | void>>().mockResolvedValue(true);
  const onClose = vi.fn();
  render(
    <QuickLogSheet
      isOpen
      onClose={onClose}
      onSubmit={onSubmit}
      childId="c1"
      defaultLogType="toileting"
      {...props}
    />,
  );
  return { onSubmit, onClose };
}

describe('QuickLogSheet date and time', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('pt-BR');
    vi.clearAllMocks();
  });

  it('shows "Agora · Mudar hora" without a required marker and hides the datetime input', () => {
    renderSheet();
    expect(screen.getByText('Agora')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mudar hora' })).toBeInTheDocument();
    expect(screen.queryByLabelText(/Data e hora/)).not.toBeInTheDocument();
    expect(screen.queryByText('*')).not.toBeInTheDocument();
  });

  it('reveals the datetime input when "Mudar hora" is tapped', () => {
    renderSheet();
    fireEvent.click(screen.getByRole('button', { name: 'Mudar hora' }));
    const input = document.getElementById('quicklog-data-hora') as HTMLInputElement;
    expect(input).toBeInTheDocument();
    expect(input.type).toBe('datetime-local');
    expect(screen.queryByRole('button', { name: 'Mudar hora' })).not.toBeInTheDocument();
  });

  it('saves the current time when the time was never changed', async () => {
    const before = Date.now();
    const { onSubmit } = renderSheet();
    fireEvent.click(screen.getByRole('button', { name: /Salvar/ }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    const [payload] = onSubmit.mock.calls[0];
    const at = Date.parse(payload.occurredAt);
    expect(at).toBeGreaterThanOrEqual(before - 1000);
    expect(at).toBeLessThanOrEqual(Date.now() + 1000);
  });

  it('saves the typed time once the user changed it', async () => {
    const { onSubmit } = renderSheet();
    fireEvent.click(screen.getByRole('button', { name: 'Mudar hora' }));
    fireEvent.change(document.getElementById('quicklog-data-hora') as HTMLInputElement, {
      target: { value: '2026-12-10T08:30' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Salvar/ }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0].occurredAt).toBe(new Date('2026-12-10T08:30').toISOString());
  });
});
