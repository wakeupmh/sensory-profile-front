import { requestData, requestVoid } from '../http';

export interface CalendarFeedData {
  /** URL https da assinatura da agenda, ou null quando não está ativa. */
  url: string | null;
}

const PATH = '/api/calendar-feed';

/** Assinatura de agenda (Google, Apple, Outlook): consultas e lembretes. */
export const calendarFeedApi = {
  get: (token: string | null): Promise<CalendarFeedData> =>
    requestData<CalendarFeedData>('get', token, PATH),

  /** Cria a assinatura, ou rotaciona o link se já existir (o antigo deixa de valer). */
  create: (token: string | null): Promise<CalendarFeedData> =>
    requestData<CalendarFeedData>('post', token, PATH),

  remove: (token: string | null): Promise<void> =>
    requestVoid('delete', token, PATH),
};
