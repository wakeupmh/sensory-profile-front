export type WinKind = 'goal_progress' | 'milestone' | 'calm_streak' | 'first_log';

export interface Win {
  id: string;
  kind: WinKind;
  date: string;
  title?: string;
  days?: number;
  logType?: string;
  refId?: string;
}

export type MemoryKind = 'learning' | 'milestone' | 'goal_progress' | 'daily_log';

export interface Memory {
  id: string;
  kind: MemoryKind;
  refId: string;
  date: string;
  title?: string;
  text: string;
  monthsAgo: 12 | 6;
}

export interface ChildMoments {
  childId: string;
  wins: Win[];
  memory: Memory | null;
}
