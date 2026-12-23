import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { ChildData } from '../../services/api';
import HardDayReminders from '../carer/HardDayReminders';
import CarerCheckIn from '../carer/CarerCheckIn';
import LastHandoffCard from '../handoff/LastHandoffCard';
import AshoreCard from '../bottles/AshoreCard';
import RepliesCard from '../bottles/RepliesCard';
import CarerHeavyCard from '../carer/CarerHeavyCard';
import CloseDayCard from '../closeday/CloseDayCard';
import UpcomingConsultPrompt from '../appointment-prep/UpcomingConsultPrompt';
import AssignedToMeCard from '../reminders/AssignedToMeCard';
import TodayRemindersCard from '../reminders/TodayRemindersCard';
import SmallMoments from './SmallMoments';
import NoticedCard from './NoticedCard';

/** Quantas crianças entram na conta do turno (o mesmo limite de sempre). */
const HANDOFF_CHILDREN = 3;

export const HARD_DAY_KEY = 'hardDay';
export const HEAVY_KEY = 'heavy';
export const CLOSE_DAY_KEY = 'closeDay';
export const TODAY_KEY = 'today';
export const ASSIGNED_KEY = 'assigned';
export const CONSULT_KEY = 'consult';
export const DRAFT_KEY = 'draft';
export const REPLIES_KEY = 'replies';
export const BOTTLE_KEY = 'bottle';
export const MOMENTS_KEY = 'moments';
export const NOTICED_KEY = 'noticed';
export const CARER_KEY = 'carer';
export const handoffKey = (childId: string) => `handoff:${childId}`;

/** Ordem de prioridade do Home: de cima para baixo, só uma card aparece. */
export function momentOrder(childIds: string[]): string[] {
  return [
    HARD_DAY_KEY,
    HEAVY_KEY,
    TODAY_KEY,
    ASSIGNED_KEY,
    CLOSE_DAY_KEY,
    CONSULT_KEY,
    REPLIES_KEY,
    ...childIds.slice(0, HANDOFF_CHILDREN).map(handoffKey),
    BOTTLE_KEY,
    DRAFT_KEY,
    MOMENTS_KEY,
    NOTICED_KEY,
    CARER_KEY,
  ];
}

/**
 * Qual card mostrar. `reports[key]`: true/false quando a card já se decidiu,
 * undefined enquanto carrega. Devolve a primeira disponível na ordem; se uma
 * card mais alta ainda carrega, espera (uma de baixo não pisca antes dela).
 * Devolve `undefined` enquanto espera, `null` se nenhuma tem nada.
 */
export function pickMoment(
  order: readonly string[],
  reports: Readonly<Record<string, boolean | undefined>>,
): string | null | undefined {
  for (const key of order) {
    const available = reports[key];
    if (available === undefined) return undefined;
    if (available) return key;
  }
  return null;
}

/**
 * Home: no máximo UM cartão de momento por visita, pela ordem de `momentOrder`.
 * Cada card busca os próprios dados e avisa se tem algo. A escolha é travada
 * assim que todas decidiram: dispensar a escolhida não faz outra aparecer
 * nesta visita; as outras esperam a próxima.
 */
export default function HomeMoments({ childrenList, draft = null }: { childrenList: ChildData[]; draft?: ReactNode }) {
  const childIds = useMemo(() => childrenList.map((c) => c.id), [childrenList]);
  const order = useMemo(() => momentOrder(childIds), [childIds]);
  const [reports, setReports] = useState<Record<string, boolean | undefined>>({});
  const [locked, setLocked] = useState<string | null | undefined>(undefined);
  const names = useMemo(() => Object.fromEntries(childrenList.map((c) => [c.id, c.name])), [childrenList]);
  const hasDraft = Boolean(draft);

  const report = useCallback((key: string, available: boolean) => {
    setReports((prev) => (prev[key] === available ? prev : { ...prev, [key]: available }));
  }, []);

  const winner = locked !== undefined ? locked : pickMoment(order, { ...reports, [DRAFT_KEY]: hasDraft });

  useEffect(() => {
    if (locked === undefined && winner !== undefined) setLocked(winner);
  }, [locked, winner]);

  const slot = (key: string) => ({
    active: winner === key,
    onAvailability: (available: boolean) => report(key, available),
  });

  return (
    <>
      <HardDayReminders {...slot(HARD_DAY_KEY)} />
      <CarerHeavyCard childId={childIds[0]} {...slot(HEAVY_KEY)} />
      <TodayRemindersCard childrenList={childrenList} {...slot(TODAY_KEY)} />
      <AssignedToMeCard quiet {...slot(ASSIGNED_KEY)} />
      <CloseDayCard childrenList={childrenList} {...slot(CLOSE_DAY_KEY)} />
      <UpcomingConsultPrompt childNames={names} {...slot(CONSULT_KEY)} />
      <RepliesCard {...slot(REPLIES_KEY)} />
      {childrenList.slice(0, HANDOFF_CHILDREN).map((c) => (
        <LastHandoffCard key={c.id} child={c} {...slot(handoffKey(c.id))} />
      ))}
      <AshoreCard {...slot(BOTTLE_KEY)} />
      {winner === DRAFT_KEY && draft}
      <SmallMoments childrenList={childrenList} {...slot(MOMENTS_KEY)} />
      <NoticedCard childrenList={childrenList} {...slot(NOTICED_KEY)} />
      <CarerCheckIn {...slot(CARER_KEY)} />
    </>
  );
}
