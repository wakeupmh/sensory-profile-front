import type {
  CreateSmartFormSubmissionPayload,
  CreateSmartFormTemplatePayload,
  CreateSmartFormTemplateResponse,
  ListSmartFormSubmissionsParams,
  PublicSmartFormPart,
  SmartFormAnswerValue,
  SmartFormPart,
  SmartFormPartAnswer,
  SmartFormSubmission,
  SmartFormSubmissionContext,
  SmartFormTemplate,
  TemplateSourceUrls,
  UpdateSmartFormSubmissionPayload,
} from '../../types/smartForms';
import {
  api,
  publicRequestData,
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

  retryFailedPages: (token: string | null, id: string): Promise<SmartFormTemplate> =>
    requestData<SmartFormTemplate>('post', token, `/api/smart-forms/templates/${id}/retry-failed-pages`),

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

  converse: (
    token: string | null,
    id: string,
    payload: {
      mode: 'extract' | 'explain';
      message?: string;
      currentFieldId?: string;
      childName?: string;
      locale?: 'pt-BR' | 'en-US';
    },
  ): Promise<{
    empathyReply: string;
    extracted: Array<{
      fieldId: string;
      fieldLabel: string;
      value: SmartFormAnswerValue;
      displayLabel: string;
    }>;
    clarification: string | null;
    suggestedReplies: string[];
  }> => requestData('post', token, `/api/smart-forms/submissions/${id}/converse`, payload),

  deleteSubmission: (token: string | null, id: string): Promise<void> =>
    requestVoid('delete', token, `/api/smart-forms/submissions/${id}`),
};

const partsBase = (submissionId: string) => `/api/smart-forms/parts/submissions/${encodeURIComponent(submissionId)}`;

/** "Pedir a outra pessoa": a link with only some questions of a form. */
export const smartFormPartApi = {
  list: (token: string | null, submissionId: string, signal?: AbortSignal): Promise<SmartFormPart[]> =>
    requestList<SmartFormPart>('get', token, partsBase(submissionId), undefined, signal ? { signal } : undefined),

  create: (
    token: string | null,
    submissionId: string,
    payload: { fieldIds: string[]; recipientLabel: string },
  ): Promise<SmartFormPart & { token: string }> =>
    requestData<SmartFormPart & { token: string }>('post', token, partsBase(submissionId), payload),

  remove: (token: string | null, submissionId: string, id: string): Promise<void> =>
    requestVoid('delete', token, `${partsBase(submissionId)}/${encodeURIComponent(id)}`),

  /** Public: the link itself is the credential. */
  getPublic: (linkToken: string, signal?: AbortSignal): Promise<PublicSmartFormPart> =>
    publicRequestData<PublicSmartFormPart>(`/api/smart-forms/parts/public/${encodeURIComponent(linkToken)}`, signal),

  answerPublic: async (linkToken: string, answers: Record<string, SmartFormPartAnswer>): Promise<{ answered: number }> =>
    (await api.post<{ data: { answered: number } }>(`/api/smart-forms/parts/public/${encodeURIComponent(linkToken)}`, { answers })).data.data,
};
