import type { AboutContent, AboutPage, AboutShare, AboutSuggestion } from '../../types/about';
import { publicRequestData, requestData, requestList, requestVoid } from '../http';

const base = (childId: string) => `/api/about/children/${childId}`;

export const aboutApi = {
  get: (token: string | null, childId: string, signal?: AbortSignal): Promise<AboutPage> =>
    requestData<AboutPage>('get', token, base(childId), undefined, signal ? { signal } : undefined),

  save: (token: string | null, childId: string, content: AboutContent): Promise<AboutPage> =>
    requestData<AboutPage>('put', token, base(childId), content),

  suggestions: (token: string | null, childId: string, signal?: AbortSignal): Promise<AboutSuggestion[]> =>
    requestList<AboutSuggestion>('get', token, `${base(childId)}/suggestions`, undefined, signal ? { signal } : undefined),

  listShares: (token: string | null, childId: string, signal?: AbortSignal): Promise<AboutShare[]> =>
    requestList<AboutShare>('get', token, `${base(childId)}/shares`, undefined, signal ? { signal } : undefined),

  createShare: (token: string | null, childId: string, expiresInDays: number | null): Promise<AboutShare & { token: string }> =>
    requestData<AboutShare & { token: string }>('post', token, `${base(childId)}/shares`, { expiresInDays }),

  revealToken: async (token: string | null, childId: string, id: string): Promise<string> =>
    (await requestData<{ token: string }>('get', token, `${base(childId)}/shares/${id}/token`)).token,

  revokeShare: (token: string | null, childId: string, id: string): Promise<void> =>
    requestVoid('delete', token, `${base(childId)}/shares/${id}`),

  /** Pública: sem sessão. */
  getPublic: (shareToken: string, signal?: AbortSignal): Promise<AboutPage> =>
    publicRequestData<AboutPage>(`/api/about/public/${shareToken}`, signal),

  /** Profissional com compartilhamento ativo da criança. */
  getShared: (token: string | null, childId: string, signal?: AbortSignal): Promise<AboutPage> =>
    requestData<AboutPage>('get', token, `/api/shared/children/${childId}/about`, undefined, signal ? { signal } : undefined),
};

/** Endereço do link público. */
export function aboutShareUrl(shareToken: string): string {
  const origin = typeof window === 'undefined' ? '' : window.location.origin;
  return `${origin}/about/${shareToken}`;
}
