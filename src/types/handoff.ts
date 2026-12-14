/** "Passar o turno": o que foi registrado desde o turno anterior, como chaves de i18n. */
export type HandoffItemKind = 'sleep' | 'meal' | 'mood' | 'behavior' | 'note' | 'medication';

export interface HandoffItem {
  kind: HandoffItemKind;
  key: string;
  params: Record<string, string | number>;
  at?: string;
}

export interface HandoffSummary {
  items: HandoffItem[];
}

export interface HandoffDraft {
  periodStart: string;
  periodEnd: string;
  previousHandoffAt: string | null;
  summary: HandoffSummary;
}

export interface CareHandoff {
  id: string;
  childId: string;
  /** Nome de quem passou o turno, quando a pessoa tem nome na equipe. Null para a família. */
  authorName: string | null;
  periodStart: string;
  periodEnd: string;
  summary: HandoffSummary;
  note: string | null;
  createdAt: string;
  canDelete: boolean;
}
