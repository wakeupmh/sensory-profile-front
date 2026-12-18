import type { ChildProfile, PaginatedTimeline, TimelineEvent } from '../../types/child';
import { requestData, requestList, requestPage, requestVoid } from '../http';
import { extractTokenSubject, saveCrisisChildSnapshot } from '../offline/crisisSnapshot';

export interface ChildData {
  id: string;
  userId: string;
  name: string;
  birthDate: string;
  gender?: 'male' | 'female' | 'other';
  nationalIdentity?: string;
  otherInfo?: string;
  sensoryTriggers?: string | null;
  calmingStrategies?: string | null;
  emergencyContact?: string | null;
  createdAt: string;
  updatedAt: string;
}

export type ChildPayload = Omit<ChildData, 'id' | 'userId' | 'createdAt' | 'updatedAt'>;
export type ChildUpdatePayload = Omit<Partial<ChildPayload>, 'gender' | 'nationalIdentity' | 'otherInfo'> & {
  gender?: 'male' | 'female' | 'other' | null;
  nationalIdentity?: string | null;
  otherInfo?: string | null;
};

// Token por último aqui, preservando a ordem que as telas de criança já usam.
export const childApi = {
  list: async (token: string | null, signal?: AbortSignal): Promise<ChildData[]> => {
    const list = await requestList<ChildData>('get', token, '/api/children', undefined, signal ? { signal } : undefined);
    const subject = extractTokenSubject(token);
    if (subject) saveCrisisChildSnapshot(subject, list);
    return list;
  },

  get: (id: string, token: string | null, signal?: AbortSignal): Promise<ChildData> =>
    requestData<ChildData>('get', token, `/api/children/${id}`, undefined, signal ? { signal } : undefined),

  create: (payload: ChildPayload, token: string | null): Promise<ChildData> =>
    requestData<ChildData>('post', token, '/api/children', payload),

  update: (id: string, payload: ChildUpdatePayload, token: string | null): Promise<ChildData> =>
    requestData<ChildData>('put', token, `/api/children/${id}`, payload),

  delete: (id: string, token: string | null): Promise<void> =>
    requestVoid('delete', token, `/api/children/${id}`),

  getProfile: (id: string, token: string | null, periodDays = 30, signal?: AbortSignal): Promise<ChildProfile> =>
    requestData<ChildProfile>('get', token, `/api/children/${id}/profile`, undefined, {
      params: { periodDays },
      signal,
    }),

  getTimeline: (
    id: string,
    token: string | null,
    params: { page?: number; limit?: number; from?: string; to?: string } = {},
    signal?: AbortSignal,
  ): Promise<PaginatedTimeline> =>
    requestPage<TimelineEvent>('get', token, `/api/children/${id}/timeline`, undefined, { params, signal }),
};
