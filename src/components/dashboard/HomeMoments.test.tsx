import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import HomeMoments, { handoffKey, momentOrder, pickMoment } from './HomeMoments';
import type { ChildData } from '../../services/api';

// Cada card de momento é um stub que segue o contrato (active + onAvailability).
// `availability` diz o que cada um declara; `pending` os que ainda não decidiram.
const state = vi.hoisted(() => ({ availability: {} as Record<string, boolean>, pending: new Set<string>() }));

const { stub } = vi.hoisted(() => ({
  stub: (testId: string, key: string | ((props: { child?: { id: string } }) => string)) =>
    async () => {
      const React = await import('react');
      return {
        default: function Stub(props: { active?: boolean; onAvailability?: (a: boolean) => void; child?: { id: string } }) {
          const k = typeof key === 'function' ? key(props) : key;
          React.useEffect(() => {
            if (!state.pending.has(k)) props.onAvailability?.(Boolean(state.availability[k]));
            // eslint-disable-next-line react-hooks/exhaustive-deps
          }, []);
          return props.active ? React.createElement('div', { 'data-testid': testId }) : null;
        },
      };
    },
}));

vi.mock('../carer/HardDayReminders', stub('hard-day', 'hardDay'));
vi.mock('../handoff/LastHandoffCard', stub('handoff', (p) => handoffKey(p.child?.id ?? '')));
vi.mock('../bottles/RepliesCard', stub('replies', 'replies'));
vi.mock('../bottles/AshoreCard', stub('bottle', 'bottle'));
vi.mock('./SmallMoments', stub('moments', 'moments'));
vi.mock('./NoticedCard', stub('noticed', 'noticed'));
vi.mock('../carer/CarerCheckIn', stub('carer', 'carer'));
vi.mock('../carer/CarerHeavyCard', stub('heavy', 'heavy'));
vi.mock('../closeday/CloseDayCard', stub('close-day', 'closeDay'));
vi.mock('../appointment-prep/UpcomingConsultPrompt', stub('consult', 'consult'));
vi.mock('../reminders/AssignedToMeCard', stub('assigned', 'assigned'));
vi.mock('../reminders/TodayRemindersCard', stub('today', 'today'));

const kids: ChildData[] = [
  { id: 'c1', userId: 'u', name: 'Lia', birthDate: '2020-01-01', createdAt: '', updatedAt: '' },
  { id: 'c2', userId: 'u', name: 'Theo', birthDate: '2019-01-01', createdAt: '', updatedAt: '' },
];

beforeEach(() => {
  state.availability = {};
  state.pending = new Set();
});

describe('pickMoment (prioridade do Home)', () => {
  const order = ['hardDay', 'handoff:c1', 'moments', 'noticed', 'carer'];

  it('escolhe a primeira disponível na ordem', () => {
    expect(pickMoment(order, { hardDay: false, 'handoff:c1': true, moments: true, noticed: true, carer: true })).toBe('handoff:c1');
    expect(pickMoment(order, { hardDay: true, 'handoff:c1': true })).toBe('hardDay');
    expect(pickMoment(order, { hardDay: false, 'handoff:c1': false, moments: false, noticed: true, carer: true })).toBe('noticed');
    expect(pickMoment(order, { carer: true })).toBe(undefined);
  });

  it('espera enquanto uma card mais alta ainda carrega, mesmo que as de baixo já tenham algo', () => {
    expect(pickMoment(order, { moments: true, carer: true })).toBeUndefined();
    expect(pickMoment(order, { hardDay: false, 'handoff:c1': false, moments: undefined, carer: true })).toBeUndefined();
  });

  it('é null quando todas decidiram e nenhuma tem nada', () => {
    expect(pickMoment(order, { hardDay: false, 'handoff:c1': false, moments: false, noticed: false, carer: false })).toBeNull();
  });

  it('a ordem põe o lembrete de dia difícil à frente e as crianças (até três) antes dos momentos', () => {
    expect(momentOrder(['c1', 'c2', 'c3', 'c4'])).toEqual([
      'hardDay', 'heavy', 'today', 'assigned', 'closeDay', 'consult', 'replies',
      'handoff:c1', 'handoff:c2', 'handoff:c3', 'bottle', 'draft', 'moments', 'noticed', 'carer',
    ]);
  });
});

describe('HomeMoments', () => {
  it('mostra só a card de maior prioridade disponível', async () => {
    state.availability = { hardDay: false, 'handoff:c1': false, 'handoff:c2': true, moments: true, noticed: true, carer: true };
    render(<MemoryRouter><HomeMoments childrenList={kids} /></MemoryRouter>);
    expect(await screen.findByTestId('handoff')).toBeInTheDocument();
    expect(screen.getAllByTestId('handoff')).toHaveLength(1);
    expect(screen.queryByTestId('moments')).toBeNull();
    expect(screen.queryByTestId('noticed')).toBeNull();
    expect(screen.queryByTestId('carer')).toBeNull();
  });

  it('um lembrete de hoje vem antes de um recado, e o rascunho espera a vez', async () => {
    const draft = <p>rascunho</p>;
    state.availability = { today: true, 'handoff:c1': true };
    const { unmount } = render(<MemoryRouter><HomeMoments childrenList={kids} draft={draft} /></MemoryRouter>);
    expect(await screen.findByTestId('today')).toBeInTheDocument();
    expect(screen.queryByText('rascunho')).toBeNull();
    unmount();
    state.availability = { moments: true };
    render(<MemoryRouter><HomeMoments childrenList={kids} draft={draft} /></MemoryRouter>);
    expect(await screen.findByText('rascunho')).toBeInTheDocument();
    expect(screen.queryByTestId('moments')).toBeNull();
  });

  it('não mostra nada quando nenhuma card tem conteúdo', async () => {
    state.availability = {};
    const { container } = render(<MemoryRouter><HomeMoments childrenList={kids} /></MemoryRouter>);
    await new Promise((r) => setTimeout(r, 0));
    expect(container.querySelector('[data-testid]')).toBeNull();
  });

  it('uma card de baixa prioridade não aparece enquanto a de cima ainda carrega', async () => {
    state.availability = { moments: true, carer: true };
    state.pending = new Set(['hardDay']);
    const { container } = render(<MemoryRouter><HomeMoments childrenList={kids} /></MemoryRouter>);
    await new Promise((r) => setTimeout(r, 0));
    expect(container.querySelector('[data-testid]')).toBeNull();
  });
});
