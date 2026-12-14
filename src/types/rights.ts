// Negativas do plano de saúde e progresso das listas de direitos.
// Contrato: GET/POST/PATCH/DELETE /api/insurance-denials (ver relief-spec).

export type InsuranceDenialStatus = 'open' | 'appealed' | 'resolved';

export const INSURANCE_DENIAL_STATUSES: InsuranceDenialStatus[] = ['open', 'appealed', 'resolved'];

export interface InsuranceDenial {
  id: string;
  childId: string;
  deniedOn: string; // 'YYYY-MM-DD'
  insurer: string | null;
  item: string;
  protocol: string | null;
  reason: string | null;
  status: InsuranceDenialStatus;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateInsuranceDenialPayload {
  childId: string;
  deniedOn: string;
  item: string;
  insurer?: string | null;
  protocol?: string | null;
  reason?: string | null;
  status?: InsuranceDenialStatus;
  notes?: string | null;
}

export type UpdateInsuranceDenialPayload = Partial<Omit<CreateInsuranceDenialPayload, 'childId'>>;

/** Identificadores dos itens marcados numa lista de direitos (por criança). */
export type RightsProgress = Record<string, string[]>;
