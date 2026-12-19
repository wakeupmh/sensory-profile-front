import type { ChildProfile, PaginatedTimeline, TimelineEvent } from '../../types/child';
import { getDelegateChildId } from '../delegateChild';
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

export const CHILDREN_LIST_TTL_MS = 45_000;

interface CacheEntry {
  data: ChildData[];
  expiresAt: number;
}

const listCache = new Map<string, CacheEntry>();
const inFlightList = new Map<string, Promise<ChildData[]>>();
let cacheEpoch = 0;

function childrenCacheKey(token: string | null): string | null {
  const subject = extractTokenSubject(token);
  if (!subject) return null;
  const delegateChildId = getDelegateChildId();
  return delegateChildId ? `${subject}:delegate:${delegateChildId}` : subject;
}

function awaitWithSignal<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) {
    return Promise.reject(new DOMException('The operation was aborted.', 'AbortError'));
  }
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => {
      reject(new DOMException('The operation was aborted.', 'AbortError'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener('abort', onAbort);
        resolve(value);
      },
      (err) => {
        signal.removeEventListener('abort', onAbort);
        reject(err);
      },
    );
  });
}

function invalidateChildrenListCache(token?: string | null): void {
  cacheEpoch += 1;
  const subject = token ? extractTokenSubject(token) : null;
  if (!subject) {
    listCache.clear();
    inFlightList.clear();
    return;
  }
  for (const key of listCache.keys()) {
    if (key === subject || key.startsWith(`${subject}:delegate:`)) listCache.delete(key);
  }
  for (const key of inFlightList.keys()) {
    if (key === subject || key.startsWith(`${subject}:delegate:`)) inFlightList.delete(key);
  }
}

export function resetChildrenListCache(): void {
  cacheEpoch += 1;
  listCache.clear();
  inFlightList.clear();
}

// Token por último aqui, preservando a ordem que as telas de criança já usam.
export const childApi = {
  list: async (token: string | null, signal?: AbortSignal): Promise<ChildData[]> => {
    const key = childrenCacheKey(token);
    if (!key) {
      const list = await requestList<ChildData>('get', token, '/api/children', undefined, signal ? { signal } : undefined);
      return [...list];
    }

    const cached = listCache.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      return awaitWithSignal(Promise.resolve([...cached.data]), signal);
    }

    let pending = inFlightList.get(key);
    if (!pending) {
      const epoch = cacheEpoch;
      const subject = extractTokenSubject(token);
      pending = requestList<ChildData>('get', token, '/api/children')
        .then((list) => {
          if (subject) saveCrisisChildSnapshot(subject, list);
          if (epoch === cacheEpoch) {
            listCache.set(key, { data: [...list], expiresAt: Date.now() + CHILDREN_LIST_TTL_MS });
          }
          return list;
        })
        .finally(() => {
          if (inFlightList.get(key) === pending) inFlightList.delete(key);
        });
      inFlightList.set(key, pending);
    }

    const result = await awaitWithSignal(pending, signal);
    return [...result];
  },

  get: (id: string, token: string | null, signal?: AbortSignal): Promise<ChildData> =>
    requestData<ChildData>('get', token, `/api/children/${id}`, undefined, signal ? { signal } : undefined),

  create: async (payload: ChildPayload, token: string | null): Promise<ChildData> => {
    const created = await requestData<ChildData>('post', token, '/api/children', payload);
    invalidateChildrenListCache(token);
    return created;
  },

  update: async (id: string, payload: ChildUpdatePayload, token: string | null): Promise<ChildData> => {
    const updated = await requestData<ChildData>('put', token, `/api/children/${id}`, payload);
    invalidateChildrenListCache(token);
    return updated;
  },

  delete: async (id: string, token: string | null): Promise<void> => {
    await requestVoid('delete', token, `/api/children/${id}`);
    invalidateChildrenListCache(token);
  },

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
