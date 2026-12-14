import { requestData } from '../http';

/** One of the carer's own check-ins. Private: only the account owner reads it. */
export interface CarerCheckIn {
  id: string;
  level: number;
  note: string | null;
  createdAt: string;
}

export interface CarerCheckInList {
  entries: CarerCheckIn[];
  checkedInToday: boolean;
  /** 3+ of the last 5 check-ins were rough (1–2). */
  nudge: boolean;
}

export const carerApi = {
  list: (token: string | null): Promise<CarerCheckInList> => requestData<CarerCheckInList>('get', token, '/api/me/checkins'),
  create: (token: string | null, payload: { level: number; note?: string | null }): Promise<CarerCheckIn> =>
    requestData<CarerCheckIn>('post', token, '/api/me/checkins', payload),
  remove: (token: string | null, id: string): Promise<void> =>
    requestData<void>('delete', token, `/api/me/checkins/${encodeURIComponent(id)}`),
};
