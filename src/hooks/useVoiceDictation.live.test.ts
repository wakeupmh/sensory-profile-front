import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { LiveResult } from '../services/liveTranscription/liveSession';

const create = vi.fn();
const uploadAudio = vi.fn();
const startTranscription = vi.fn();
const get = vi.fn();
const startLive = vi.fn();
const polish = vi.fn();

vi.mock('../services/api', () => ({
  voiceNoteApi: {
    create: (...a: unknown[]) => create(...a),
    uploadAudio: (...a: unknown[]) => uploadAudio(...a),
    startTranscription: (...a: unknown[]) => startTranscription(...a),
    get: (...a: unknown[]) => get(...a),
    startLive: (...a: unknown[]) => startLive(...a),
    polish: (...a: unknown[]) => polish(...a),
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuthContext: () => ({ getToken: async () => 'token' }),
}));

const STREAM = {} as MediaStream;
const recorderStop = vi.fn();
const recorderCancel = vi.fn();
vi.mock('./useAudioRecorder', async () => {
  const actual = await vi.importActual<typeof import('./useAudioRecorder')>('./useAudioRecorder');
  return {
    ...actual,
    isAudioRecordingSupported: () => true,
    useAudioRecorder: () => ({
      isRecording: false,
      seconds: 3,
      error: null,
      start: async () => true,
      stop: recorderStop,
      cancel: recorderCancel,
      getStream: () => STREAM,
    }),
  };
});

vi.mock('../services/liveTranscription/audioTap', () => ({
  isLiveCaptureSupported: () => true,
  createWorkletTap: vi.fn(async () => ({ sampleRate: 48000, onSamples: () => {}, stop: async () => {} })),
}));

let liveResult: LiveResult = { ok: true, text: '' };
let heard: ((t: string) => void) | null = null;
const endAudio = vi.fn(async () => {});
const abort = vi.fn();
const order: string[] = [];
vi.mock('../services/liveTranscription/liveSession', () => ({
  startLiveSession: (opts: { onText: (t: string) => void; getUrl: () => Promise<string> }) => {
    heard = opts.onText;
    void opts.getUrl();
    return {
      endAudio: async () => {
        order.push('endAudio');
        await endAudio();
      },
      result: async () => liveResult,
      abort,
    };
  },
}));

class FakeAudioContext {
  resume = vi.fn(async () => {});
  close = vi.fn(async () => {});
}
vi.stubGlobal('AudioContext', FakeAudioContext);

const { useVoiceDictation } = await import('./useVoiceDictation');

const RECORDING = { blob: new Blob(['x']), mimeType: 'audio/webm', durationSeconds: 3 };

beforeEach(() => {
  vi.clearAllMocks();
  order.length = 0;
  heard = null;
  startLive.mockResolvedValue({ url: 'wss://x', sampleRate: 16000, expiresAt: 'z' });
  recorderStop.mockImplementation(async () => {
    order.push('recorderStop');
    return RECORDING;
  });
  create.mockResolvedValue({ note: { id: 'v1' }, uploadUrl: 'https://s3.example/put' });
  uploadAudio.mockResolvedValue(undefined);
  startTranscription.mockResolvedValue({ id: 'v1', status: 'transcribing' });
  get.mockResolvedValue({ id: 'v1', status: 'ready', transcript: 'do arquivo', error: null });
});

async function dictate(onText = vi.fn()) {
  const hook = renderHook(() => useVoiceDictation(onText));
  await act(async () => {
    await hook.result.current.start();
  });
  return { ...hook, onText };
}

describe('useVoiceDictation — live', () => {
  it('shows the words as they are heard, then inserts the polished text without uploading anything', async () => {
    liveResult = { ok: true, text: 'dormiu mal acordou tres vezes' };
    polish.mockResolvedValue({ text: 'Dormiu mal, acordou três vezes.' });
    const { result, onText } = await dictate();

    act(() => heard?.('dormiu mal'));
    expect(result.current.liveText).toBe('dormiu mal');
    expect(startLive).toHaveBeenCalledWith('token');

    await act(async () => {
      await result.current.stop();
    });

    expect(order).toEqual(['endAudio', 'recorderStop']);
    expect(polish).toHaveBeenCalledWith('token', 'dormiu mal acordou tres vezes', expect.any(AbortSignal));
    expect(onText).toHaveBeenCalledWith('Dormiu mal, acordou três vezes.');
    expect(create).not.toHaveBeenCalled();
    expect(uploadAudio).not.toHaveBeenCalled();
    expect(result.current.state).toBe('idle');
    expect(result.current.liveText).toBe('');
  });

  it('when the punctuation pass fails, the text goes in as heard', async () => {
    liveResult = { ok: true, text: 'dormiu mal' };
    polish.mockRejectedValue(new Error('503'));
    const { result, onText } = await dictate();
    await act(async () => {
      await result.current.stop();
    });
    expect(onText).toHaveBeenCalledWith('dormiu mal');
  });

  it('when live fails, the full recording is uploaded and transcribed as before', async () => {
    liveResult = { ok: false, reason: 'socket error' };
    const { result, onText } = await dictate();
    await act(async () => {
      await result.current.stop();
    });
    await waitFor(() => expect(onText).toHaveBeenCalledWith('do arquivo'), { timeout: 4000 });
    expect(uploadAudio).toHaveBeenCalledWith('https://s3.example/put', RECORDING.blob, 'audio/webm');
    expect(polish).not.toHaveBeenCalled();
  });

  it('silence: says nothing was heard and offers to retry with the recording', async () => {
    liveResult = { ok: true, text: '   ' };
    const { result, onText } = await dictate();
    await act(async () => {
      await result.current.stop();
    });
    expect(onText).not.toHaveBeenCalled();
    expect(result.current.error).toMatch(/Não ouvi|didn't hear/);
    expect(result.current.canRetry).toBe(true);
  });

  it('cancel drops the live session', async () => {
    const { result } = await dictate();
    act(() => result.current.cancel());
    expect(abort).toHaveBeenCalled();
    expect(recorderCancel).toHaveBeenCalled();
  });
});
