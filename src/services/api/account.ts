import type { AccountErasureResult, DataExportResponse } from '../../types/dataExport';
import type {
  CreateUploadUrlPayload,
  CreateUploadUrlResponse,
  DocumentRecord,
  DownloadUrlResponse,
  UpdateDocumentPayload,
} from '../../types/documents';
import type {
  NotificationPreferences,
  PushSubscriptionPayload,
  UpdateNotificationPreferencesPayload,
} from '../../types/notifications';
import type {
  AssignedReminder,
  CreateReminderPayload,
  Reminder,
  ReminderOrigin,
  ReminderPerson,
  UpdateReminderPayload,
  UpcomingReminder,
} from '../../types/reminders';
import type { SearchResults } from '../../types/search';
import {
  createResourceApi,
  putPresignedFile,
  requestData,
  requestList,
  requestVoid,
} from '../http';

// ─── Reminders feed (manual + derived) ──────────────────────────────

export interface RawUpcomingReminderItem {
  source: 'custom' | 'derived';
  type: string;
  id: string;
  childId: string;
  title: string;
  dueAt: string;
  hasTime?: boolean;
  resourceType: string | null;
  resourceId: string | null;
  /** Presente quando o feed traz o responsável (lembretes manuais). */
  assigneeUserId?: string | null;
  assigneeName?: string | null;
}

const DERIVED_TYPE_TO_ORIGIN: Record<string, ReminderOrigin> = {
  medical_followup: 'medical',
  education_review: 'school',
  education_plan_end: 'school',
  school_followup: 'school',
  milestone_target: 'milestone',
  medication_ending: 'medication',
  document_expiring: 'document',
};

export function toUpcomingReminder(raw: RawUpcomingReminderItem): UpcomingReminder {
  const item: UpcomingReminder = {
    id: raw.id,
    childId: raw.childId,
    title: raw.title,
    dueAt: raw.dueAt,
    origin: raw.source === 'custom' ? 'manual' : (DERIVED_TYPE_TO_ORIGIN[raw.type] ?? 'manual'),
    status: 'pending',
  };
  if (raw.hasTime) item.hasTime = true;
  if (raw.assigneeUserId !== undefined) item.assigneeUserId = raw.assigneeUserId;
  if (raw.assigneeName !== undefined) item.assigneeName = raw.assigneeName;
  return item;
}

const reminderResource = createResourceApi<Reminder, CreateReminderPayload, UpdateReminderPayload>({
  basePath: '/api/reminders',
});

export const reminderApi = {
  getUpcoming: async (token: string | null, childId: string, days = 14, signal?: AbortSignal): Promise<UpcomingReminder[]> => {
    const raw = await requestList<RawUpcomingReminderItem>(
      'get',
      token,
      '/api/reminders/upcoming',
      undefined,
      { params: { childId, days }, signal },
    );
    return raw.map(toUpcomingReminder);
  },

  get: reminderResource.get,
  create: reminderResource.create,
  update: reminderResource.update,

  /** Pessoas da criança que podem receber um lembrete: o dono e os cuidadores com convite aceito. */
  people: async (token: string | null, childId: string, signal?: AbortSignal): Promise<ReminderPerson[]> =>
    (await requestData<{ people: ReminderPerson[] }>('get', token, '/api/reminders/people', undefined, { params: { childId }, signal })).people ?? [],

  /** Lembretes pendentes atribuídos a você, de qualquer dono de criança (vencidos há até 7 dias ou nos próximos 14). */
  assignedToMe: async (token: string | null, signal?: AbortSignal): Promise<AssignedReminder[]> =>
    (await requestData<{ reminders: AssignedReminder[] }>('get', token, '/api/reminders/assigned-to-me', undefined, signal ? { signal } : undefined)).reminders ?? [],

  /** "Feito" de quem recebeu o lembrete: rota própria, porque o lembrete é de outro dono. */
  markAssignedDone: (token: string | null, id: string): Promise<void> =>
    requestVoid('post', token, `/api/reminders/assigned-to-me/${encodeURIComponent(id)}/done`),
};

