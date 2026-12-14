import type {
  CreateInsuranceDenialPayload,
  InsuranceDenial,
  UpdateInsuranceDenialPayload,
} from '../../types/rights';
import { requestData, requestList, requestVoid } from '../http';

const BASE = '/api/insurance-denials';

export const insuranceDenialApi = {
  /** Negativas da criança, a mais recente primeiro. */
  list: (token: string | null, childId: string, signal?: AbortSignal): Promise<InsuranceDenial[]> =>
    requestList<InsuranceDenial>('get', token, BASE, undefined, {
      params: { childId },
      ...(signal ? { signal } : {}),
    }),

  create: (token: string | null, payload: CreateInsuranceDenialPayload): Promise<InsuranceDenial> =>
    requestData<InsuranceDenial>('post', token, BASE, payload),

  update: (token: string | null, id: string, payload: UpdateInsuranceDenialPayload): Promise<InsuranceDenial> =>
    requestData<InsuranceDenial>('patch', token, `${BASE}/${encodeURIComponent(id)}`, payload),

  remove: (token: string | null, id: string): Promise<void> =>
    requestVoid('delete', token, `${BASE}/${encodeURIComponent(id)}`),
};
