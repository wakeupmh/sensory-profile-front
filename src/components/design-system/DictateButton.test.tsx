import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { UseVoiceDictation } from '../../hooks/useVoiceDictation';

let mockDictation: UseVoiceDictation;

vi.mock('../../hooks/useVoiceDictation', () => ({
  useVoiceDictation: () => mockDictation,
}));

import DictateButton from './DictateButton';

function makeDictation(overrides: Partial<UseVoiceDictation> = {}): UseVoiceDictation {
  return {
    isSupported: true,
    state: 'idle',
    seconds: 0,
    audioLevel: 0,
    error: null,
    liveText: '',
    canRetry: false,
    retry: vi.fn(async () => {}),
    start: vi.fn(async () => {}),
    stop: vi.fn(async () => {}),
    cancel: vi.fn(),
    ...overrides,
  };
}

describe('DictateButton', () => {
  beforeEach(() => {
    mockDictation = makeDictation();
  });

  it('renders nothing when audio recording is unsupported', () => {
    mockDictation = makeDictation({ isSupported: false });
    const { container } = render(<DictateButton onText={vi.fn()} fieldLabel="observações" />);
    expect(container.firstChild).toBeNull();
  });

  it('starts dictation on tap in idle state', () => {
    const start = vi.fn(async () => {});
    mockDictation = makeDictation({ start });
    render(<DictateButton onText={vi.fn()} fieldLabel="observações" />);

    const btn = screen.getByRole('button', { name: /ditar observações/i });
    expect(btn).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(btn);
    expect(start).toHaveBeenCalledTimes(1);
  });

  it('shows elapsed timer, live waveform with voice level, live transcript, and cancel while recording', () => {
    const stop = vi.fn(async () => {});
    const cancel = vi.fn();
    mockDictation = makeDictation({
      state: 'recording',
      seconds: 12,
      audioLevel: 0.64,
      liveText: 'Hoje foi na fono e na TO',
      stop,
      cancel,
    });
    render(<DictateButton onText={vi.fn()} fieldLabel="observações" />);

    const stopBtn = screen.getByRole('button', { name: /parar o ditado de observações/i });
    expect(stopBtn).toHaveAttribute('aria-pressed', 'true');
    expect(stopBtn).toHaveTextContent('0:12');

    const wave = screen.getByTestId('dictate-wave');
    expect(wave).toHaveClass('dictate-wave--listening');
    expect(wave.style.getPropertyValue('--voice-level')).toBe('0.64');

    expect(screen.getByTestId('dictate-live')).toHaveTextContent('Hoje foi na fono e na TO');

    const cancelBtn = screen.getByRole('button', { name: /cancelar o ditado de observações/i });
    fireEvent.click(cancelBtn);
    expect(cancel).toHaveBeenCalledTimes(1);

    fireEvent.click(stopBtn);
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it('shows busy breathing indicator and allows cancelling while transcribing', () => {
    const cancel = vi.fn();
    mockDictation = makeDictation({
      state: 'transcribing',
      cancel,
    });
    render(<DictateButton onText={vi.fn()} fieldLabel="observações" />);

    const mainBtn = screen.getByRole('button', { name: /ditar observações/i });
    expect(mainBtn).toBeDisabled();
    expect(screen.getByTestId('dictate-wave')).toHaveClass('dictate-wave--busy');

    const cancelBtn = screen.getByRole('button', { name: /cancelar o ditado de observações/i });
    fireEvent.click(cancelBtn);
    expect(cancel).toHaveBeenCalledTimes(1);
  });

  it('offers instant retry when a saved recording can be resent, or record again when not', () => {
    const retry = vi.fn(async () => {});
    const start = vi.fn(async () => {});
    mockDictation = makeDictation({
      error: 'Não foi possível transcrever o áudio. Verifique a conexão.',
      canRetry: true,
      retry,
      start,
    });
    const { rerender } = render(<DictateButton onText={vi.fn()} fieldLabel="observações" />);

    const retryBtn = screen.getByRole('button', { name: /tentar de novo/i });
    fireEvent.click(retryBtn);
    expect(retry).toHaveBeenCalledTimes(1);

    mockDictation = makeDictation({
      error: 'Nada foi gravado.',
      canRetry: false,
      retry,
      start,
    });
    rerender(<DictateButton onText={vi.fn()} fieldLabel="observações" />);

    const recordAgainBtn = screen.getByRole('button', { name: /gravar de novo/i });
    fireEvent.click(recordAgainBtn);
    expect(start).toHaveBeenCalledTimes(1);
  });
});
