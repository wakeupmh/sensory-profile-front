import { useState, useMemo } from 'react';
import { Box, Flex } from '@radix-ui/themes';
import { useTranslation } from 'react-i18next';
import { ChevronLeftIcon, ChevronRightIcon } from '@radix-ui/react-icons';
import { logApi, milestoneApi, goalApi, goalProgressApi } from '../services/api';
import type { DailyLog, LogType } from '../types/logs';
import { useDomainPage } from '../hooks/useDomainPage';
import { useDomainResource } from '../hooks/useDomainResource';
import { ChildSelector } from '../components/domain/ChildSelector';
import { NoChildrenPage } from '../components/domain/NoChildrenPrompt';
import { ErrorState } from '../components/domain/ErrorState';
import LoadingSpinner from '../components/LoadingSpinner';
import MoodTide from '../components/recap/MoodTide';
import { SKIES, waveSvg } from '../components/smart-forms/conversation/SkyVoyage';
import { dayPart } from '../components/smart-forms/conversation/companion';
import type { Goal } from '../types/goals';
import { getMonthRange, isDateStringInMonth, aggregateLogs, capitalize } from '../utils/monthlyRecap';
import HorizonGlyph from '../components/domain/HorizonGlyph';

interface GoalWithMonthProgress {
  goal: Goal;
  entriesInMonth: number;
}

// Identidade estável: `aggregateLogs` é memoizado sobre `logs`.
const NO_LOGS: DailyLog[] = [];

