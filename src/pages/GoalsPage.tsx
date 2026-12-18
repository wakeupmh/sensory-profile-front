import { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Box, Flex } from '@radix-ui/themes';
import { PlusIcon } from '@radix-ui/react-icons';
import { goalApi, goalProgressApi } from '../services/api';
import type { Goal, GoalProgressSummary, CreateGoalPayload, CreateGoalProgressPayload, GoalDomain } from '../types/goals';
import { useDomainPage } from '../hooks/useDomainPage';
import { useDomainResource } from '../hooks/useDomainResource';
import { useToast } from '../context/ToastContext';
import { ChildSelector } from '../components/domain/ChildSelector';
import { NoChildrenPage } from '../components/domain/NoChildrenPrompt';
import { FilterPill } from '../components/domain/FilterPill';
import { ErrorState } from '../components/domain/ErrorState';
import { borders, colors, fonts, radii, spacing } from '../theme/tokens';
import GumroadCard from '../components/design-system/GumroadCard';
import GumroadButton from '../components/design-system/GumroadButton';
import GumroadHeading, { GumroadText } from '../components/design-system/GumroadHeading';
import GoalCard from '../components/goals/GoalCard';
import GoalFormPanel from '../components/goals/GoalFormPanel';
import GoalProgressForm from '../components/goals/GoalProgressForm';
import { measureOf } from '../components/goals/goalProgress';
import { GoalsListSkeleton } from '../components/skeletons/PageSkeletons';
import HorizonGlyph from '../components/domain/HorizonGlyph';
import SectionHint from '../components/hints/SectionHint';

type Tab = 'active' | 'achieved' | 'all';
type Starter = { title: string; domain: GoalDomain };

const inTab = (goal: Goal, tab: Tab) =>
  tab === 'all' ? true : tab === 'achieved' ? goal.status === 'achieved' : goal.status === 'active' || goal.status === 'paused';

