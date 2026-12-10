import type { BehaviorInsights, BehaviorOccurrence } from '../../types/behaviorInsights';
import type {
  CreateDailyReportPayload,
  CreateDailyReportResponse,
  CreateVoiceNoteResponse,
  DailyReport,
  VoiceNote,
} from '../../types/dailyReports';
import type {
  CreateLogAttachmentPayload,
  CreateLogAttachmentResponse,
  CreateLogPayload,
  DailyLog,
  LogType,
} from '../../types/logs';
import {
  createPagedResourceApi,
  putPresignedBlob,
  putPresignedFile,
  requestData,
  requestList,
  requestVoid,
} from '../http';

export interface PaginatedLogs {
  data: DailyLog[];
  total: number;
  page: number;
  limit: number;
}

export interface LogQueryParams {
  childId?: string;
  logType?: LogType;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

const logResource = createPagedResourceApi<DailyLog, CreateLogPayload, Partial<CreateLogPayload>, LogQueryParams>({
  basePath: '/api/logs',
});

export const logApi = {
  getLogs: logResource.list,
  getLog: logResource.get,
  createLog: (
    token: string | null,
    payload: CreateLogPayload,
    options?: { idempotencyKey?: string },
  ): Promise<DailyLog> =>
    requestData<DailyLog>(
      'post',
      token,
      '/api/logs',
      payload,
      options?.idempotencyKey ? { headers: { 'Idempotency-Key': options.idempotencyKey } } : undefined,
    ),
  updateLog: logResource.update,

  requestAttachmentUpload: (
    token: string | null,
    logId: string,
    payload: CreateLogAttachmentPayload,
  ): Promise<CreateLogAttachmentResponse> =>
    requestData<CreateLogAttachmentResponse>('post', token, `/api/logs/${logId}/attachments`, payload),

  deleteAttachment: (token: string | null, logId: string, attachmentId: string): Promise<void> =>
    requestVoid('delete', token, `/api/logs/${logId}/attachments/${attachmentId}`),

  /** Uploads the raw file bytes directly to the presigned S3 URL (same generic PUT as documentApi). */
  uploadAttachmentToPresignedUrl: putPresignedFile,
};

export const voiceNoteApi = {
  create: (token: string | null, mimeType: string): Promise<CreateVoiceNoteResponse> =>
    requestData<CreateVoiceNoteResponse>('post', token, '/api/voice-notes', { mimeType }),

  startTranscription: (token: string | null, id: string): Promise<VoiceNote> =>
    requestData<VoiceNote>('post', token, `/api/voice-notes/${id}/transcribe`),

  get: (token: string | null, id: string, signal?: AbortSignal): Promise<VoiceNote> =>
    requestData<VoiceNote>('get', token, `/api/voice-notes/${id}`, undefined, signal ? { signal } : undefined),

  uploadAudio: putPresignedBlob,
};

export const dailyReportApi = {
  list: (token: string | null, childId: string, signal?: AbortSignal): Promise<DailyReport[]> =>
    requestList<DailyReport>('get', token, '/api/daily-reports', undefined, { params: { childId }, signal }),

  get: (token: string | null, id: string, signal?: AbortSignal): Promise<DailyReport> =>
    requestData<DailyReport>('get', token, `/api/daily-reports/${id}`, undefined, signal ? { signal } : undefined),

  create: (token: string | null, payload: CreateDailyReportPayload): Promise<CreateDailyReportResponse> =>
    requestData<CreateDailyReportResponse>('post', token, '/api/daily-reports', payload),

  startTranscription: (token: string | null, id: string): Promise<DailyReport> =>
    requestData<DailyReport>('post', token, `/api/daily-reports/${id}/transcribe`),

  updateTranscript: (token: string | null, id: string, transcript: string): Promise<DailyReport> =>
    requestData<DailyReport>('patch', token, `/api/daily-reports/${id}`, { transcript }),

  getAudioUrl: (token: string | null, id: string, signal?: AbortSignal): Promise<{ url: string }> =>
    requestData<{ url: string }>('get', token, `/api/daily-reports/${id}/audio`, undefined, signal ? { signal } : undefined),

  remove: (token: string | null, id: string): Promise<void> =>
    requestVoid('delete', token, `/api/daily-reports/${id}`),

  uploadAudio: putPresignedBlob,
};

type RawBehaviorInsights = Partial<BehaviorInsights> & { recentOccurrences?: BehaviorOccurrence[] };

export const behaviorInsightsApi = {
  get: async (token: string | null, childId: string, days = 30, signal?: AbortSignal): Promise<BehaviorInsights> => {
    const raw = (await requestData<RawBehaviorInsights | null>(
      'get',
      token,
      '/api/logs/insights/behavior',
      undefined,
      { params: { childId, days }, signal },
    )) ?? {};
    return {
      totalCount: raw.totalCount ?? 0,
      previousCount: raw.previousCount ?? 0,
      percentChange: raw.percentChange ?? null,
      averageIntensity: raw.averageIntensity ?? null,
      byWeekday: raw.byWeekday ?? {},
      byHour: raw.byHour ?? {},
      topAntecedents: raw.topAntecedents ?? [],
      topBehaviors: raw.topBehaviors ?? [],
      recent: raw.recent ?? raw.recentOccurrences ?? [],
    };
  },
};
