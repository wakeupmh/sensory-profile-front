import type { MedicationDose } from '../../types/medical';
import { requestData, requestList, requestVoid } from '../http';

const base = (childId: string) => `/api/children/${encodeURIComponent(childId)}/medication-doses`;

export const medicationDoseApi = {
  /** Doses das últimas 24 horas, a mais recente primeiro. */
  list: (token: string | null, childId: string, signal?: AbortSignal): Promise<MedicationDose[]> =>
    requestList<MedicationDose>('get', token, base(childId), undefined, signal ? { signal } : undefined),

  give: (token: string | null, childId: string, medicationId: string, givenAt?: string): Promise<MedicationDose> =>
    requestData<MedicationDose>('post', token, base(childId), { medicationId, ...(givenAt ? { givenAt } : {}) }),

  remove: (token: string | null, childId: string, id: string): Promise<void> =>
    requestVoid('delete', token, `${base(childId)}/${encodeURIComponent(id)}`),
};
