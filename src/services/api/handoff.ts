import type { CareHandoff, HandoffDraft } from '../../types/handoff';
import { requestData, requestList, requestVoid } from '../http';

const base = (childId: string) => `/api/children/${encodeURIComponent(childId)}/handoffs`;

export const handoffApi = {
  /** O que seria o turno agora (desde o turno anterior, ou as últimas 12 horas). Não grava. */
  draft: (token: string | null, childId: string, signal?: AbortSignal): Promise<HandoffDraft> =>
    requestData<HandoffDraft>('get', token, `${base(childId)}/draft`, undefined, signal ? { signal } : undefined),

  create: (token: string | null, childId: string, note: string | null): Promise<CareHandoff> =>
    requestData<CareHandoff>('post', token, base(childId), { note }),

  list: (token: string | null, childId: string, limit = 5, signal?: AbortSignal): Promise<CareHandoff[]> =>
    requestList<CareHandoff>('get', token, `${base(childId)}?limit=${limit}`, undefined, signal ? { signal } : undefined),

  remove: (token: string | null, childId: string, id: string): Promise<void> =>
    requestVoid('delete', token, `${base(childId)}/${encodeURIComponent(id)}`),
};