export default function MonthlyRecapPage() {
  const { t, i18n } = useTranslation();
  const { children, childrenLoaded, childrenError, selectedChildId, setSelectedChildId, effectiveChildId } = useDomainPage();

  const [monthOffset, setMonthOffset] = useState(0);

  const { monthStart, monthEnd, year, month, daysInMonth } = useMemo(
    () => getMonthRange(monthOffset),
    [monthOffset],
  );
  // O rótulo segue o idioma ativo (getMonthRange fixa pt-BR)
  const monthLabel = capitalize(
    new Date(year, month, 1).toLocaleDateString(i18n.language, { month: 'long', year: 'numeric' }),
  );

  // Guarda contra resposta fora de ordem: trocar de criança ou de mês rápido
  // não deixa a busca anterior, que chega depois, ocupar a tela.
  const { data, loading, error, reload: fetchRecap } = useDomainResource(
    async (token) => {
      const childId = effectiveChildId!;
      const [logsResult, allMilestones, activeGoals] = await Promise.all([
        logApi.getLogs(token, {
          childId,
          from: monthStart.toISOString(),
          to: monthEnd.toISOString(),
          limit: 1000,
        }),
        milestoneApi.list(token, { childId }),
        goalApi.list(token, { childId, status: 'active' }),
      ]);

      const goalsProgress: GoalWithMonthProgress[] = await Promise.all(
        activeGoals.map(async (goal) => {
          const entries = await goalProgressApi.list(token, goal.id);
          const entriesInMonth = entries.filter((e) => {
            const ts = new Date(e.recordedAt).getTime();
            return ts >= monthStart.getTime() && ts <= monthEnd.getTime();
          }).length;
          return { goal, entriesInMonth };
        }),
      );

      return {
        logs: logsResult.data,
        milestonesAchieved: allMilestones.filter(
          (m) => m.achievedDate && isDateStringInMonth(m.achievedDate, year, month),
        ),
        goalsProgress,
      };
    },
    [effectiveChildId, monthOffset],
    { errorMessage: t('p2Recap.loadError'), enabled: !!effectiveChildId },
  );
  const logs = data?.logs ?? NO_LOGS;
  const milestonesAchieved = data?.milestonesAchieved ?? [];
  const goalsProgress = data?.goalsProgress ?? [];

  const { countsByType, moodByDay, moodAverage } = useMemo(() => aggregateLogs(logs), [logs]);

  const totalLogs = logs.length;
  const goalsWithProgress = goalsProgress.filter((g) => g.entriesInMonth > 0);
  const hasAnyActivity = totalLogs > 0 || milestonesAchieved.length > 0 || goalsProgress.length > 0;


  if (childrenLoaded && !childrenError && children.length === 0) {
    return <NoChildrenPage title={t('p2Recap.title')} subtitle={t('p2Recap.subtitle')} />;
  }
  const childName = children.find((c) => c.id === effectiveChildId)?.name?.trim().split(/\s+/)[0];
  const part = dayPart(new Date());
  const sky = SKIES[part];
  const dark = part === 'dusk' || part === 'night';

  return (
    <Box className="vela-log" style={{ maxWidth: '720px', margin: '0 auto' }}>
      <header
        className={`vela-log__sky${dark ? ' vela-log__sky--dark' : ''}`}
        style={{ background: sky.sky, ['--vela-wave' as string]: waveSvg(sky.wave) }}
      >
        <p className="vela-log__eyebrow">{childName ? t('velaRecap.logOf', { name: childName }) : t('velaRecap.logTitle')}</p>
        <h1 className="vela-log__title">{t('p2Recap.title')}</h1>
        <p className="vela-log__sub">{t('p2Recap.subtitle')}</p>
        <Flex align="center" justify="center" gap="3" mt="3" className="vela-log__nav">
          <button
            type="button"
            className="vela-log__navbtn"
            onClick={() => setMonthOffset((o) => o - 1)}
            aria-label={t('p2Recap.prevMonth')}
          >
            <ChevronLeftIcon aria-hidden="true" />
          </button>
          <span className="vela-log__month" aria-live="polite">{monthLabel}</span>
          <button
            type="button"
            className="vela-log__navbtn"
            onClick={() => setMonthOffset((o) => Math.min(o + 1, 0))}
            disabled={monthOffset >= 0}
            aria-label={t('p2Recap.nextMonth')}
          >
            <ChevronRightIcon aria-hidden="true" />
          </button>
        </Flex>
        <span className="vela-log__sea" aria-hidden="true" style={{ backgroundColor: sky.sea }} />
      </header>

      <ChildSelector children={children} selectedChildId={selectedChildId} onChange={setSelectedChildId} emptyLabel={t('p2Common.allChildren')} loading={!childrenLoaded} />

      {children.length === 0 ? null : !effectiveChildId ? (
        <section className="vela-paper vela-paper--center">
          <p className="vela-muted">{t('p2Recap.selectChild')}</p>
        </section>
      ) : loading ? (
        <Flex justify="center" py="6"><LoadingSpinner size="medium" text={t('p2Recap.loading')} /></Flex>
      ) : error ? (
        <ErrorState message={error} onRetry={fetchRecap} />
      ) : !hasAnyActivity ? (
        <section className="vela-paper vela-paper--center">
          <Flex direction="column" align="center" gap="3">
            <HorizonGlyph size={52} />
            <p className="vela-muted">{t('p2Recap.noActivity', { month: monthLabel.toLowerCase() })}</p>
          </Flex>
        </section>
      ) : (
        <div className="vela-paper">
          {moodByDay.length > 0 && (
            <section className="vela-log__section">
              <Flex align="baseline" justify="between" gap="2">
                <h2 className="vela-log__h2">{t('velaRecap.tide')}</h2>
                {moodAverage !== null && (
                  <span className="vela-muted">{t('p2Recap.average', { value: moodAverage.toFixed(1) })}</span>
                )}
              </Flex>
              <MoodTide data={moodByDay} daysInMonth={daysInMonth} average={moodAverage} />
            </section>
          )}

          <section className="vela-log__section">
            <h2 className="vela-log__h2">{t('velaRecap.goalsForward')}</h2>
            {goalsProgress.length === 0 ? (
              <p className="vela-muted">{t('p2Recap.noGoals')}</p>
            ) : (
              <>
                <p className="vela-muted">
                  {t('p2Recap.goalsSummary', { done: goalsWithProgress.length, count: goalsProgress.length })}
                </p>
                <ul className="vela-log__list">
                  {goalsWithProgress.map(({ goal, entriesInMonth }) => (
                    <li key={goal.id}>
                      <span>{goal.title}</span>
                      <span className="vela-muted">{t('p2Recap.entries', { count: entriesInMonth })}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          <section className="vela-log__section">
            <h2 className="vela-log__h2">{t('velaRecap.moments')}</h2>
            {milestonesAchieved.length === 0 ? (
              <p className="vela-muted">{t('p2Recap.noMilestones')}</p>
            ) : (
              <ul className="vela-log__list">
                {milestonesAchieved.map((m) => (
                  <li key={m.id}>
                    <span>{m.title}</span>
                    <span className="vela-muted">{t(`p2Recap.cat.${m.category}`)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="vela-log__section">
            <h2 className="vela-log__h2">{t('velaRecap.logbook')}</h2>
            <p>{t('p2Recap.logCount', { count: totalLogs })}</p>
            {totalLogs > 0 && (
              <p className="vela-muted">
                {(Object.entries(countsByType) as [LogType, number][])
                  .map(([type, count]) => `${t(`p2Logs.types.${type}`)}: ${count}`)
                  .join(' · ')}
              </p>
            )}
          </section>
        </div>
      )}
    </Box>
  );
}
