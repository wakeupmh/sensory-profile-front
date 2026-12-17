import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n, { loadAppStrings } from '../../i18n';
import PatternsCard from './PatternsCard';
import type { ChildPatterns } from '../../types/patterns';

const get = vi.fn();
const createLearning = vi.fn();
const auth = { getToken: async () => 'tok' };
vi.mock('../../context/AuthContext', () => ({ useAuthContext: () => auth }));
vi.mock('../../services/api', () => ({
  patternsApi: { get: (...a: unknown[]) => get(...a) },
  learningApi: { create: (...a: unknown[]) => createLearning(...a) },
}));

const base: ChildPatterns = {
  childId: 'c1',
  status: 'insufficient_data',
  periodDays: 60,
  loggedDays: 3,
  totalEvents: 1,
  findings: [],
  insufficient: [],
  noAssociation: [],
};

const renderCard = () =>
  render(
    <MemoryRouter>
      <PatternsCard childId="c1" />
    </MemoryRouter>,
  );

beforeAll(async () => {
  await loadAppStrings(['pt-BR', 'en-US']);
  await i18n.changeLanguage('pt-BR');
});
beforeEach(() => {
  get.mockReset();
  createLearning.mockReset().mockResolvedValue({ id: 'l1' });
});

describe('PatternsCard', () => {
  it('mostra achados em linguagem cautelosa, com amostras e confiança', async () => {
    get.mockResolvedValue({
      ...base,
      status: 'ok',
      totalEvents: 25,
      findings: [
        {
          kind: 'sleep_short',
          key: 'patterns.finding.sleepShort',
          params: { thresholdHours: 8 },
          direction: 'more',
          unit: 'days',
          exposed: { rate: 2, sample: 10, events: 20 },
          comparison: { rate: 0.5, sample: 10, events: 5 },
          ratio: 4,
          confidence: 'medium',
        },
        {
          kind: 'time_of_day',
          key: 'patterns.finding.timeOfDay',
          params: { period: 'evening' },
          direction: 'more',
          unit: 'events',
          exposed: { rate: 15, sample: 25, events: 15 },
          comparison: { rate: 3.33, sample: 25, events: 10 },
          ratio: 4.5,
          confidence: 'medium',
        },
      ],
    });
    renderCard();
    expect(await screen.findByText(/costumam acontecer mais nos dias depois de uma noite curta/)).toBeInTheDocument();
    expect(screen.getByText(/2 episódio\(s\) por dia em 10 dias depois de noite curta · 0,5 por dia em 10 outros dias/)).toBeInTheDocument();
    expect(screen.getByText(/costumam se concentrar à noite \(18–24h\)/)).toBeInTheDocument();
    expect(screen.getByText(/15 de 25 episódios/)).toBeInTheDocument();
    expect(screen.getAllByText('Confiança média')).toHaveLength(2);
    expect(screen.getByText(/associação, não uma causa/)).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('tok', 'c1', 60, expect.anything());
  });

  it('sem dados suficientes: diz o que registrar para destravar', async () => {
    get.mockResolvedValue({
      ...base,
      insufficient: [
        { kind: 'behavior', need: 'behavior', have: 1, required: 3 },
        { kind: 'sleep_short', need: 'sleep', have: 2, required: 5 },
        { kind: 'mood_low', need: 'mood', have: 0, required: 5 },
      ],
    });
    renderCard();
    expect(await screen.findByText('Ainda não dá para ver padrões')).toBeInTheDocument();
    expect(screen.getByText(/episódios de comportamento \(ABC\): 1 de pelo menos 3/)).toBeInTheDocument();
    expect(screen.getByText(/o sono de cada noite/)).toBeInTheDocument();
    expect(screen.getByText(/o humor de cada dia/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Registrar agora' })).toHaveAttribute('href', '/logs?childId=c1');
  });

  it('sem diferença clara: diz isso com calma e usa singular para 1 dia', async () => {
    get.mockResolvedValue({ ...base, loggedDays: 1, status: 'no_patterns', noAssociation: ['weekend'] });
    renderCard();
    expect(await screen.findByText(/Nenhuma diferença clara apareceu nos últimos 60 dias/)).toBeInTheDocument();
    expect(screen.getByText('Nos últimos 60 dias, a partir do que vocês registraram em 1 dia.')).toBeInTheDocument();
  });

  it('erro: estado de erro com nova tentativa', async () => {
    get.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ ...base, status: 'no_patterns' });
    renderCard();
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar os padrões.');
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(await screen.findByText(/Nenhuma diferença clara/)).toBeInTheDocument();
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('permite copiar resumo para a equipe, guardar achado como aprendizado e abrir preparo da consulta', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    get.mockResolvedValue({
      ...base,
      status: 'ok',
      totalEvents: 25,
      findings: [
        {
          kind: 'sleep_short',
          key: 'patterns.finding.sleepShort',
          params: { thresholdHours: 8 },
          direction: 'more',
          unit: 'days',
          exposed: { rate: 2, sample: 10, events: 20 },
          comparison: { rate: 0.5, sample: 10, events: 5 },
          ratio: 4,
          confidence: 'high',
        },
      ],
    });
    renderCard();
    expect(await screen.findByText('O que mais chama atenção')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Levar para a consulta' })).toHaveAttribute('href', '/consolidated/c1');

    fireEvent.click(screen.getByRole('button', { name: 'Copiar resumo para a equipe' }));
    expect(await screen.findByText(/Resumo copiado/)).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('Gatilhos e padrões'));

    fireEvent.click(screen.getByRole('button', { name: 'Guardar como aprendizado' }));
    expect(await screen.findByText(/Guardado nos aprendizados/)).toBeInTheDocument();
    expect(createLearning).toHaveBeenCalledWith('tok', expect.objectContaining({
      childId: 'c1',
      category: 'routine',
      outcome: 'hypothesis',
      sourceType: 'system',
    }));
  });
});
