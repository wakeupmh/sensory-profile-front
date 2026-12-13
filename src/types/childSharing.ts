// Types for whole-child domain sharing with professionals

export type ChildShareScope = 'assessments' | 'daily_logs' | 'therapy' | 'medical' | 'development' | 'goals';

export interface ChildShare {
  id: string;
  childId: string;
  professionalId: string;
  scopes: ChildShareScope[];
  createdAt: string;
  updatedAt: string;
}

export interface GrantChildSharePayload {
  professionalId: string;
  scopes: ChildShareScope[];
}

/** Item returned by GET /api/shared/children (professional-side listing). */
export interface SharedChildSummary {
  id: string;
  name: string;
  birthDate?: string | null;
  scopes: ChildShareScope[];
  grantedAt: string;
}

/** One row of the professional multi-patient dashboard. null = no scope for that data. */
export interface ProfessionalDashboardChild {
  childId: string;
  name: string;
  birthDate: string | null;
  scopes: ChildShareScope[];
  lastViewedAt: string | null;
  newLogs: number | null;
  newCrises: number | null;
  newGoalProgress: number | null;
  newDocuments: number | null;
  nextAppointment: { at: string; label: string | null } | null;
  lastActivityAt: string | null;
  needsAttention: boolean;
  attentionReasons: Array<'more_crises_than_usual' | 'new_crises'>;
}

export const CHILD_SHARE_SCOPE_LABELS: Record<ChildShareScope, string> = {
  assessments: 'Avaliações',
  daily_logs: 'Registros diários',
  therapy: 'Terapia',
  medical: 'Saúde',
  development: 'Desenvolvimento',
  goals: 'Metas',
};

export const CHILD_SHARE_SCOPES: ChildShareScope[] = ['assessments', 'daily_logs', 'therapy', 'medical', 'development', 'goals'];
