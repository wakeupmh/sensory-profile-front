import { describe, expect, it } from 'vitest';
import { EventStreamCodec } from '@smithy/eventstream-codec';
import { fromUtf8, toUtf8 } from '@smithy/util-utf8';
import { crc32, decodeMessage, encodeAudioEvent, encodeMessage, EventStreamError } from './eventStream';
import { PcmDownsampler, toPcm16 } from './pcm';
import { LiveTranscript } from './transcript';

const sdk = new EventStreamCodec(toUtf8, fromUtf8);

describe('event stream codec', () => {
  it('crc32 matches the standard check value', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
  });

  it('encodes an AudioEvent byte-for-byte like the AWS SDK', () => {
    const pcm = new Uint8Array([1, 2, 3, 4, 250, 251]);
    const ours = encodeAudioEvent(pcm);
    const theirs = sdk.encode({
      headers: {
        ':content-type': { type: 'string', value: 'application/octet-stream' },
        ':event-type': { type: 'string', value: 'AudioEvent' },
        ':message-type': { type: 'string', value: 'event' },
      },
      body: pcm,
    });
    expect(Array.from(ours)).toEqual(Array.from(theirs));
  });

  it('an empty AudioEvent (end of stream) is valid too', () => {
    const decoded = sdk.decode(encodeAudioEvent(new Uint8Array(0)));
    expect(decoded.body.length).toBe(0);
    expect(decoded.headers[':event-type'].value).toBe('AudioEvent');
  });

  it('decodes what the SDK encodes, including non-string headers', () => {
    const body = fromUtf8(JSON.stringify({ Transcript: { Results: [] } }));
    const bytes = sdk.encode({
      headers: {
        ':message-type': { type: 'string', value: 'event' },
        ':event-type': { type: 'string', value: 'TranscriptEvent' },
        flag: { type: 'boolean', value: true },
        n: { type: 'integer', value: -7 },
        s: { type: 'short', value: 300 },
      },
      body,
    });
    const msg = decodeMessage(bytes);
    expect(msg.headers).toMatchObject({ ':message-type': 'event', ':event-type': 'TranscriptEvent', flag: true, n: -7, s: 300 });
    expect(toUtf8(msg.body)).toBe('{"Transcript":{"Results":[]}}');
  });

  it('refuses a corrupted message', () => {
    const bytes = encodeMessage({ a: 'b' }, new Uint8Array([9, 9, 9]));
    bytes[bytes.length - 6] ^= 0xff;
    expect(() => decodeMessage(bytes)).toThrow(EventStreamError);
  });
});

describe('PcmDownsampler', () => {
  it('48 kHz → 16 kHz yields one sample per three, across chunk boundaries', () => {
    const d = new PcmDownsampler(48_000);
    const a = d.push(new Float32Array(100));
    const b = d.push(new Float32Array(200));
    expect((a.length + b.length) / 2).toBe(100);
  });

  it('44.1 kHz keeps the long-run rate without drift', () => {
    const d = new PcmDownsampler(44_100);
    let samples = 0;
    for (let i = 0; i < 441; i++) samples += d.push(new Float32Array(100)).length / 2;
    // 44 100 input samples = 1 s = 16 000 output samples (±1 for the open window).
    expect(Math.abs(samples - 16_000)).toBeLessThanOrEqual(1);
  });

  it('averages each window and writes little-endian 16-bit', () => {
    const d = new PcmDownsampler(48_000);
    const out = d.push(new Float32Array([0.5, 0.5, 0.5, -1, -1, -1]));
    const view = new DataView(out.buffer);
    expect(view.getInt16(0, true)).toBe(16383); // 0.5 × 32767, truncated
    expect(view.getInt16(2, true)).toBe(-32768);
  });

  it('clips out-of-range samples', () => {
    const view = new DataView(toPcm16([2, -2]).buffer);
    expect(view.getInt16(0, true)).toBe(32767);
    expect(view.getInt16(2, true)).toBe(-32768);
  });
});

describe('LiveTranscript', () => {
  const ev = (id: string, text: string, partial: boolean) => ({
    Transcript: { Results: [{ ResultId: id, IsPartial: partial, Alternatives: [{ Transcript: text }] }] },
  });

  it('shows partials while they are heard and keeps finals in order', () => {
    const t = new LiveTranscript();
    t.apply(ev('a', 'Dormiu', true));
    expect(t.current).toBe('Dormiu');
    expect(t.final).toBe('');
    t.apply(ev('a', 'Dormiu mal', true));
    t.apply(ev('a', 'Dormiu mal.', false));
    t.apply(ev('b', 'Acordou', true));
    expect(t.current).toBe('Dormiu mal. Acordou');
    t.apply(ev('b', 'Acordou três vezes.', false));
    expect(t.final).toBe('Dormiu mal. Acordou três vezes.');
  });

  it('ignores a late partial for a segment that already settled, and empty results', () => {
    const t = new LiveTranscript();
    t.apply(ev('a', 'Oi.', false));
    t.apply(ev('a', 'Oi', true));
    t.apply({ Transcript: { Results: [] } });
    t.apply(ev('c', '', false));
    expect(t.current).toBe('Oi.');
    expect(t.final).toBe('Oi.');
  });
});
