/** The slice of Transcribe's TranscriptEvent the app reads. */
export interface TranscriptEvent {
  Transcript?: {
    Results?: Array<{
      ResultId?: string;
      IsPartial?: boolean;
      Alternatives?: Array<{ Transcript?: string }>;
    }>;
  };
}

/**
 * Keeps the running text of a live dictation: settled segments in the order
 * they settled, plus the segment still being heard. A partial result is
 * replaced by each newer version of itself and by its final version.
 */
export class LiveTranscript {
  private readonly finals: string[] = [];
  private readonly settled = new Set<string>();
  private partials = new Map<string, string>();

  apply(event: TranscriptEvent): void {
    for (const result of event.Transcript?.Results ?? []) {
      const id = result.ResultId ?? '';
      const text = (result.Alternatives?.[0]?.Transcript ?? '').trim();
      if (this.settled.has(id)) continue;
      if (result.IsPartial) {
        this.partials.set(id, text);
      } else {
        this.partials.delete(id);
        this.settled.add(id);
        if (text) this.finals.push(text);
      }
    }
  }

  /** What has settled: the text that is safe to keep. */
  get final(): string {
    return this.finals.join(' ');
  }

  /** Settled text plus what is still being heard, for showing while recording. */
  get current(): string {
    return [...this.finals, ...[...this.partials.values()].filter(Boolean)].join(' ');
  }
}
