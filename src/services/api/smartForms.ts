import type {
  CreateSmartFormSubmissionPayload,
  CreateSmartFormTemplatePayload,
  CreateSmartFormTemplateResponse,
  ListSmartFormSubmissionsParams,
  SmartFormSubmission,
  SmartFormSubmissionContext,
  SmartFormTemplate,
  TemplateSourceUrls,
  UpdateSmartFormSubmissionPayload,
} from '../../types/smartForms';
import {
  putPresignedBlob,
  putPresignedFile,
  requestData,
  requestList,
  requestVoid,
} from '../http';

export const smartFormApi = {
  // ─── Templates (account-scoped) ───────────────────────────────────
  requestTemplateUpload: (
    token: string | null,
    payload: CreateSmartFormTemplatePayload,
  ): Promise<CreateSmartFormTemplateResponse> =>
    requestData<CreateSmartFormTemplateResponse>('post', token, '/api/smart-forms/templates', payload),

  listTemplates: (token: string | null, signal?: AbortSignal): Promise<SmartFormTemplate[]> =>
    requestList<SmartFormTemplate>('get', token, '/api/smart-forms/templates', undefined, signal ? { signal } : undefined),

  getTemplate: (token: string | null, id: string, signal?: AbortSignal): Promise<SmartFormTemplate> =>
    requestData<SmartFormTemplate>('get', token, `/api/smart-forms/templates/${id}`, undefined, signal ? { signal } : undefined),

  startParsing: (token: string | null, id: string): Promise<SmartFormTemplate> =>
    requestData<SmartFormTemplate>('post', token, `/api/smart-forms/templates/${id}/parse`),

  getTemplateSourceUrls: (token: string | null, id: string): Promise<TemplateSourceUrls> =>
    requestData<TemplateSourceUrls>('get', token, `/api/smart-forms/templates/${id}/source-url`),

  deleteTemplate: (token: string | null, id: string): Promise<void> =>
    requestVoid('delete', token, `/api/smart-forms/templates/${id}`),

  uploadSourceFile: putPresignedFile,
  uploadPageBlob: putPresignedBlob,

  // ─── Submissions (child-scoped via domainRouter) ───────────────────
  listSubmissions: (
    token: string | null,
    params?: ListSmartFormSubmissionsParams,
    signal?: AbortSignal,
  ): Promise<SmartFormSubmission[]> =>
    requestList<SmartFormSubmission>('get', token, '/api/smart-forms/submissions', undefined, { params, signal }),

  createSubmission: (
    token: string | null,
    payload: CreateSmartFormSubmissionPayload,
  ): Promise<SmartFormSubmission> =>
    requestData<SmartFormSubmission>('post', token, '/api/smart-forms/submissions', payload),

  getSubmission: (
    token: string | null,
    id: string,
    signal?: AbortSignal,
  ): Promise<SmartFormSubmissionContext> =>
    requestData<SmartFormSubmissionContext>('get', token, `/api/smart-forms/submissions/${id}`, undefined, signal ? { signal } : undefined),

  updateSubmission: (
    token: string | null,
    id: string,
    payload: UpdateSmartFormSubmissionPayload,
  ): Promise<SmartFormSubmission> =>
    requestData<SmartFormSubmission>('patch', token, `/api/smart-forms/submissions/${id}`, payload),

  completeSubmission: (token: string | null, id: string): Promise<SmartFormSubmission> =>
    requestData<SmartFormSubmission>('post', token, `/api/smart-forms/submissions/${id}/complete`),

  deleteSubmission: (token: string | null, id: string): Promise<void> =>
    requestVoid('delete', token, `/api/smart-forms/submissions/${id}`),
};