export default function GoalsPage({ embedded = false }: { embedded?: boolean } = {}) {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const { children, childrenLoaded, childrenError, reloadChildren, selectedChildId, setSelectedChildId, effectiveChildId, getTokenRef } = useDomainPage();

  const [tab, setTab] = useState<Tab>('active');
  const [area, setArea] = useState<'all' | GoalDomain>('all');
  const [draft, setDraft] = useState<Partial<Goal> | null>(null);
  const [checkIn, setCheckIn] = useState<Goal | null>(null);

  // Everything for the child at once; tabs and areas filter on the device, instantly.
  const { data, loading, error, reload: fetchGoals } = useDomainResource(
    async (token) => {
      const list: Goal[] = await goalApi.list(token, selectedChildId ? { childId: selectedChildId } : {});
      const summaryEntries = await Promise.all(
        list.map(async (g) => {
          try {
            return [g.id, await goalProgressApi.summary(token, g.id)] as const;
          } catch {
            return [g.id, undefined] as const;
          }
        }),
      );
      const summaries = Object.fromEntries(summaryEntries.filter(([, s]) => s !== undefined)) as Record<string, GoalProgressSummary>;
      return { goals: list, summaries };
    },
    [selectedChildId],
    { errorMessage: t('p1Goals.errLoad') },
  );

  const goals = useMemo(() => data?.goals ?? [], [data]);
  const summaries = useMemo(() => data?.summaries ?? {}, [data]);
  const counts = useMemo(
    () => ({ active: goals.filter((g) => inTab(g, 'active')).length, achieved: goals.filter((g) => inTab(g, 'achieved')).length, all: goals.length }),
    [goals],
  );
  const areas = useMemo(() => [...new Set(goals.filter((g) => inTab(g, tab)).map((g) => g.domain))], [goals, tab]);
  const visible = goals.filter((g) => inTab(g, tab) && (area === 'all' || g.domain === area));
  const starters = t('goalVoyage.starters', { returnObjects: true }) as Starter[];
  const onlyChild = children.length === 1 ? children[0].name.trim().split(/\s+/)[0] : null;

  const handleCreate = async (payload: CreateGoalPayload) => {
    const token = await getTokenRef.current();
    await goalApi.create(token, payload);
    setDraft(null);
    setTab('active');
    await fetchGoals();
  };

  const handleCheckIn = async (payload: CreateGoalProgressPayload) => {
    if (!checkIn) return;
    const token = await getTokenRef.current();
    await goalProgressApi.create(token, checkIn.id, payload);
    toast.success(t('sky.saved', { time: new Date().toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit' }) }));
    await fetchGoals();
  };

  if (childrenLoaded && !childrenError && children.length === 0) {
    return <NoChildrenPage title={t('goalVoyage.title')} subtitle={t('goalVoyage.subtitleMany')} />;
  }

  const tabButton = (value: Tab) => {
    const on = tab === value;
    return (
      <button
        key={value}
        type="button"
        role="tab"
        aria-selected={on}
        onClick={() => {
          setTab(value);
          setArea('all');
        }}
        style={{
          flex: 1,
          minHeight: '44px',
          border: 'none',
          borderRadius: radii.pill,
          background: on ? colors.surface : 'transparent',
          boxShadow: on ? '0 0 0 var(--border-width, 2px) var(--color-border)' : 'none',
          color: on ? colors.ink : colors['accent-soft-ink'],
          fontFamily: fonts.display,
          fontWeight: on ? 700 : 500,
          fontSize: '14px',
          whiteSpace: 'nowrap',
          padding: '0 8px',
          cursor: 'pointer',
          transition: 'background-color 0.2s ease',
        }}
      >
        {t(`goalVoyage.tabs.${value}`)} <span style={{ color: colors['ink-muted'], fontSize: '12px' }}>{counts[value]}</span>
      </button>
    );
  };

  return (
    <Box>
      <Flex justify="between" align={{ initial: 'start', sm: 'center' }} mb="5" gap="4" direction={{ initial: 'column', sm: 'row' }}>
        {!embedded && (
          <Box>
            <GumroadHeading level="display-sm" as="h1" style={{ marginBottom: spacing.xs }}>
              {t('goalVoyage.title')}
            </GumroadHeading>
            <GumroadText level="body-sm" as="p" color={colors['ink-muted']}>
              {onlyChild ? t('goalVoyage.subtitleOne', { name: onlyChild }) : t('goalVoyage.subtitleMany')}
            </GumroadText>
          </Box>
        )}
        {goals.length > 0 && (
          <GumroadButton variant="primary" size="md" onClick={() => effectiveChildId && setDraft({})} disabled={!effectiveChildId}>
            <PlusIcon aria-hidden="true" />
            {t('goalVoyage.newGoal')}
          </GumroadButton>
        )}
      </Flex>

      <SectionHint id="goals">{t('hints.goals')}</SectionHint>
      <ChildSelector children={children} selectedChildId={selectedChildId} onChange={setSelectedChildId} loading={!childrenLoaded} />

      {loading ? (
        <GoalsListSkeleton />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchGoals} retryLabel={t('p1Common.retry')} />
      ) : childrenError ? (
        <ErrorState message={childrenError} onRetry={reloadChildren} />
      ) : !childrenLoaded ? null : goals.length === 0 ? (
        /* No goals yet: ideas to start from, one tap each. */
        <GumroadCard color="cream" shadow="md" padding="lg">
          <Flex direction="column" gap="4">
            <Flex align="center" gap="3">
              <span style={{ flexShrink: 0 }}><HorizonGlyph size={52} /></span>
              <Box>
                <GumroadHeading level="title-md" as="h2">{t('goalVoyage.empty.title')}</GumroadHeading>
                <GumroadText level="body-sm" as="p" color={colors['ink-muted']} style={{ marginTop: '4px' }}>
                  {t('goalVoyage.empty.body')}
                </GumroadText>
              </Box>
            </Flex>
            {effectiveChildId && (
              <Flex direction="column" gap="2">
                {starters.map((s) => (
                  <button
                    key={s.title}
                    type="button"
                    className="press-in"
                    onClick={() => setDraft({ title: s.title, domain: s.domain })}
                    style={{
                      textAlign: 'left',
                      minHeight: '52px',
                      padding: '12px 16px',
                      borderRadius: radii.md,
                      border: borders.default,
                      background: colors.surface,
                      fontFamily: fonts.display,
                      fontSize: '16px',
                      fontWeight: 600,
                      color: colors.ink,
                      cursor: 'pointer',
                    }}
                  >
                    {s.title}
                    <span style={{ display: 'block', fontSize: '12px', fontWeight: 500, color: colors['ink-muted'], marginTop: '2px' }}>
                      {t(`cGoals.domain.${s.domain}`)}
                    </span>
                  </button>
                ))}
                <GumroadButton variant="primary" size="md" onClick={() => setDraft({})} style={{ marginTop: spacing.xs }}>
                  <PlusIcon aria-hidden="true" />
                  {t('goalVoyage.empty.write')}
                </GumroadButton>
              </Flex>
            )}
          </Flex>
        </GumroadCard>
      ) : (
        <>
          <div role="tablist" aria-label={t('goalVoyage.title')} style={{ display: 'flex', gap: '4px', padding: '4px', borderRadius: radii.pill, background: colors['accent-soft'], marginBottom: spacing.md }}>
            {(['active', 'achieved', 'all'] as Tab[]).map(tabButton)}
          </div>

          {areas.length > 1 && (
            <div role="group" aria-label={t('goalVoyage.areas')} style={{ display: 'flex', gap: '6px', overflowX: 'auto', paddingBottom: '4px', marginBottom: spacing.md }}>
              <FilterPill active={area === 'all'} label={t('goalVoyage.allAreas')} onClick={() => setArea('all')} />
              {areas.map((d) => (
                <FilterPill key={d} active={area === d} label={t(`cGoals.domain.${d}`)} onClick={() => setArea(d)} />
              ))}
            </div>
          )}

          {visible.length === 0 ? (
            <GumroadText level="body-md" as="p" color={colors['ink-muted']} style={{ textAlign: 'center', padding: spacing.xl }}>
              {t('goalVoyage.emptyTab')}
            </GumroadText>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '16px' }}>
              {visible.map((goal) => (
                <GoalCard key={goal.id} goal={goal} summary={summaries[goal.id]} onCheckIn={setCheckIn} />
              ))}
            </div>
          )}
        </>
      )}

      <GoalFormPanel
        key={draft ? `${draft.title ?? ''}-${draft.domain ?? ''}` : 'closed'}
        isOpen={draft !== null}
        onClose={() => setDraft(null)}
        childId={effectiveChildId}
        goal={draft as Goal | null}
        onSubmit={(p) => handleCreate(p as CreateGoalPayload)}
      />

      {checkIn && (
        <GoalProgressForm
          isOpen
          onClose={() => setCheckIn(null)}
          childId={checkIn.childId}
          unit={checkIn.unit}
          measure={measureOf(checkIn)}
          goalTitle={checkIn.title}
          onSubmit={handleCheckIn}
        />
      )}
    </Box>
  );
}
