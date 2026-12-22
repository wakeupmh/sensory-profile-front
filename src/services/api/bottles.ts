import type { HandoffItem, HandoffItemKind } from '../../types/handoff';
import api, { publicRequestData, requestData, requestList, requestVoid } from '../http';

/** A garrafa pessoal. O texto só vem quando a pessoa abre. */
export interface Bottle {
  id: string;
  createdAt: string;
  openedAt: string | null;
}
export interface BottleShelf {
  bottles: Bottle[];
  ashore: Bottle | null;
}

export type BottleReply = 'read' | 'helped' | 'could_not';

export interface HandoffBottle {
  id: string;
  handoffId: string;
  recipientLabel: string;
  reply: BottleReply | null;
  repliedAt: string | null;
  expiresAt: string;
  createdAt: string;
}
export interface PublicHandoffBottle {
  childFirstName: string;
  recipientLabel: string;
  lines: HandoffItem[];
  note: string | null;
  reply: BottleReply | null;
  expiresAt: string;
}

/** O que voltou para quem mandou: garrafa do turno ou formulário respondido. */
export interface ReturnedReply {
  kind: 'handoff' | 'form';
  id: string;
  childId: string;
  childFirstName: string;
  recipientLabel: string;
  reply: BottleReply | null;
  submissionId: string | null;
  at: string;
}

const MINE = '/api/me/bottles';
const child = (id: string) => `/api/children/${encodeURIComponent(id)}`;
const pub = (token: string) => `/api/handoff-bottles/public/${encodeURIComponent(token)}`;

export const bottleApi = {
  shelf: (token: string | null, signal?: AbortSignal): Promise<BottleShelf> =>
    requestData<BottleShelf>('get', token, MINE, undefined, { signal }),
  create: (token: string | null, body: string): Promise<Bottle> => requestData<Bottle>('post', token, MINE, { body }),
  open: (token: string | null, id: string): Promise<Bottle & { body: string }> =>
    requestData<Bottle & { body: string }>('post', token, `${MINE}/${encodeURIComponent(id)}/open`),
  remove: (token: string | null, id: string): Promise<void> => requestVoid('delete', token, `${MINE}/${encodeURIComponent(id)}`),
};

export const handoffBottleApi = {
  list: (token: string | null, childId: string, signal?: AbortSignal): Promise<HandoffBottle[]> =>
    requestList<HandoffBottle>('get', token, `${child(childId)}/handoff-bottles`, undefined, { signal }),
  create: (
    token: string | null,
    childId: string,
    handoffId: string,
    payload: { recipientLabel: string; kinds: HandoffItemKind[]; includeNote: boolean },
  ): Promise<HandoffBottle & { token: string }> =>
    requestData<HandoffBottle & { token: string }>('post', token, `${child(childId)}/handoffs/${encodeURIComponent(handoffId)}/bottles`, payload),
  remove: (token: string | null, childId: string, id: string): Promise<void> =>
    requestVoid('delete', token, `${child(childId)}/handoff-bottles/${encodeURIComponent(id)}`),
  getPublic: (linkToken: string, signal?: AbortSignal): Promise<PublicHandoffBottle> =>
    publicRequestData<PublicHandoffBottle>(pub(linkToken), signal),
  replyPublic: async (linkToken: string, reply: BottleReply): Promise<void> => {
    await api.post(pub(linkToken), { reply });
  },
};

export const repliesApi = {
  list: (token: string | null, signal?: AbortSignal): Promise<ReturnedReply[]> =>
    requestList<ReturnedReply>('get', token, '/api/me/replies', undefined, { signal }),
  markSeen: (token: string | null, r: Pick<ReturnedReply, 'kind' | 'id'>): Promise<void> =>
    requestVoid('post', token, `/api/me/replies/${r.kind}/${encodeURIComponent(r.id)}/seen`),
};
