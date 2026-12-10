import type {
  Anamnese,
  AnamneseFormData,
  AnamneseSummary,
} from '../../components/anamnese/types';
import {
  publicRequestEnvelope,
  requestData,
  requestLegacy,
  requestVoid,
  type ApiEnvelope,
} from '../http';

export interface AssessmentRecord {
  id: string;
  instrumentId?: string;
  childId?: string;
  childName: string;
  childBirthDate?: string;
  childGender?: 'male' | 'female' | 'other' | '';
  childNationalIdentity?: string;
  childOtherInfo?: string;
  childAge?: number;
  examinerName: string;
  examinerProfession?: string;
  examinerContact?: string;
  caregiverName?: string;
  caregiverRelationship?: string;
  caregiverContact?: string;
  sectionComments?: Array<{ section: string; comments: string }>;
  scores_json?: Record<string, unknown>;
  scoresJson?: Record<string, unknown>;
  createdAt: string;
  updatedAt?: string;
  [key: string]: unknown;
}

export interface AssessmentDetail {
  assessment: AssessmentRecord;
  responses: Array<{ itemId: number; response: string }>;
  responseCount: number;
}

export interface AnamneseRecord extends Anamnese {
  responses?: Partial<AnamneseFormData>;
}

export type AnamneseListEnvelope = AnamneseSummary[] & { data?: AnamneseSummary[] };
export type AnamneseRecordEnvelope = AnamneseRecord & { data?: AnamneseRecord };
export type AssessmentListEnvelope = ApiEnvelope<AssessmentRecord[]> & { data: AssessmentRecord[] };

export const assessmentApi = {
  getAllAssessments: (token: string | null, signal?: AbortSignal): Promise<AssessmentListEnvelope> =>
    requestLegacy<AssessmentListEnvelope>('get', token, '/api/assessments', undefined, signal ? { signal } : undefined),

  getAssessmentById: (id: string, token: string | null, signal?: AbortSignal): Promise<AssessmentDetail> =>
    requestData<AssessmentDetail>('get', token, `/api/assessments/${id}`, undefined, signal ? { signal } : undefined),

  createAssessment: (assessmentData: unknown, token: string | null): Promise<ApiEnvelope<AssessmentRecord>> =>
    requestLegacy<ApiEnvelope<AssessmentRecord>>('post', token, '/api/assessments', assessmentData),

  updateAssessment: (id: string, assessmentData: unknown, token: string | null): Promise<ApiEnvelope<AssessmentRecord>> =>
    requestLegacy<ApiEnvelope<AssessmentRecord>>('put', token, `/api/assessments/${id}`, assessmentData),

  deleteAssessment: (id: string, token: string | null): Promise<void> =>
    requestVoid('delete', token, `/api/assessments/${id}`),
};

export const anamneseApi = {
  list: (token: string | null, signal?: AbortSignal): Promise<AnamneseListEnvelope> =>
    requestLegacy<AnamneseListEnvelope>('get', token, '/api/anamneses', undefined, signal ? { signal } : undefined),

  getById: (id: string, token: string | null, signal?: AbortSignal): Promise<AnamneseRecordEnvelope> =>
    requestLegacy<AnamneseRecordEnvelope>('get', token, `/api/anamneses/${id}`, undefined, signal ? { signal } : undefined),

  create: (data: unknown, token: string | null): Promise<ApiEnvelope<AnamneseRecord>> =>
    requestLegacy<ApiEnvelope<AnamneseRecord>>('post', token, '/api/anamneses', data),

  update: (id: string, data: unknown, token: string | null): Promise<ApiEnvelope<AnamneseRecord>> =>
    requestLegacy<ApiEnvelope<AnamneseRecord>>('put', token, `/api/anamneses/${id}`, data),

  remove: (id: string, token: string | null): Promise<void> =>
    requestVoid('delete', token, `/api/anamneses/${id}`),

  generateShareLink: (id: string, token: string | null): Promise<{ shareToken: string; sharedAt?: string }> =>
    requestData<{ shareToken: string; sharedAt?: string }>('post', token, `/api/anamneses/${id}/share`, {}),

  revokeShareLink: (id: string, token: string | null): Promise<void> =>
    requestVoid('delete', token, `/api/anamneses/${id}/share`),

  // Public endpoint — intentionally omits Authorization header.
  getBySharedToken: (shareToken: string, signal?: AbortSignal): Promise<AnamneseRecordEnvelope> =>
    publicRequestEnvelope<AnamneseRecord>(`/api/anamneses/shared/${shareToken}`, signal) as unknown as Promise<AnamneseRecordEnvelope>,
};

export interface DraftData {
  id: string;
  formType: string;
  payload: Record<string, unknown>;
  currentStep: number;
  instrumentId: string | null;
  createdAt: string;
  updatedAt: string;
}

export const draftApi = {
  getDraft: (formType: string, token: string | null, signal?: AbortSignal): Promise<DraftData | null> =>
    requestData<DraftData | null>('get', token, `/api/drafts/${formType}`, undefined, signal ? { signal } : undefined),

  saveDraft: (
    formType: string,
    payload: Record<string, unknown>,
    currentStep: number,
    instrumentId: string | null | undefined,
    token: string | null,
  ): Promise<DraftData> =>
    requestData<DraftData>('put', token, `/api/drafts/${formType}`, { payload, currentStep, instrumentId }),

  deleteDraft: (formType: string, token: string | null): Promise<void> =>
    requestVoid('delete', token, `/api/drafts/${formType}`),
};
