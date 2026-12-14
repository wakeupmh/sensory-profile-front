import { toLocalISODate } from '../medical/afterVisit';

export type DocTypePresetId = 'controlled_prescription' | 'report' | 'therapy_report' | 'ciptea';

export interface DocTypePreset {
  id: DocTypePresetId;
  /** Prazo de validade sugerido a partir de hoje. */
  months?: number;
  years?: number;
  days?: number;
}

/** Tipos comuns de documento, com a validade que costumam ter. A família pode trocar a data depois. */
export const DOC_TYPE_PRESETS: readonly DocTypePreset[] = [
  { id: 'controlled_prescription', days: 30 },
  { id: 'report', months: 12 },
  { id: 'therapy_report', months: 6 },
  { id: 'ciptea', years: 5 },
];

/** Data de validade sugerida (YYYY-MM-DD), contada a partir de `today`. */
export function presetExpiry(preset: DocTypePreset, today: Date = new Date()): string {
  const d = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (preset.days) d.setDate(d.getDate() + preset.days);
  if (preset.months) {
    const day = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + preset.months);
    const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(day, lastDay));
  }
  if (preset.years) d.setFullYear(d.getFullYear() + preset.years);
  return toLocalISODate(d);
}
