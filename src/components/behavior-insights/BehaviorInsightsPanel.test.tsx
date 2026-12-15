import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n, { loadAppStrings } from '../../i18n';
import BehaviorInsightsPanel from './BehaviorInsightsPanel';
import type { BehaviorInsights } from '../../types/behaviorInsights';

const get = vi.fn();
const auth = { getToken: async () => 'tok' };
vi.mock('../../context/AuthContext', () => ({ useAuthContext: () => auth }));
vi.mock('../../services/api', () => ({ behaviorInsightsApi: { get: (...a: unknown[]) => get(...a) } }));

const base: BehaviorInsights = {
  totalCount: 4,
  previousCount: 2,
  percentChange: null,
  averageIntensity: null,
  byWeekday: {},
  byHour: {},
  topAntecedents: [],
  topBehaviors: [],
  recent: [],
};

const renderPanel = () =>
  render(
    <MemoryRouter>
      <BehaviorInsightsPanel childId="c1" />
    </MemoryRouter>,
  );

beforeAll(async () => {
  await loadAppStrings(['pt-BR', 'en-US']);
  await i18n.changeLanguage('pt-BR');
});
beforeEach(() => get.mockReset());

describe('BehaviorInsightsPanel: seção "Nas crises"', () => {
  it('fica escondida sem dados de duração nem de ajuda', async () => {
    get.mockResolvedValue({ ...base, averageDurationMinutes: null, topHelped: [] });
    renderPanel();

    expect(await screen.findByText('Padrões de comportamento')).toBeInTheDocument();
    expect(screen.queryByText('Nas crises')).toBeNull();
    expect(screen.queryByTestId('crisis-insights')).toBeNull();
  });

  it('mostra a duração média quando ela existe', async () => {
    get.mockResolvedValue({ ...base, averageDurationMinutes: 12, topHelped: [] });
    renderPanel();

    expect(await screen.findByText('Nas crises')).toBeInTheDocument();
    expect(screen.getByText('Duração média: cerca de 12 minutos.')).toBeInTheDocument();
    expect(screen.queryByText('O que mais ajudou:')).toBeNull();
  });

  it('usa o singular quando a média é de um minuto', async () => {
    get.mockResolvedValue({ ...base, averageDurationMinutes: 1, topHelped: [] });
    renderPanel();

    expect(await screen.findByText('Duração média: cerca de 1 minuto.')).toBeInTheDocument();
  });

  it('mostra o que mais ajudou, no máximo cinco itens', async () => {
    get.mockResolvedValue({
      ...base,
      averageDurationMinutes: null,
      topHelped: [
        { value: 'Luz baixa', count: 3 },
        { value: 'Colo', count: 2 },
        { value: 'Música', count: 1 },
        { value: 'Água', count: 1 },
        { value: 'Espaço livre', count: 1 },
        { value: 'Cobertor', count: 1 },
      ],
    });
    renderPanel();

    expect(await screen.findByText('O que mais ajudou:')).toBeInTheDocument();
    expect(screen.getByText('Luz baixa (3 vezes)')).toBeInTheDocument();
    expect(screen.getByText('Colo (2 vezes)')).toBeInTheDocument();
    expect(screen.getByText('Música (1 vez)')).toBeInTheDocument();
    expect(screen.getByText('Espaço livre (1 vez)')).toBeInTheDocument();
    expect(screen.queryByText('Cobertor (1 vez)')).toBeNull();
    expect(screen.queryByText('Duração média:', { exact: false })).toBeNull();
  });

  it('servidor antigo, sem os campos novos, ainda renderiza o painel sem a seção', async () => {
    get.mockResolvedValue({ ...base });
    renderPanel();

    expect(await screen.findByText('Padrões de comportamento')).toBeInTheDocument();
    expect(screen.getByText('Ocorrências no período')).toBeInTheDocument();
    expect(screen.queryByText('Nas crises')).toBeNull();
  });
});
