import type { SortedSpeech } from '../../types/speech';
import type { BehaviorInsights, BehaviorOccurrence, BehaviorTopItem } from '../../types/behaviorInsights';
import type { ChildPatterns } from '../../types/patterns';
import type { ChildMoments } from '../../types/moments';
import type { ChildNoticed, Noticed } from '../../types/noticed';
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
  deleteLog: (token: string | null, id: string): Promise<void> => requestVoid('delete', token, `/api/logs/${id}`),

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
  /** "Conta pra Vela": separa a fala em itens para conferir. Não grava nada. */
  sort: (token: string | null, text: string, today: string): Promise<SortedSpeech> =>
    requestData<SortedSpeech>('post', token, '/api/voice-notes/sort', { text, today, doses: true }),

  create: (token: string | null, mimeType: string, sizeBytes: number): Promise<CreateVoiceNoteResponse> =>
    requestData<CreateVoiceNoteResponse>('post', token, '/api/voice-notes', { mimeType, sizeBytes }),

  startTranscription: (token: string | null, id: string): Promise<VoiceNote> =>
    requestData<VoiceNote>('post', token, `/api/voice-notes/${id}/transcribe`),

  get: (token: string | null, id: string, signal?: AbortSignal): Promise<VoiceNote> =>
    requestData<VoiceNote>('get', token, `/api/voice-notes/${id}`, undefined, signal ? { signal } : undefined),

  uploadAudio: putPresignedBlob,

  /** A one-minute URL to stream the dictation straight to Transcribe. */
  startLive: (token: string | null): Promise<{ url: string; sampleRate: number; expiresAt: string }> =>
    requestData('post', token, '/api/voice-notes/live'),

  /** Punctuation pass for text transcribed live; returns the text unchanged on any server-side hiccup. */
  polish: (token: string | null, text: string, signal?: AbortSignal): Promise<{ text: string }> =>
    requestData('post', token, '/api/voice-notes/polish', { text }, signal ? { signal } : undefined),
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

type WeekdayBucket = { weekday: number; count: number };
type HourBucket = { hour: number; count: number };

type RawBehaviorInsights = Partial<
  Omit<BehaviorInsights, 'byWeekday' | 'byHour'>
> & {
  totalIncidents?: number;
  previousPeriodIncidents?: number;
  changePercent?: number | null;
  byWeekday?: Record<string, number> | WeekdayBucket[];
  byHour?: Record<string, number> | HourBucket[];
  recentOccurrences?: BehaviorOccurrence[];
  recentIncidents?: BehaviorOccurrence[];
  averageDurationMinutes?: number | null;
  topHelped?: BehaviorTopItem[];
};

function normalizeBucketMap<K extends 'weekday' | 'hour'>(
  raw: Record<string, number> | Array<Record<K, number> & { count: number }> | undefined,
  keyField: K,
): Record<string, number> {
  if (!raw) return {};
  if (Array.isArray(raw)) {
    const out: Record<string, number> = {};
    for (const item of raw) {
      if (item && typeof item[keyField] === 'number' && typeof item.count === 'number') {
        out[String(item[keyField])] = item.count;
      }
    }
    return out;
  }
  return raw;
}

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
      totalCount: raw.totalCount ?? raw.totalIncidents ?? 0,
      previousCount: raw.previousCount ?? raw.previousPeriodIncidents ?? 0,
      percentChange: raw.percentChange ?? raw.changePercent ?? null,
      averageIntensity: raw.averageIntensity ?? null,
      byWeekday: normalizeBucketMap(raw.byWeekday, 'weekday'),
      byHour: normalizeBucketMap(raw.byHour, 'hour'),
      topAntecedents: raw.topAntecedents ?? [],
      topBehaviors: raw.topBehaviors ?? [],
      recent: raw.recent ?? raw.recentIncidents ?? raw.recentOccurrences ?? [],
      averageDurationMinutes: raw.averageDurationMinutes ?? null,
      topHelped: raw.topHelped ?? [],
    };
  },
};

export const patternsApi = {
  /** Associações (nunca causas) entre comportamento e sono/humor/dia/período. */
  get: async (token: string | null, childId: string, days = 60, signal?: AbortSignal): Promise<ChildPatterns> => {
    const raw = await requestData<Partial<ChildPatterns> | null>(
      'get',
      token,
      `/api/children/${encodeURIComponent(childId)}/patterns`,
      undefined,
      { params: { days, tzOffset: new Date().getTimezoneOffset() }, signal },
    );
    return {
      childId,
      status: raw?.status ?? 'insufficient_data',
      periodDays: raw?.periodDays ?? days,
      loggedDays: raw?.loggedDays ?? 0,
      totalEvents: raw?.totalEvents ?? 0,
      findings: raw?.findings ?? [],
      insufficient: raw?.insufficient ?? [],
      noAssociation: raw?.noAssociation ?? [],
    };
  },
};

export const momentsApi = {
  /** Marca momentos como vistos por quem está logado; o servidor não os repete. */
  markSeen: async (token: string | null, childId: string, keys: string[], signal?: AbortSignal): Promise<void> => {
    await requestData<unknown>(
      'post',
      token,
      `/api/children/${encodeURIComponent(childId)}/moments/seen`,
      { keys },
      { signal },
    );
  },
  /** Pequenas vitórias recentes e uma lembrança de ~1 ano (ou 6 meses). */
  get: async (token: string | null, childId: string, signal?: AbortSignal): Promise<ChildMoments> => {
    const raw = await requestData<Partial<ChildMoments> | null>(
      'get',
      token,
      `/api/children/${encodeURIComponent(childId)}/moments`,
      undefined,
      { signal },
    );
    return { childId, wins: raw?.wins ?? [], memory: raw?.memory ?? null };
  },
};

export const noticedApi = {
  /** Uma observação gentil da semana, ou `null`. `tzOffset` em minutos (Date#getTimezoneOffset). */
  get: async (token: string | null, childId: string, signal?: AbortSignal): Promise<ChildNoticed> => {
    const tzOffset = new Date().getTimezoneOffset();
    const raw = await requestData<{ noticed?: Noticed | null } | null>(
      'get',
      token,
      `/api/children/${encodeURIComponent(childId)}/noticed?tzOffset=${tzOffset}`,
      undefined,
      { signal },
    );
    return { childId, noticed: raw?.noticed ?? null };
  },
};
