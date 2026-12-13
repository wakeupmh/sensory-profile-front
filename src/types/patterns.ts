// "Gatilhos e padrões" — GET /api/children/:childId/patterns

export type PatternKind = 'sleep_short' | 'mood_low' | 'weekend' | 'time_of_day';
export type PatternConfidence = 'low' | 'medium' | 'high';

export interface PatternGroup {
  rate: number;
  sample: number;
  events: number;
}

export interface PatternFinding {
  kind: PatternKind;
  key: string;
  params: Record<string, string | number>;
  direction: 'more' | 'less';
  unit: 'days' | 'events';
  exposed: PatternGroup;
  comparison: PatternGroup;
  ratio: number | null;
  confidence: PatternConfidence;
}

export interface PatternGap {
  kind: PatternKind | 'behavior';
  need: 'sleep' | 'mood' | 'behavior' | 'more_days';
  have: number;
  required: number;
}

export interface ChildPatterns {
  childId: string;
  status: 'ok' | 'no_patterns' | 'insufficient_data';
  periodDays: number;
  loggedDays: number;
  totalEvents: number;
  findings: PatternFinding[];
  insufficient: PatternGap[];
  noAssociation: PatternKind[];
}
