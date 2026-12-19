import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import i18n from '../../i18n';
import type { AudioRecording } from '../../hooks/useAudioRecorder';
import DailyReportRecorder from './DailyReportRecorder';

const recorderMock = vi.hoisted(() => ({
  isRecording: true,
  seconds: 12,
  error: null as string | null,
  start: vi.fn(async () => true),
  stop: vi.fn<() => Promise<AudioRecording | null>>(),
  cancel: vi.fn(),
  getStream: vi.fn(() => null),
}));

vi.mock('../../hooks/useAudioRecorder', () => ({
  MAX_RECORDING_SECONDS: 600,
  isAudioRecordingSupported: () => true,
  formatDuration: (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`,
  useAudioRecorder: () => recorderMock,
}));

describe('DailyReportRecorder retry & preservation', () => {
  const sampleRecording: AudioRecording = {
    blob: new Blob(['audio-data'], { type: 'audio/webm' }),
    mimeType: 'audio/webm',
    durationSeconds: 12,
  };

  beforeEach(async () => {
    await i18n.changeLanguage('pt-BR');
    vi.clearAllMocks();
    recorderMock.isRecording = true;
    recorderMock.seconds = 12;
    recorderMock.error = null;
    recorderMock.stop.mockResolvedValue(sampleRecording);
    if (!URL.createObjectURL) {
      Object.defineProperty(URL, 'createObjectURL', { value: vi.fn(() => 'blob:mock-audio'), configurable: true });
    } else {
      vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-audio');
    }
    if (!URL.revokeObjectURL) {
      Object.defineProperty(URL, 'revokeObjectURL', { value: vi.fn(), configurable: true });
    } else {
      vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    }
  });

  it('keeps the recording on upload failure, allows retry, and closes on success', async () => {
    const onFinish = vi
      .fn()
      .mockRejectedValueOnce(new Error('network down'))
      .mockResolvedValueOnce(undefined);
    const onClose = vi.fn();

    const { rerender } = render(
      <DailyReportRecorder
        isOpen
        onClose={onClose}
        onFinish={onFinish}
        reportDate="2026-12-19"
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Parar e enviar' }));

    expect(await screen.findByText('Não foi possível enviar a gravação. Verifique a conexão e tente de novo.')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();

    // Simulate recorder returning to idle after stop()
    recorderMock.isRecording = false;
    recorderMock.seconds = 0;
    rerender(
      <DailyReportRecorder
        isOpen
        onClose={onClose}
        onFinish={onFinish}
        reportDate="2026-12-19"
      />,
    );

    expect(screen.getByRole('button', { name: 'Tentar enviar de novo' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Baixar áudio' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Descartar e gravar de novo' })).toBeInTheDocument();
    expect(screen.getByText('00:12')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Tentar enviar de novo' }));

    await waitFor(() => expect(onFinish).toHaveBeenCalledTimes(2));
    expect(onFinish).toHaveBeenNthCalledWith(2, sampleRecording);
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it('lets the user explicitly discard the saved recording before re-recording', async () => {
    const onFinish = vi.fn().mockRejectedValueOnce(new Error('offline'));
    const { rerender } = render(
      <DailyReportRecorder
        isOpen
        onClose={vi.fn()}
        onFinish={onFinish}
        reportDate="2026-12-19"
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Parar e enviar' }));
    await screen.findByText('Não foi possível enviar a gravação. Verifique a conexão e tente de novo.');

    recorderMock.isRecording = false;
    recorderMock.seconds = 0;
    rerender(
      <DailyReportRecorder
        isOpen
        onClose={vi.fn()}
        onFinish={onFinish}
        reportDate="2026-12-19"
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Descartar e gravar de novo' }));
    expect(screen.getByRole('button', { name: 'Começar a gravar' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Tentar enviar de novo' })).not.toBeInTheDocument();
  });
});
