import type { SensoryItem } from '../components/sensory-profile/types';

export type Quadrant = 'EV' | 'SN' | 'EX' | 'OB';

export interface ResponseOption {
  value: string;
  label: string;
  numeric: number;
}

export interface ResponseScale {
  id: string;
  options: ResponseOption[];
}

export type ResponseValue = string;
// Backward-compat alias
export type FrequencyResponse = ResponseValue;

export interface InstrumentItem {
  id: number;
  quadrant: Quadrant;
  description: string;
  /**
   * Orientação opcional exibida abaixo da descrição (ex.: roteiro de sondagem para o
   * entrevistador). Cada elemento é um parágrafo; o primeiro é destacado.
   */
  guidance?: string[];
}

export interface ClassificationBand {
  label: string;
  /** Absolute raw-score threshold (inclusive upper bound). Mutually exclusive with `maxScorePct`. */
  maxScoreAbs?: number;
  /** Proportional threshold, 0..1, applied to the section's max possible score. */
  maxScorePct?: number;
  /** CSS color used in the report (e.g. '#6a994e' or 'var(--jade-9)'). */
  color: string;
}

export interface InstrumentSection {
  key: string;
  title: string;
  items: InstrumentItem[];
  /** Overrides the instrument's defaultBands for this section. */
  bands?: ClassificationBand[];
  allowedValues?: string[];
}

export interface Instrument {
  id: string;
  name: string;
  shortName: string;
  ageRange: { minMonths: number; maxMonths: number };
  description: string;
  disclaimer?: string;
  /** Academic / clinical citation rendered in the report header for trust/provenance. */
  citation?: string;
  sections: InstrumentSection[];
  defaultBands: ClassificationBand[];
  /** Response scale definition for this instrument. */
  scale?: ResponseScale;
}

/** Build the initial SensoryItem[] for a section from its instrument definition. */
export const toSensoryItems = (items: InstrumentItem[]): SensoryItem[] =>
  items.map((i) => ({
    id: i.id,
    quadrant: i.quadrant,
    description: i.description,
    ...(i.guidance ? { guidance: i.guidance } : {}),
    response: null,
  }));
