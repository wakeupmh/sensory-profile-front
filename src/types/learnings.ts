export type LearningCategory =
  | 'sensory'
  | 'behavior'
  | 'communication'
  | 'routine'
  | 'therapy'
  | 'school'
  | 'medical'
  | 'factory'
  | 'other';

export type LearningOutcome = 'effective' | 'ineffective' | 'neutral' | 'hypothesis';

export type LearningStatus = 'active' | 'archived';

export type LearningSourceType =
  | 'manual'
  | 'daily_log'
  | 'therapy_session'
  | 'daily_report'
  | 'ai_extracted'
  | 'system';

export const LEARNING_CATEGORIES: readonly LearningCategory[] = [
  'sensory',
  'behavior',
  'communication',
  'routine',
  'therapy',
  'school',
  'medical',
  'factory',
  'other',
] as const;

export const LEARNING_OUTCOMES: readonly LearningOutcome[] = [
  'effective',
  'ineffective',
  'neutral',
  'hypothesis',
] as const;

export const LEARNING_STATUSES: readonly LearningStatus[] = ['active', 'archived'] as const;

export const LEARNING_SOURCE_TYPES: readonly LearningSourceType[] = [
  'manual',
  'daily_log',
  'therapy_session',
  'daily_report',
  'ai_extracted',
  'system',
] as const;

export const LEARNING_OUTCOME_COLORS: Record<LearningOutcome, 'mint' | 'salmon' | 'cream' | 'yellow'> = {
  effective: 'mint',
  ineffective: 'salmon',
  neutral: 'cream',
  hypothesis: 'yellow',
};

export const LEARNING_CATEGORY_COLORS: Record<
  LearningCategory,
  'cyan' | 'lavender' | 'peach' | 'yellow' | 'mint' | 'salmon' | 'cream'
> = {
  sensory: 'cyan',
  behavior: 'salmon',
  communication: 'lavender',
  routine: 'yellow',
  therapy: 'mint',
  school: 'peach',
  medical: 'cream',
  factory: 'lavender',
  other: 'cream',
};

export interface Learning {
  id: string;
  childId: string;
  authorUserId?: string | null;
  category: LearningCategory;
  outcome: LearningOutcome;
  status: LearningStatus;
  sourceType: LearningSourceType;
  sourceId?: string | null;
  title: string;
  summary: string;
  context?: string | null;
  actionTaken?: string | null;
  tags: string[];
  confidence?: number | null;
  appliedCount: number;
  lastAppliedAt?: string | null;
  learnedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateLearningPayload {
  childId: string;
  category: LearningCategory;
  title: string;
  summary: string;
  outcome?: LearningOutcome;
  status?: LearningStatus;
  sourceType?: LearningSourceType;
  sourceId?: string | null;
  context?: string | null;
  actionTaken?: string | null;
  tags?: string[];
  confidence?: number | null;
  learnedAt?: string;
}

export type UpdateLearningPayload = Partial<Omit<CreateLearningPayload, 'childId'>>;

export interface LearningQueryParams {
  childId?: string;
  category?: LearningCategory;
  outcome?: LearningOutcome;
  status?: LearningStatus;
  sourceType?: LearningSourceType;
  search?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

export interface PaginatedLearnings {
  data: Learning[];
  total: number;
  page: number;
  limit: number;
}

export interface LearningSuggestion {
  category: LearningCategory;
  outcome: LearningOutcome;
  title: string;
  summary: string;
  context?: string | null;
  actionTaken?: string | null;
  tags?: string[];
  confidence?: number | null;
  sourceType?: LearningSourceType;
  sourceId?: string | null;
}

export interface ExtractLearningsPayload {
  childId: string;
  periodDays?: number;
}
