import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { decodeMessage, encodeMessage } from './eventStream';
import { startLiveSession } from './liveSession';
import type { AudioTap } from './audioTap';

class FakeSocket {
  static OPEN = 1;
  readyState = 0;
  binaryType = '';
  sent: Uint8Array[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: ArrayBuffer }) => void) | null = null;
  onerror: (() => void) | null = null;
  onclose: ((e: { code: number }) => void) | null = null;
  constructor(public url: string) {}
  send(b: Uint8Array) {
    this.sent.push(b);
  }
  close() {
    this.readyState = 3;
  }
  open() {
    this.readyState = 1;
    this.onopen?.();
  }
  transcript(id: string, text: string, partial: boolean) {
    const body = new TextEncoder().encode(
      JSON.stringify({ Transcript: { Results: [{ ResultId: id, IsPartial: partial, Alternatives: [{ Transcript: text }] }] } }),
    );
    const bytes = encodeMessage({ ':message-type': 'event', ':event-type': 'TranscriptEvent', ':content-type': 'application/json' }, body);
    this.onmessage?.({ data: bytes.buffer as ArrayBuffer });
  }
  exception(type: string) {
    const bytes = encodeMessage({ ':message-type': 'exception', ':exception-type': type }, new TextEncoder().encode('{}'));
    this.onmessage?.({ data: bytes.buffer as ArrayBuffer });
  }
}

function fakeTap(rate = 48_000) {
  let cb: (s: Float32Array) => void = () => {};
  const tap: AudioTap & { feed: (n: number) => void } = {
    sampleRate: rate,
    onSamples: (c) => {
      cb = c;
    },
    stop: vi.fn(async () => {}),
    feed: (n) => cb(new Float32Array(n).fill(0.1)),
  };
  return tap;
}

const flush = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

describe('startLiveSession', () => {
  let socket: FakeSocket;
  const createSocket = (url: string) => {
    socket = new FakeSocket(url);
    return socket as unknown as WebSocket;
  };
  beforeEach(() => {
    vi.stubGlobal('WebSocket', FakeSocket);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('buffers the first words while connecting, then streams and returns the final text', async () => {
    const tap = fakeTap();
    const onText = vi.fn();
    const session = startLiveSession({ tap, getUrl: async () => 'wss://x', onText, createSocket });
    tap.feed(48_000); // 1 s spoken before the socket opens
    await flush();
    socket.open();
    // 1 s at 16 kHz = 32 000 bytes = 10 chunks of 100 ms
    expect(socket.sent).toHaveLength(10);
    expect(decodeMessage(socket.sent[0]).headers[':event-type']).toBe('AudioEvent');

    socket.transcript('a', 'Dormiu', true);
    expect(onText).toHaveBeenLastCalledWith('Dormiu');
    socket.transcript('a', 'Dormiu mal.', false);

    tap.feed(4_800); // 100 ms more
    await session.endAudio();
    const last = decodeMessage(socket.sent[socket.sent.length - 1]);
    expect(last.body.length).toBe(0); // end of stream
    socket.onclose?.({ code: 1000 });

    await expect(session.result()).resolves.toEqual({ ok: true, text: 'Dormiu mal.' });
  });

  it('ending before the socket opens still sends everything, then the end', async () => {
    const tap = fakeTap();
    const session = startLiveSession({ tap, getUrl: async () => 'wss://x', onText: () => {}, createSocket });
    tap.feed(9_600);
    await flush();
    await session.endAudio();
    expect(socket.sent).toHaveLength(0);
    socket.open();
    const bodies = socket.sent.map((b) => decodeMessage(b).body.length);
    expect(bodies.reduce((a, b) => a + b, 0)).toBe(6400); // 200 ms at 16 kHz
    expect(bodies[bodies.length - 1]).toBe(0);
  });

  it('an AWS exception fails the session so the caller uploads the recording', async () => {
    const tap = fakeTap();
    const session = startLiveSession({ tap, getUrl: async () => 'wss://x', onText: () => {}, createSocket });
    await flush();
    socket.open();
    socket.exception('BadRequestException');
    await expect(session.result()).resolves.toEqual({ ok: false, reason: 'BadRequestException' });
  });

  it('a connection that drops mid-dictation fails, even with text already heard', async () => {
    const tap = fakeTap();
    const session = startLiveSession({ tap, getUrl: async () => 'wss://x', onText: () => {}, createSocket });
    await flush();
    socket.open();
    socket.transcript('a', 'Dormiu', false);
    socket.onerror?.();
    socket.onclose?.({ code: 1006 });
    const r = await session.result();
    expect(r.ok).toBe(false);
  });

  it('no URL (live switched off, no consent, offline) fails without opening a socket', async () => {
    const tap = fakeTap();
    const createSpy = vi.fn(createSocket);
    const session = startLiveSession({ tap, getUrl: () => Promise.reject(new Error('503')), onText: () => {}, createSocket: createSpy });
    await expect(session.result()).resolves.toEqual({ ok: false, reason: 'no session' });
    expect(createSpy).not.toHaveBeenCalled();
  });

  it('a socket that never opens times out', async () => {
    vi.useFakeTimers();
    const tap = fakeTap();
    const session = startLiveSession({ tap, getUrl: async () => 'wss://x', onText: () => {}, createSocket });
    await vi.advanceTimersByTimeAsync(8001);
    await expect(session.result()).resolves.toEqual({ ok: false, reason: 'connect timeout' });
  });

  it('abort stops the microphone tap and settles as not ok', async () => {
    const tap = fakeTap();
    const session = startLiveSession({ tap, getUrl: async () => 'wss://x', onText: () => {}, createSocket });
    await flush();
    session.abort();
    expect(tap.stop).toHaveBeenCalled();
    await expect(session.result()).resolves.toEqual({ ok: false, reason: 'aborted' });
  });
});
