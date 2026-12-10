import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Box, Flex } from '@radix-ui/themes';
import { InfoCircledIcon, PlusIcon } from '@radix-ui/react-icons';
import { goalApi, goalProgressApi } from '../services/api';
import type { Goal, GoalProgressSummary, CreateGoalPayload, GoalDomain, GoalStatus } from '../types/goals';
import { GOAL_DOMAIN_LABELS, GOAL_STATUS_LABELS } from '../types/goals';
import { useDomainPage } from '../hooks/useDomainPage';
import { useDomainResource } from '../hooks/useDomainResource';
import { ChildSelector } from '../components/domain/ChildSelector';
import { FilterPill } from '../components/domain/FilterPill';
import { ErrorState } from '../components/domain/ErrorState';
import { colors, spacing } from '../theme/tokens';
import GumroadCard from '../components/design-system/GumroadCard';
import GumroadButton from '../components/design-system/GumroadButton';
import GumroadHeading, { GumroadText } from '../components/design-system/GumroadHeading';
import GoalCard from '../components/goals/GoalCard';
import GoalFormPanel from '../components/goals/GoalFormPanel';
import { GoalsListSkeleton } from '../components/skeletons/PageSkeletons';

type DomainFilter = 'all' | GoalDomain;
type StatusFilter = 'all' | GoalStatus;

export default function GoalsPage() {
  const { t } = useTranslation();
  const { children, childrenLoaded, childrenError, reloadChildren, selectedChildId, setSelectedChildId, effectiveChildId, getTokenRef } = useDomainPage();

  const [domainFilter, setDomainFilter] = useState<DomainFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [panelOpen, setPanelOpen] = useState(false);

  const { data, loading, error, reload: fetchGoals } = useDomainResource(
    async (token) => {
      const params = {
        ...(selectedChildId ? { childId: selectedChildId } : {}),
        ...(domainFilter !== 'all' ? { domain: domainFilter } : {}),
        ...(statusFilter !== 'all' ? { status: statusFilter } : {}),
      };
      const list: Goal[] = await goalApi.list(token, params);

      const summaryEntries = await Promise.all(
        list.map(async (g) => {
          try {
            const s = await goalProgressApi.summary(token, g.id);
            return [g.id, s] as const;
          } catch {
            return [g.id, undefined] as const;
          }
        }),
      );
      const summaries = Object.fromEntries(
        summaryEntries.filter(([, s]) => s !== undefined),
      ) as Record<string, GoalProgressSummary>;
      return { goals: list, summaries };
    },
    [selectedChildId, domainFilter, statusFilter],
    { errorMessage: t('p1Goals.errLoad') },
  );

  const goals = useMemo(() => data?.goals ?? [], [data]);
  const summaries = useMemo(() => data?.summaries ?? {}, [data]);

  const handleCreate = async (payload: CreateGoalPayload) => {
    const token = await getTokenRef.current();
    await goalApi.create(token, payload);
    setPanelOpen(false);
    await fetchGoals();
  };

  return (
    <Box>
      <Flex justify="between" align={{ initial: 'start', sm: 'center' }} mb="6" gap="4" direction={{ initial: 'column', sm: 'row' }}>
        <Box>
          <GumroadHeading level="display-sm" as="h1" style={{ marginBottom: spacing.xs }}>
            {t('p1Goals.title')}
          </GumroadHeading>
          <GumroadText level="body-sm" as="p" color={colors.ink} style={{ opacity: 0.7 }}>
            {t('p1Goals.subtitle')}
          </GumroadText>
        </Box>
        <GumroadButton variant="primary" size="md" onClick={() => effectiveChildId && setPanelOpen(true)} disabled={!effectiveChildId}>
          <PlusIcon aria-hidden="true" />
          {t('p1Goals.newGoal')}
        </GumroadButton>
      </Flex>

      <ChildSelector children={children} selectedChildId={selectedChildId} onChange={setSelectedChildId} loading={!childrenLoaded} />

      <Flex align="center" gap="2" mb="3" wrap="wrap">
        <GumroadText level="body-sm" as="span" style={{ opacity: 0.7, whiteSpace: 'nowrap' }}>{t('p1Goals.domain')}</GumroadText>
        {(['all', ...Object.keys(GOAL_DOMAIN_LABELS)] as DomainFilter[]).map((value) => (
          <FilterPill key={value} active={domainFilter === value} label={value === 'all' ? t('p1Goals.all') : t(`p1Common.goalDomain.${value}`)} onClick={() => setDomainFilter(value)} />
        ))}
      </Flex>

      <Flex align="center" gap="2" mb="5" wrap="wrap">
        <GumroadText level="body-sm" as="span" style={{ opacity: 0.7, whiteSpace: 'nowrap' }}>{t('p1Goals.status')}</GumroadText>
        {(['all', ...Object.keys(GOAL_STATUS_LABELS)] as StatusFilter[]).map((value) => (
          <FilterPill key={value} active={statusFilter === value} label={value === 'all' ? t('p1Goals.all') : t(`p1Common.goalStatus.${value}`)} onClick={() => setStatusFilter(value)} />
        ))}
      </Flex>

      {loading ? (
        <GoalsListSkeleton />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchGoals} retryLabel={t('p1Common.retry')} />
      ) : childrenError ? (
        <ErrorState message={childrenError} onRetry={reloadChildren} />
      ) : !childrenLoaded ? null : children.length === 0 ? (
        <GumroadCard color="cream" shadow="md" padding="xl" style={{ textAlign: 'center' }}>
          <Flex direction="column" align="center" gap="4">
            <InfoCircledIcon width={40} height={40} aria-hidden="true" />
            <Box>
              <GumroadHeading level="title-md" as="h3" style={{ marginBottom: spacing.xs }}>
                {t('p1Goals.noChildTitle')}
              </GumroadHeading>
              <GumroadText level="body-sm" as="p" style={{ opacity: 0.7 }}>
                {t('p1Goals.noChildBody')}
              </GumroadText>
            </Box>
            <GumroadButton variant="primary" size="md" asChild>
              <Link to="/children" style={{ textDecoration: 'none' }}>{t('p1Common.toChildren')}</Link>
            </GumroadButton>
          </Flex>
        </GumroadCard>
      ) : goals.length === 0 ? (
        <GumroadCard color="cream" shadow="md" padding="xl" style={{ textAlign: 'center' }}>
          <Flex direction="column" align="center" gap="4">
            <InfoCircledIcon width={40} height={40} aria-hidden="true" />
            <Box>
              <GumroadHeading level="title-md" as="h3" style={{ marginBottom: spacing.xs }}>
                {t('p1Goals.emptyTitle')}
              </GumroadHeading>
              <GumroadText level="body-sm" as="p" style={{ opacity: 0.7 }}>
                {t('p1Goals.emptyBody')}
              </GumroadText>
            </Box>
            {effectiveChildId && (
              <GumroadButton variant="primary" size="md" onClick={() => setPanelOpen(true)}>
                {t('p1Goals.createFirst')}
              </GumroadButton>
            )}
          </Flex>
        </GumroadCard>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '20px' }}>
          {goals.map((goal) => (
            <GoalCard key={goal.id} goal={goal} summary={summaries[goal.id]} />
          ))}
        </div>
      )}

      <GoalFormPanel isOpen={panelOpen} onClose={() => setPanelOpen(false)} childId={effectiveChildId} onSubmit={(p) => handleCreate(p as CreateGoalPayload)} />
    </Box>
  );
}
