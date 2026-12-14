import type { InsuranceDenialStatus } from '../../types/rights';

/**
 * Cores da situação. Nenhuma é vermelha: negativa é um fato a acompanhar, não um alarme.
 */
export const DENIAL_STATUS_TONE: Record<InsuranceDenialStatus, string> = {
  open: 'var(--color-accent-soft)',
  appealed: 'var(--color-brand-yellow)',
  resolved: 'var(--color-brand-mint)',
};
