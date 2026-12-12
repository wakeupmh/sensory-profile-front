import type { AIRateLimitInfo } from '../../types/aiSummaries';
import type {
  CreateLearningPayload,
  ExtractLearningsPayload,
  Learning,
  LearningQueryParams,
  LearningSuggestion,
  UpdateLearningPayload,
} from '../../types/learnings';
import { createPagedResourceApi, requestData } from '../http';
import { aiRequest } from './ai';

const learningResource = createPagedResourceApi<
  Learning,
  CreateLearningPayload,
  UpdateLearningPayload,
  LearningQueryParams
>({
  basePath: '/api/learnings',
});

export const learningApi = {
  ...learningResource,

  apply: (token: string | null, id: string): Promise<Learning> =>
    requestData<Learning>('post', token, `/api/learnings/${id}/apply`),

  extract: async (
    token: string | null,
    payload: ExtractLearningsPayload,
    signal?: AbortSignal,
  ): Promise<{ suggestions: LearningSuggestion[]; rateLimit: AIRateLimitInfo }> => {
    const { data, rateLimit } = await aiRequest<LearningSuggestion[]>(
      'post',
      token,
      '/api/learnings/extract',
      payload,
      undefined,
      signal,
    );
    return { suggestions: data ?? [], rateLimit };
  },
};
