// Two-way notes on a goal (family, caregivers and shared professionals).

export type GoalCommentAuthorRole = 'family' | 'professional';

export interface GoalComment {
  id: string;
  goalId: string;
  progressEntryId: string | null;
  authorRole: GoalCommentAuthorRole;
  authorName: string | null;
  /** Free text for invited professionals, a care-team role key (e.g. "fonoaudiologia") for care-team members. */
  authorSpecialty: string | null;
  content: string;
  createdAt: string;
  updatedAt: string;
  edited: boolean;
  isMine: boolean;
  /** How many other people said "Obrigado" to this note. Never who. */
  thanksCount: number;
  /** Whether the caller said "Obrigado" to it. */
  thankedByMe: boolean;
}

export interface CreateGoalCommentPayload {
  content: string;
  progressEntryId?: string | null;
}

/** The four calls a thread needs, so the same thread serves the family and the shared-professional routes. */
export interface GoalCommentsClient {
  list: (token: string | null, signal?: AbortSignal) => Promise<GoalComment[]>;
  create: (token: string | null, payload: CreateGoalCommentPayload) => Promise<GoalComment>;
  update: (token: string | null, commentId: string, content: string) => Promise<GoalComment>;
  remove: (token: string | null, commentId: string) => Promise<void>;
  /** "Obrigado" on someone else's note: `true` says it, `false` takes it back. */
  setThanked: (token: string | null, commentId: string, thanked: boolean) => Promise<void>;
}

/** Goal as served to a shared professional, with its progress entries (newest first). */
export interface SharedGoal {
  id: string;
  domain: string;
  title: string;
  description: string | null;
  measure: 'number' | 'support';
  status: 'active' | 'achieved' | 'paused' | 'discontinued';
  unit: string | null;
  progress: Array<{ id: string; recordedAt: string; value: number | null; notes: string | null }>;
}