// ─── Reminder e-mail delivery & push preferences ─────────────────────

export const notificationApi = {
  getPreferences: (token: string | null, signal?: AbortSignal): Promise<NotificationPreferences> =>
    requestData<NotificationPreferences>('get', token, '/api/notifications/preferences', undefined, signal ? { signal } : undefined),

  updatePreferences: (
    token: string | null,
    payload: UpdateNotificationPreferencesPayload,
  ): Promise<NotificationPreferences> =>
    requestData<NotificationPreferences>('patch', token, '/api/notifications/preferences', payload),

  /** "Modo dia difícil": avisa o servidor para o resumo diário segurar tudo menos remédio. Best-effort. */
  setCalmUntil: (token: string | null, calmUntil: string | null): Promise<NotificationPreferences> =>
    requestData<NotificationPreferences>('put', token, '/api/notifications/preferences', { calmUntil }),

  /** `null` when this deployment has no push keys (older servers answered 503 instead). */
  getPushPublicKey: async (token: string | null): Promise<string | null> =>
    (await requestData<{ publicKey: string | null }>('get', token, '/api/notifications/push-subscriptions/public-key')).publicKey ?? null,

  subscribeToPush: (token: string | null, subscription: PushSubscriptionPayload): Promise<void> =>
    requestVoid('post', token, '/api/notifications/push-subscriptions', subscription),

  unsubscribeFromPush: (token: string | null, endpoint: string): Promise<void> =>
    requestVoid('delete', token, '/api/notifications/push-subscriptions', { endpoint }),
};

// ─── Documents (S3 presigned upload/download) ───────────────────────

const documentResource = createResourceApi<
  DocumentRecord, never, UpdateDocumentPayload,
  { childId?: string; resourceType?: string; resourceId?: string }
>({ basePath: '/api/documents' });

export const documentApi = {
  list: documentResource.list,
  update: documentResource.update,
  delete: documentResource.delete,

  createUploadUrl: (token: string | null, payload: CreateUploadUrlPayload): Promise<CreateUploadUrlResponse> =>
    requestData<CreateUploadUrlResponse>('post', token, '/api/documents/upload-url', payload),

  getDownloadUrl: (token: string | null, id: string): Promise<DownloadUrlResponse> =>
    requestData<DownloadUrlResponse>('get', token, `/api/documents/${id}/download-url`),

  /** Uploads the raw file bytes directly to the presigned S3 URL (no auth header — the URL itself is the credential). */
  uploadToPresignedUrl: putPresignedFile,
};

// ─── Data export, search & account erasure (LGPD) ───────────────────

export const dataExportApi = {
  request: (token: string | null, childId: string): Promise<DataExportResponse> =>
    requestData<DataExportResponse>('get', token, `/api/children/${childId}/export`),
};

export const searchApi = {
  search: (token: string | null, query: string, signal?: AbortSignal): Promise<SearchResults> =>
    requestData<SearchResults>('get', token, '/api/search', undefined, { params: { q: query }, signal }),
};

/** LGPD Art. 11/14: a versão do termo em vigor e a que esta conta aceitou. */
export interface ConsentStatus {
  currentVersion: string;
  acceptedVersion: string | null;
  acceptedAt: string | null;
}

export const accountApi = {
  getConsent: (token: string | null): Promise<ConsentStatus> =>
    requestData<ConsentStatus>('get', token, '/api/account/consent'),

  acceptConsent: (token: string | null, version: string): Promise<ConsentStatus> =>
    requestData<ConsentStatus>('post', token, '/api/account/consent', { version }),

  exportAll: (token: string | null): Promise<DataExportResponse> =>
    requestData<DataExportResponse>('get', token, '/api/account/export'),

  eraseAccount: (token: string | null): Promise<AccountErasureResult> =>
    requestData<AccountErasureResult>('delete', token, '/api/account'),
};
