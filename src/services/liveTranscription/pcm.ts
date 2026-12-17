/**
 * Turns the microphone's float samples (44.1 or 48 kHz, whatever the device
 * runs at) into the 16 kHz, 16-bit little-endian mono PCM Transcribe reads.
 *
 * Downsampling averages each output sample's window of input samples: a box
 * filter, crude but enough to keep speech from aliasing at these ratios.
 * Stateful across calls, so chunk boundaries never drop or repeat a sample.
 */
export class PcmDownsampler {
  private readonly ratio: number;
  /** Position, in input samples, where the next output window starts. */
  private position = 0;
  private carry: Float32Array = new Float32Array(0);

  constructor(inputRate: number, outputRate = 16_000) {
    if (inputRate < outputRate) throw new Error(`input rate ${inputRate} is below ${outputRate}`);
    this.ratio = inputRate / outputRate;
  }

  /** Returns the PCM bytes for every whole output sample this input completes. */
  push(input: Float32Array): Uint8Array {
    const samples = new Float32Array(this.carry.length + input.length);
    samples.set(this.carry);
    samples.set(input, this.carry.length);

    const out: number[] = [];
    let pos = this.position;
    while (pos + this.ratio <= samples.length) {
      const start = Math.floor(pos);
      const end = Math.floor(pos + this.ratio);
      let sum = 0;
      for (let i = start; i < end; i++) sum += samples[i];
      out.push(sum / Math.max(1, end - start));
      pos += this.ratio;
    }
    const consumed = Math.floor(pos);
    this.carry = samples.slice(consumed);
    this.position = pos - consumed;
    return toPcm16(out);
  }
}

export function toPcm16(samples: ArrayLike<number>): Uint8Array {
  const bytes = new Uint8Array(samples.length * 2);
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return bytes;
}
