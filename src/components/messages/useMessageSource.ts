import { useDomainResource } from '../../hooks/useDomainResource';
import { educationPlanApi, logApi, medicationApi, comorbidityApi } from '../../services/api';
import type { ChildData } from '../../services/api';
import type { MessageSourceData } from './messageValues';

export interface MessageSourceState {
  data: MessageSourceData | null;
  loading: boolean;
  /** Alguma das buscas falhou. Os textos saem sem esses dados, sem erro na tela. */
  partial: boolean;
}

/**
 * Dados da criança para preencher os textos. Cada parte é buscada à parte: se
 * uma falhar (ex.: registros), as outras continuam valendo e o texto só não
 * traz aquela linha.
 */
export function useMessageSource(childId: string, child: ChildData | null): MessageSourceState {
  const resource = useDomainResource<Omit<MessageSourceData, 'child'> & { partial: boolean }>(
    async (token) => {
      const [meds, comorbs, plans, logs] = await Promise.allSettled([
        medicationApi.list(token, { childId }),
        comorbidityApi.list(token, { childId }),
        educationPlanApi.list(token, { childId }),
        // Só registros de crise ("abc" com comportamento Crise): o mais recente basta.
        logApi.getLogs(token, { childId, logType: 'abc', limit: 100 }),
      ]);
      const partial = [meds, comorbs, plans, logs].some((r) => r.status === 'rejected');
      return {
        medications: meds.status === 'fulfilled' ? meds.value : [],
        comorbidities: comorbs.status === 'fulfilled' ? comorbs.value : [],
        educationPlans: plans.status === 'fulfilled' ? plans.value : [],
        crisisLogs: logs.status === 'fulfilled' ? logs.value.data : [],
        partial,
      };
    },
    [childId],
    { enabled: Boolean(childId) },
  );

  if (!resource.data) {
    return { data: null, loading: resource.loading, partial: false };
  }
  const { partial, ...rest } = resource.data;
  return {
    data: { child, ...rest },
    loading: resource.loading,
    partial,
  };
}
