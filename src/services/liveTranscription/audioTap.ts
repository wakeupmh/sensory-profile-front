/** A source of microphone samples for live dictation. */
export interface AudioTap {
  readonly sampleRate: number;
  onSamples(cb: (samples: Float32Array) => void): void;
  /** Delivers whatever is still buffered, then stops listening. */
  stop(): Promise<void>;
}

export const WORKLET_URL = '/pcm-capture-worklet.js';
const FLUSH_WAIT_MS = 300;

export function isLiveCaptureSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.AudioContext !== 'undefined' &&
    typeof window.AudioWorkletNode !== 'undefined' &&
    typeof WebSocket !== 'undefined'
  );
}

/**
 * Taps the microphone stream with an AudioWorklet. The worklet only copies
 * samples out; it plays nothing (its output goes to a muted gain so the
 * browser keeps pulling it).
 */
export async function createWorkletTap(context: AudioContext, stream: MediaStream): Promise<AudioTap> {
  await context.audioWorklet.addModule(WORKLET_URL);
  const source = context.createMediaStreamSource(stream);
  const node = new AudioWorkletNode(context, 'pcm-capture');
  const mute = context.createGain();
  mute.gain.value = 0;
  source.connect(node);
  node.connect(mute);
  mute.connect(context.destination);

  let listener: (samples: Float32Array) => void = () => {};
  let flushed: (() => void) | null = null;
  node.port.onmessage = (event: MessageEvent) => {
    if (event.data === 'flushed') flushed?.();
    else if (event.data instanceof Float32Array) listener(event.data);
  };

  return {
    sampleRate: context.sampleRate,
    onSamples(cb) {
      listener = cb;
    },
    async stop() {
      await new Promise<void>((resolve) => {
        flushed = resolve;
        node.port.postMessage('flush');
        window.setTimeout(resolve, FLUSH_WAIT_MS);
      });
      node.port.onmessage = null;
      source.disconnect();
      node.disconnect();
      mute.disconnect();
    },
  };
}
