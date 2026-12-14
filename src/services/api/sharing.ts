import type { AppointmentPrep } from '../../types/appointmentPrep';
import type { AccessLogEntry, AccessLogQueryParams, PaginatedAccessLogs } from '../../types/accessLog';
import type { ChildShare, GrantChildSharePayload, SharedChildSummary, ProfessionalDashboardChild } from '../../types/childSharing';
import type {
  ConsolidatedAssessments,
  ConsolidatedDevelopment,
  ConsolidatedLogs,
  ConsolidatedMedical,
  ConsolidatedSummary,
  ConsolidatedTherapy,
  CreateSharePayload,
  CreateShareResponse,
  ReportShare,
} from '../../types/consolidatedReport';
import type {
  CreateProfessionalNotePayload,
  ProfessionalNote,
  UpdateProfessionalNotePayload,
} from '../../types/professionalNotes';
import type {
  Professional,
  ProfessionalPayload,
  ResourceShare,
  SharedAnamneseSummary,
  SharedAssessmentSummary,
} from '../../types/professionals';
import type { GoalCommentsClient, SharedGoal } from '../../types/goalComments';
import { publicRequestData, requestData, requestList, requestPage, requestVoid } from '../http';
import type { AnamneseRecord, AssessmentDetail } from './assessments';

// ─── Relatório consolidado e compartilhamento por link ──────────────

export const consolidatedReportApi = {
  getSummary: (token: string | null, childId: string, periodDays = 90, signal?: AbortSignal): Promise<ConsolidatedSummary> =>
    requestData<ConsolidatedSummary>('get', token, '/api/consolidated/summary', undefined, {
      params: { childId, periodDays },
      signal,
    }),

  createShare: (token: string | null, payload: CreateSharePayload): Promise<CreateShareResponse> =>
    requestData<CreateShareResponse>('post', token, '/api/consolidated/shares', payload),

  listShares: (token: string | null, childId: string, signal?: AbortSignal): Promise<{ shares: ReportShare[] }> =>
    requestData<{ shares: ReportShare[] }>('get', token, '/api/consolidated/shares', undefined, {
      params: { childId },
      signal,
    }),

  revealShareToken: async (token: string | null, id: string): Promise<string> =>
    (await requestData<{ token: string }>('get', token, `/api/consolidated/shares/${id}/token`)).token,

  deleteShare: (token: string | null, id: string): Promise<void> =>
    requestVoid('delete', token, `/api/consolidated/shares/${id}`),

  // Public endpoint — intentionally omits Authorization header.
  getShared: (shareToken: string, signal?: AbortSignal): Promise<ConsolidatedSummary> =>
    publicRequestData<ConsolidatedSummary>(`/api/consolidated/shared/${shareToken}`, signal),
};

// ─── Professionals (owner-side directory) ──────────────────────────

export const professionalApi = {
  list: (token: string | null, signal?: AbortSignal): Promise<Professional[]> =>
    requestList<Professional>('get', token, '/api/professionals', undefined, signal ? { signal } : undefined),

  get: (id: string, token: string | null, signal?: AbortSignal): Promise<Professional> =>
    requestData<Professional>('get', token, `/api/professionals/${id}`, undefined, signal ? { signal } : undefined),

  create: (payload: ProfessionalPayload, token: string | null): Promise<Professional> =>
    requestData<Professional>('post', token, '/api/professionals', payload),

  update: (id: string, payload: Partial<ProfessionalPayload>, token: string | null): Promise<Professional> =>
    requestData<Professional>('put', token, `/api/professionals/${id}`, payload),

  remove: (id: string, token: string | null): Promise<void> =>
    requestVoid('delete', token, `/api/professionals/${id}`),

  rotateToken: (id: string, token: string | null): Promise<Professional> =>
    requestData<Professional>('post', token, `/api/professionals/${id}/rotate-token`),

  acceptInvite: (inviteToken: string, token: string | null): Promise<Professional> =>
    requestData<Professional>('post', token, '/api/professional-invites/accept', { token: inviteToken }),
};

