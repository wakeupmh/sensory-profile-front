import { decodeMessage, encodeAudioEvent } from './eventStream';
import { PcmDownsampler } from './pcm';
import { LiveTranscript, type TranscriptEvent } from './transcript';
import type { AudioTap } from './audioTap';

/** ~100 ms of 16 kHz 16-bit audio per message, as AWS recommends. */
const CHUNK_BYTES = 3200;
/** Audio kept while the socket is still opening: past this, live has failed. */
const MAX_PENDING_BYTES = 16_000 * 2 * 60;
const CONNECT_TIMEOUT_MS = 8000;
/** After the end of the audio, how long Transcribe has to send the last words. */
const CLOSE_TIMEOUT_MS = 8000;

export type LiveResult = { ok: true; text: string } | { ok: false; reason: string };

export interface LiveSession {
  /** Stops capturing and tells Transcribe the audio is over. */
  endAudio(): Promise<void>;
  /** Resolves once Transcribe has sent the last words and closed. */
  result(): Promise<LiveResult>;
  /** Drops everything: the caregiver cancelled. */
  abort(): void;
}

export interface LiveSessionOptions {
  tap: AudioTap;
  /** Fetches the presigned URL; may take a moment, audio is buffered meanwhile. */
  getUrl: () => Promise<string>;
  onText: (text: string) => void;
  createSocket?: (url: string) => WebSocket;
}

/**
 * One live dictation: microphone → 16 kHz PCM → Transcribe over WebSocket,
 * with the running text reported as it is heard.
 *
 * Audio starts flowing into a buffer at once, before the socket is open, so
 * the first words are never lost to connection time. Any failure (URL,
 * socket, AWS exception, socket not closing cleanly) ends as `ok: false`;
 * the caller keeps a full recording and falls back to uploading it.
 */
export function startLiveSession(options: LiveSessionOptions): LiveSession {
  const { tap, onText } = options;
  const createSocket = options.createSocket ?? ((url: string) => new WebSocket(url));
  const transcript = new LiveTranscript();
  const downsampler = new PcmDownsampler(tap.sampleRate);

  let socket: WebSocket | null = null;
  let failure: string | null = null;
  let aborted = false;
  let audioEnded = false;
  let pending: Uint8Array[] = [];
  let pendingBytes = 0;
  let unsent = new Uint8Array(0);

  let resolveResult!: (r: LiveResult) => void;
  const resultPromise = new Promise<LiveResult>((resolve) => {
    resolveResult = resolve;
  });
  let settled = false;
  let closeTimer: number | undefined;
  const settle = (r: LiveResult) => {
    if (settled) return;
    settled = true;
    window.clearTimeout(connectTimer);
    window.clearTimeout(closeTimer);
    resolveResult(r);
  };
  const fail = (reason: string) => {
    if (failure) return;
    failure = reason;
    pending = [];
    try {
      socket?.close();
    } catch {
      // already closing
    }
    settle({ ok: false, reason });
  };

  const connectTimer = window.setTimeout(() => fail('connect timeout'), CONNECT_TIMEOUT_MS);

  const send = (bytes: Uint8Array) => {
    if (failure || aborted) return;
    if (socket && socket.readyState === WebSocket.OPEN) {
      socket.send(encodeAudioEvent(bytes));
      return;
    }
    pending.push(bytes);
    pendingBytes += bytes.length;
    if (pendingBytes > MAX_PENDING_BYTES) fail('socket never opened');
  };

  const queue = (pcm: Uint8Array) => {
    const joined = new Uint8Array(unsent.length + pcm.length);
    joined.set(unsent);
    joined.set(pcm, unsent.length);
    let offset = 0;
    while (joined.length - offset >= CHUNK_BYTES) {
      send(joined.subarray(offset, offset + CHUNK_BYTES).slice());
      offset += CHUNK_BYTES;
    }
    unsent = joined.slice(offset);
  };

  tap.onSamples((samples) => {
    if (!audioEnded) queue(downsampler.push(samples));
  });

  const sendEnd = () => {
    if (unsent.length > 0) send(unsent);
    unsent = new Uint8Array(0);
    send(new Uint8Array(0)); // an empty AudioEvent ends the stream
  };

  options
    .getUrl()
    .then((url) => {
      if (failure || aborted) return;
      const ws = createSocket(url);
      socket = ws;
      ws.binaryType = 'arraybuffer';
      ws.onopen = () => {
        window.clearTimeout(connectTimer);
        for (const chunk of pending) ws.send(encodeAudioEvent(chunk));
        pending = [];
        pendingBytes = 0;
        if (audioEnded) sendEnd();
      };
      ws.onmessage = (event: MessageEvent) => {
        try {
          const message = decodeMessage(event.data as ArrayBuffer);
          const type = message.headers[':message-type'];
          if (type === 'event' && message.headers[':event-type'] === 'TranscriptEvent') {
            transcript.apply(JSON.parse(new TextDecoder().decode(message.body)) as TranscriptEvent);
            onText(transcript.current);
          } else if (type === 'exception' || type === 'error') {
            fail(String(message.headers[':exception-type'] ?? message.headers[':error-code'] ?? 'exception'));
          }
        } catch {
          fail('unreadable message');
        }
      };
      // A dropped connection fires `error` before `close`, so a close that
      // gets this far, after the audio ended, is Transcribe finishing.
      ws.onerror = () => fail('socket error');
      ws.onclose = (event: CloseEvent) => {
        if (aborted) return;
        if (!audioEnded) {
          fail(`closed early ${event.code}`);
          return;
        }
        settle({ ok: true, text: transcript.final || transcript.current });
      };
    })
    .catch(() => fail('no session'));

  return {
    async endAudio() {
      if (audioEnded) return;
      await tap.stop();
      audioEnded = true;
      if (failure || aborted) return;
      if (socket && socket.readyState === WebSocket.OPEN) sendEnd();
      // Still opening: onopen sends the buffer and the end together.
      closeTimer = window.setTimeout(() => fail('close timeout'), CONNECT_TIMEOUT_MS + CLOSE_TIMEOUT_MS);
    },
    result() {
      return resultPromise;
    },
    abort() {
      aborted = true;
      void tap.stop().catch(() => {});
      try {
        socket?.close();
      } catch {
        // already closing
      }
      settle({ ok: false, reason: 'aborted' });
    },
  };
}
