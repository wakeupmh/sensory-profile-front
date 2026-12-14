/** "Você reparou?": uma observação semanal por criança (ver backend `domain/noticed`). */
export interface Noticed {
  key: string;
  params: Record<string, string | number>;
  /** `YYYY-MM-DD` do início da semana observada. */
  weekStart: string;
}

export interface ChildNoticed {
  childId: string;
  noticed: Noticed | null;
}
