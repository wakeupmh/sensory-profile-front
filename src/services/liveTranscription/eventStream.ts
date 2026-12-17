/**
 * The AWS event-stream framing Transcribe streaming speaks over its
 * WebSocket: every message is
 *
 *   total length (u32) | headers length (u32) | prelude CRC32 (u32)
 *   headers | payload | message CRC32 (u32)
 *
 * all big-endian. Written here (≈80 lines) instead of pulling the SDK's
 * codec and its dependencies into the app bundle; the tests check it
 * byte-for-byte against the SDK's own codec.
 */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

export function crc32(bytes: Uint8Array, seed = 0): number {
  let crc = (seed ^ 0xffffffff) >>> 0;
  for (let i = 0; i < bytes.length; i++) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

const HEADER_STRING = 7;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

export type EventHeaders = Record<string, string | number | boolean | Uint8Array>;

export interface EventMessage {
  headers: EventHeaders;
  body: Uint8Array;
}

/** Encodes a message whose headers are all strings (all the client ever sends). */
export function encodeMessage(headers: Record<string, string>, body: Uint8Array): Uint8Array {
  const headerParts = Object.entries(headers).map(([name, value]) => {
    const n = encoder.encode(name);
    const v = encoder.encode(value);
    const part = new Uint8Array(1 + n.length + 1 + 2 + v.length);
    const view = new DataView(part.buffer);
    part[0] = n.length;
    part.set(n, 1);
    part[1 + n.length] = HEADER_STRING;
    view.setUint16(2 + n.length, v.length);
    part.set(v, 4 + n.length);
    return part;
  });
  const headersLength = headerParts.reduce((sum, p) => sum + p.length, 0);
  const total = 12 + headersLength + body.length + 4;

  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  view.setUint32(0, total);
  view.setUint32(4, headersLength);
  view.setUint32(8, crc32(out.subarray(0, 8)));
  let offset = 12;
  for (const part of headerParts) {
    out.set(part, offset);
    offset += part.length;
  }
  out.set(body, offset);
  view.setUint32(total - 4, crc32(out.subarray(0, total - 4)));
  return out;
}

/** One chunk of 16-bit PCM for Transcribe. An empty chunk ends the stream. */
export function encodeAudioEvent(pcm: Uint8Array): Uint8Array {
  return encodeMessage(
    { ':content-type': 'application/octet-stream', ':event-type': 'AudioEvent', ':message-type': 'event' },
    pcm,
  );
}

export class EventStreamError extends Error {}

/** Decodes one whole message (a WebSocket frame carries exactly one). */
export function decodeMessage(data: ArrayBuffer | Uint8Array): EventMessage {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  if (bytes.length < 16) throw new EventStreamError('message too short');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const total = view.getUint32(0);
  const headersLength = view.getUint32(4);
  if (total !== bytes.length) throw new EventStreamError('length mismatch');
  if (view.getUint32(8) !== crc32(bytes.subarray(0, 8))) throw new EventStreamError('prelude checksum mismatch');
  if (view.getUint32(total - 4) !== crc32(bytes.subarray(0, total - 4))) throw new EventStreamError('message checksum mismatch');

  const headers: EventHeaders = {};
  let o = 12;
  const end = 12 + headersLength;
  while (o < end) {
    const nameLength = bytes[o];
    const name = decoder.decode(bytes.subarray(o + 1, o + 1 + nameLength));
    o += 1 + nameLength;
    const type = bytes[o++];
    switch (type) {
      case 0: headers[name] = true; break;
      case 1: headers[name] = false; break;
      case 2: headers[name] = view.getInt8(o); o += 1; break;
      case 3: headers[name] = view.getInt16(o); o += 2; break;
      case 4: headers[name] = view.getInt32(o); o += 4; break;
      case 5: headers[name] = Number(view.getBigInt64(o)); o += 8; break;
      case 6:
      case 7: {
        const length = view.getUint16(o);
        const value = bytes.subarray(o + 2, o + 2 + length);
        headers[name] = type === 7 ? decoder.decode(value) : value.slice();
        o += 2 + length;
        break;
      }
      case 8: headers[name] = Number(view.getBigInt64(o)); o += 8; break;
      case 9: headers[name] = bytes.slice(o, o + 16); o += 16; break;
      default: throw new EventStreamError(`unknown header type ${type}`);
    }
  }
  return { headers, body: bytes.slice(end, total - 4) };
}
