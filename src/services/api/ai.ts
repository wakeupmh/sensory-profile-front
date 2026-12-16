import axios from 'axios';
import type {
  AIQuestionPayload,
  AIQuestionResponse,
  AIRateLimitInfo,
  AISummaryRecord,
  GenerateAISummaryPayload,
} from '../../types/aiSummaries';
import type { ConsultationBrief, GenerateConsultationBriefPayload } from '../../types/consultationBrief';
import api, { getAuthHeaders, type ApiEnvelope } from '../http';

export class AIRateLimitError extends Error {
  info: AIRateLimitInfo;
  constructor(info: AIRateLimitInfo) {
    super('Limite de uso da IA atingido.');
    this.name = 'AIRateLimitError';
    this.info = info;
  }
}

export function parseRateLimitInfo(headers: Record<string, unknown>): AIRateLimitInfo {
  const remaining = headers['ratelimit-remaining'];
  const limit = headers['ratelimit-limit'];
  const retryAfter = headers['retry-after'];
  return {
    limit: limit ? Number(limit) : 5,
    remaining: remaining !== undefined ? Number(remaining) : null,
    retryAfterSeconds: retryAfter ? Number(retryAfter) : null,
  };
}

/**
 * Fora do núcleo por um motivo só: estas rotas têm cota, e a cota vive nos
 * HEADERS da resposta — que `requestEnvelope` descarta ao devolver o corpo.
 */
export async function aiRequest<T>(
  method: 'get' | 'post',
  token: string | null,
  url: string,
  data?: unknown,
  params?: unknown,
  signal?: AbortSignal,
): Promise<{ data: T; rateLimit: AIRateLimitInfo }> {
  const authHeaders = getAuthHeaders(token);
  try {
    const response = method === 'get'
      ? await api.get<ApiEnvelope<T>>(url, { headers: authHeaders, params, signal })
      : await api.post<ApiEnvelope<T>>(url, data, { headers: authHeaders, signal });
    return { data: response.data.data as T, rateLimit: parseRateLimitInfo(response.headers as Record<string, unknown>) };
  } catch (err) {
    if (axios.isAxiosError(err) && err.response?.status === 429) {
      const body = err.response.data ?? {};
      const info = parseRateLimitInfo(err.response.headers as Record<string, unknown>);
      throw new AIRateLimitError({
        limit: info.limit,
        remaining: 0,
        retryAfterSeconds: info.retryAfterSeconds ?? body.retryAfterSeconds ?? body.retryAfter ?? null,
      });
    }
    throw err;
  }
}

/** What GET/POST /api/consolidated/ai-summaries sends for one saved summary. */
interface RawAISummary {
  id: string;
  childId: string;
  periodFrom: string;
  periodTo: string;
  modelId: string;
  content: string;
  createdAt: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function toAISummaryRecord(raw: RawAISummary): AISummaryRecord {
  const span = new Date(raw.periodTo).getTime() - new Date(raw.periodFrom).getTime();
  return {
    id: raw.id,
    childId: raw.childId,
    periodDays: Number.isFinite(span) ? Math.max(1, Math.round(span / DAY_MS)) : 0,
    model: raw.modelId ?? '',
    summary: raw.content ?? '',
    createdAt: raw.createdAt,
  };
}

export const aiSummaryApi = {
  list: async (token: string | null, childId: string, signal?: AbortSignal): Promise<AISummaryRecord[]> => {
    const { data } = await aiRequest<RawAISummary[]>('get', token, '/api/consolidated/ai-summaries', undefined, { childId }, signal);
    return (data ?? []).map(toAISummaryRecord);
  },

  generate: async (
    token: string | null,
    payload: GenerateAISummaryPayload,
  ): Promise<{ record: AISummaryRecord; rateLimit: AIRateLimitInfo }> => {
    const { data, rateLimit } = await aiRequest<RawAISummary>('post', token, '/api/consolidated/ai-summaries', payload);
    return { record: toAISummaryRecord(data), rateLimit };
  },
};

export const aiQuestionApi = {
  ask: async (token: string | null, payload: AIQuestionPayload): Promise<{ answer: string; rateLimit: AIRateLimitInfo }> => {
    const { data, rateLimit } = await aiRequest<AIQuestionResponse>('post', token, '/api/consolidated/ai-question', payload);
    return { answer: data.answer, rateLimit };
  },
};

interface RawConsultationBrief {
  brief?: RawConsultationBrief | string;
  whatChanged?: string;
  changesSinceLastVisit?: string;
  changes?: string;
  currentTreatments?: string;
  medications?: string;
  treatments?: string;
  suggestedQuestions?: string[] | string;
  questions?: string[] | string;
}

export const consultationBriefApi = {
  generate: async (
    token: string | null,
    payload: GenerateConsultationBriefPayload,
  ): Promise<{ brief: ConsultationBrief; rateLimit: AIRateLimitInfo }> => {
    const { data, rateLimit } = await aiRequest<RawConsultationBrief>('post', token, '/api/consolidated/consultation-brief', payload);
    const rawBrief: RawConsultationBrief | string | undefined = data?.brief ?? data;
    const raw: RawConsultationBrief =
      typeof rawBrief === 'string' ? { whatChanged: rawBrief } : (rawBrief ?? {});
    const rawQuestions = raw.suggestedQuestions ?? raw.questions;
    const brief: ConsultationBrief = {
      whatChanged: raw.whatChanged ?? raw.changesSinceLastVisit ?? raw.changes ?? '',
      currentTreatments: raw.currentTreatments ?? raw.medications ?? raw.treatments ?? '',
      suggestedQuestions: Array.isArray(rawQuestions)
        ? rawQuestions
        : typeof rawQuestions === 'string' && rawQuestions
          ? [rawQuestions]
          : [],
    };
    return { brief, rateLimit };
  },
};