// ─── Per-resource sharing ─────────────────────────────────────────

export const anamneseSharesApi = {
  list: (anamneseId: string, token: string | null, signal?: AbortSignal): Promise<ResourceShare[]> =>
    requestList<ResourceShare>('get', token, `/api/anamneses/${anamneseId}/shares`, undefined, signal ? { signal } : undefined),

  grant: (anamneseId: string, professionalId: string, token: string | null): Promise<ResourceShare> =>
    requestData<ResourceShare>('post', token, `/api/anamneses/${anamneseId}/shares`, { professionalId }),

  revoke: (anamneseId: string, professionalId: string, token: string | null): Promise<void> =>
    requestVoid('delete', token, `/api/anamneses/${anamneseId}/shares/${professionalId}`),
};

export const assessmentSharesApi = {
  list: (assessmentId: string, token: string | null, signal?: AbortSignal): Promise<ResourceShare[]> =>
    requestList<ResourceShare>('get', token, `/api/assessments/${assessmentId}/shares`, undefined, signal ? { signal } : undefined),

  grant: (assessmentId: string, professionalId: string, token: string | null): Promise<ResourceShare> =>
    requestData<ResourceShare>('post', token, `/api/assessments/${assessmentId}/shares`, { professionalId }),

  revoke: (assessmentId: string, professionalId: string, token: string | null): Promise<void> =>
    requestVoid('delete', token, `/api/assessments/${assessmentId}/shares/${professionalId}`),
};

// ─── Professional read-only access (records shared with me) ──────────

export const sharedApi = {
  listAnamneses: (token: string | null, signal?: AbortSignal): Promise<SharedAnamneseSummary[]> =>
    requestList<SharedAnamneseSummary>('get', token, '/api/shared/anamneses', undefined, signal ? { signal } : undefined),

  getAnamnese: (id: string, token: string | null, signal?: AbortSignal): Promise<AnamneseRecord> =>
    requestData<AnamneseRecord>('get', token, `/api/shared/anamneses/${id}`, undefined, signal ? { signal } : undefined),

  listAssessments: (token: string | null, signal?: AbortSignal): Promise<SharedAssessmentSummary[]> =>
    requestList<SharedAssessmentSummary>('get', token, '/api/shared/assessments', undefined, signal ? { signal } : undefined),

  getAssessment: (id: string, token: string | null, signal?: AbortSignal): Promise<AssessmentDetail> =>
    requestData<AssessmentDetail>('get', token, `/api/shared/assessments/${id}`, undefined, signal ? { signal } : undefined),
};

// ─── Whole-child domain sharing with professionals ──────────────────

export const childSharesApi = {
  list: (token: string | null, childId: string, signal?: AbortSignal): Promise<ChildShare[]> =>
    requestList<ChildShare>('get', token, `/api/children/${childId}/shares`, undefined, signal ? { signal } : undefined),

  grant: (token: string | null, childId: string, payload: GrantChildSharePayload): Promise<ChildShare> =>
    requestData<ChildShare>('post', token, `/api/children/${childId}/shares`, payload),

  revoke: (token: string | null, childId: string, professionalId: string): Promise<void> =>
    requestVoid('delete', token, `/api/children/${childId}/shares/${professionalId}`),
};

