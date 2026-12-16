export type SmartFormParseStage = 'uploading' | 'identifying' | 'translating' | 'prefilling';

export interface SmartFormParseProgress {
  stage: SmartFormParseStage;
  /** Pages sent to storage, during `uploading`. */
  uploadedPages?: number;
  /** Pages the AI has read, during `identifying`. */
  parsedPages: number;
  totalPages: number;
  /** Plain-language compile progress (fields), during `translating`. */
  compiledFields?: number;
  totalFields?: number;
  /** Questions found so far, in reading order: the plain version once compiled. */
  foundQuestions?: string[];
}

interface SchemaLike {
  sections?: Array<{ fields?: Array<{ label: string; plainQuestion?: string | null }> }>;
}

/** The questions the AI has found so far, for the live list while the caregiver waits. */
export function foundQuestions(schema: SchemaLike | null | undefined): string[] {
  return (schema?.sections ?? [])
    .flatMap((sec) => sec.fields ?? [])
    .map((f) => (f.plainQuestion || f.label || '').trim())
    .filter(Boolean);
}

/** Where each stage starts and ends on the one 0–100 voyage the boat sails. */
const SPANS: Record<SmartFormParseStage, [number, number]> = {
  uploading: [0, 15],
  identifying: [15, 70],
  translating: [70, 95],
  prefilling: [95, 100],
};

const ratio = (done: number | undefined, total: number | undefined): number =>
  total && total > 0 ? Math.max(0, Math.min(1, (done ?? 0) / total)) : 0;

/** One number for the whole flow, so the boat never sails backwards between stages. */
export function overallProgress(p: SmartFormParseProgress): number {
  const [from, to] = SPANS[p.stage];
  const r =
    p.stage === 'uploading'
      ? ratio(p.uploadedPages, p.totalPages)
      : p.stage === 'identifying'
        ? ratio(p.parsedPages, p.totalPages)
        : p.stage === 'translating'
          ? ratio(p.compiledFields, p.totalFields)
          : 0;
  return Math.round(from + (to - from) * r);
}

/**
 * Runs `task` over `items` with at most `limit` in flight. iOS Safari on a
 * phone network stalls or drops some of ten parallel PUTs of page images;
 * two at a time keeps the radio busy without that. Rejects on the first
 * failure, and starts nothing new after it.
 */
export async function runWithConcurrency<T>(
  items: readonly T[],
  limit: number,
  task: (item: T, index: number) => Promise<void>,
  onDone?: (doneCount: number) => void,
): Promise<void> {
  let next = 0;
  let done = 0;
  let failed = false;
  const worker = async () => {
    while (!failed && next < items.length) {
      const i = next;
      next += 1;
      try {
        await task(items[i], i);
      } catch (err) {
        failed = true;
        throw err;
      }
      done += 1;
      onDone?.(done);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, worker));
}