export const sharedChildrenApi = {
  list: (token: string | null, signal?: AbortSignal): Promise<SharedChildSummary[]> =>
    requestList<SharedChildSummary>('get', token, '/api/shared/children', undefined, signal ? { signal } : undefined),

  dashboard: (token: string | null, signal?: AbortSignal): Promise<ProfessionalDashboardChild[]> =>
    requestList<ProfessionalDashboardChild>('get', token, '/api/shared/children/dashboard', undefined, signal ? { signal } : undefined),

  markSeen: (token: string | null, childId: string): Promise<void> =>
    requestVoid('post', token, `/api/shared/children/${childId}/seen`),

  getAssessments: (token: string | null, childId: string, signal?: AbortSignal): Promise<ConsolidatedAssessments> =>
    requestData<ConsolidatedAssessments>('get', token, `/api/shared/children/${childId}/assessments`, undefined, signal ? { signal } : undefined),

  getDailyLogs: (token: string | null, childId: string, signal?: AbortSignal): Promise<ConsolidatedLogs> =>
    requestData<ConsolidatedLogs>('get', token, `/api/shared/children/${childId}/daily-logs`, undefined, signal ? { signal } : undefined),

  getTherapy: (token: string | null, childId: string, signal?: AbortSignal): Promise<ConsolidatedTherapy> =>
    requestData<ConsolidatedTherapy>('get', token, `/api/shared/children/${childId}/therapy`, undefined, signal ? { signal } : undefined),

  getMedical: (token: string | null, childId: string, signal?: AbortSignal): Promise<ConsolidatedMedical> =>
    requestData<ConsolidatedMedical>('get', token, `/api/shared/children/${childId}/medical`, undefined, signal ? { signal } : undefined),

  getDevelopment: (token: string | null, childId: string, signal?: AbortSignal): Promise<ConsolidatedDevelopment> =>
    requestData<ConsolidatedDevelopment>('get', token, `/api/shared/children/${childId}/development`, undefined, signal ? { signal } : undefined),

  getAppointmentPrep: (token: string | null, childId: string, appointmentId: string, signal?: AbortSignal): Promise<AppointmentPrep> =>
    requestData<AppointmentPrep>('get', token, `/api/shared/children/${childId}/appointments/${appointmentId}/prep`, undefined, signal ? { signal } : undefined),

  getGoals: (token: string | null, childId: string, signal?: AbortSignal): Promise<SharedGoal[]> =>
    requestList<SharedGoal>('get', token, `/api/shared/children/${childId}/goals`, undefined, signal ? { signal } : undefined),

  /** Notes on one goal, professional side: needs a share that covers `goals`. */
  goalComments: (childId: string, goalId: string): GoalCommentsClient => {
    const base = `/api/shared/children/${childId}/goals/${goalId}/comments`;
    return {
      list: (token, signal) => requestList('get', token, base, undefined, signal ? { signal } : undefined),
      create: (token, payload) => requestData('post', token, base, payload),
      update: (token, commentId, content) => requestData('patch', token, `${base}/${commentId}`, { content }),
      remove: (token, commentId) => requestVoid('delete', token, `${base}/${commentId}`),
      setThanked: (token, commentId, thanked) => requestVoid(thanked ? 'put' : 'delete', token, `${base}/${commentId}/thanks`),
    };
  },
};

// ─── Professional notes on shared children + owner access audit ─────

export const sharedNotesApi = {
  list: (token: string | null, childId: string, signal?: AbortSignal): Promise<ProfessionalNote[]> =>
    requestList<ProfessionalNote>('get', token, `/api/shared/children/${childId}/notes`, undefined, signal ? { signal } : undefined),

  create: (token: string | null, childId: string, payload: CreateProfessionalNotePayload): Promise<ProfessionalNote> =>
    requestData<ProfessionalNote>('post', token, `/api/shared/children/${childId}/notes`, payload),

  update: (token: string | null, id: string, payload: UpdateProfessionalNotePayload): Promise<ProfessionalNote> =>
    requestData<ProfessionalNote>('patch', token, `/api/shared/notes/${id}`, payload),

  delete: (token: string | null, id: string): Promise<void> =>
    requestVoid('delete', token, `/api/shared/notes/${id}`),
};

export const childNotesApi = {
  list: (token: string | null, childId: string, signal?: AbortSignal): Promise<ProfessionalNote[]> =>
    requestList<ProfessionalNote>('get', token, `/api/children/${childId}/notes`, undefined, signal ? { signal } : undefined),
};

export const accessLogApi = {
  list: (token: string | null, childId: string, params?: AccessLogQueryParams, signal?: AbortSignal): Promise<PaginatedAccessLogs> =>
    requestPage<AccessLogEntry>('get', token, `/api/children/${childId}/access-logs`, undefined, { params, signal }),
};
