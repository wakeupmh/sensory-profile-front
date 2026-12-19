import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Box, Flex } from '@radix-ui/themes';
import { milestoneApi, communicationLogApi } from '../services/api';
import { useDomainPage } from '../hooks/useDomainPage';
import { useDomainResource } from '../hooks/useDomainResource';
import { ChildSelector } from '../components/domain/ChildSelector';
import { NoChildrenPage } from '../components/domain/NoChildrenPrompt';
import { ErrorState } from '../components/domain/ErrorState';
import { previewItemStyle, emptyStyle } from '../components/domain/previewStyles';
import { borders, colors, spacing } from '../theme/tokens';
import HubSection from '../components/domain/HubSection';
import GumroadHeading, { GumroadText } from '../components/design-system/GumroadHeading';
import MilestonesPanel from '../components/development/MilestonesPanel';
import CommunicationLogsPanel from '../components/development/CommunicationLogsPanel';
import { formatDateTime } from '../utils/date';
import { DomainListSkeleton } from '../components/skeletons/PageSkeletons';

export default function DevelopmentPage({ embedded = false }: { embedded?: boolean } = {}) {
  const { t, i18n } = useTranslation();
  const { children, childrenLoaded, childrenError, reloadChildren, selectedChildId, setSelectedChildId, effectiveChildId, getTokenRef } = useDomainPage();

  const [milestonesPanelOpen, setMilestonesPanelOpen] = useState(false);
  const [commLogsPanelOpen, setCommLogsPanelOpen] = useState(false);

  const { data, loading, error, reload: fetchAll } = useDomainResource(
    async (token) => {
      const childIdParam = selectedChildId || undefined;
      const [milestonesData, logsData] = await Promise.all([
        milestoneApi.list(token, { childId: childIdParam }),
        communicationLogApi.list(token, { childId: childIdParam, limit: 20, page: 1 }),
      ]);
      return { milestones: milestonesData, commLogs: logsData.data ?? logsData };
    },
    [selectedChildId],
  );

  const milestones = data?.milestones ?? [];
  const commLogs = data?.commLogs ?? [];


  if (childrenLoaded && !childrenError && children.length === 0) {
    return <NoChildrenPage title={t('p1Development.title')} subtitle={t('p1Development.subtitle')} />;
  }
  return (
    <Box>
      {/* Header */}
      <Flex
        justify="between"
        align={{ initial: 'start', sm: 'center' }}
        mb="6"
        gap="4"
        direction={{ initial: 'column', sm: 'row' }}
      >
        {!embedded && (
          <Box>
            <GumroadHeading level="display-sm" as="h1" style={{ marginBottom: spacing.xs }}>
              {t('p1Development.title')}
            </GumroadHeading>
            <GumroadText level="body-sm" as="p" color={colors.ink} style={{ opacity: 0.7 }}>
              {t('p1Development.subtitle')}
            </GumroadText>
          </Box>
        )}
      </Flex>

      {/* Child filter */}
      <ChildSelector
        children={children}
        selectedChildId={selectedChildId}
        onChange={setSelectedChildId}
        loading={!childrenLoaded}
      />

      {/* Loading state */}
      {loading ? (
        <DomainListSkeleton />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchAll} retryLabel={t('p1Common.retry')} />
      ) : childrenError ? (
        <ErrorState message={childrenError} onRetry={reloadChildren} />
      ) : !childrenLoaded ? null : (
        <Flex direction="column" gap="4">
          {/* Marcos do Desenvolvimento */}
          <HubSection
            title={t('p1Development.milestones')}
            count={milestones.length}
            tone="cyan"
            onOpen={() => effectiveChildId && setMilestonesPanelOpen(true)}
            disabled={!effectiveChildId}
          >
            {children.length > 0 && milestones.slice(0, 3).length === 0 ? (
              <p style={emptyStyle}>{t('p1Development.empty')}</p>
            ) : (
              milestones.slice(0, 3).map((m) => (
                <div key={m.id} style={previewItemStyle}>
                  {m.title}
                  {' '}
                  <span
                    style={{
                      fontSize: '12px',
                      opacity: 0.7,
                      fontStyle: 'italic',
                    }}
                  >
                    — {t(`p1Common.milestoneStatus.${m.status}`)}
                  </span>
                </div>
              ))
            )}
          </HubSection>

          {/* Registros de Comunicação */}
          <HubSection
            title={t('p1Development.commLogs')}
            count={commLogs.length}
            tone="lavender"
            onOpen={() => effectiveChildId && setCommLogsPanelOpen(true)}
            disabled={!effectiveChildId}
          >
            {children.length > 0 && commLogs.slice(0, 3).length === 0 ? (
              <p style={emptyStyle}>{t('p1Development.empty')}</p>
            ) : (
              commLogs.slice(0, 3).map((log) => (
                <div key={log.id} style={previewItemStyle}>
                  <span
                    style={{
                      display: 'inline-block',
                      padding: '1px 8px',
                      borderRadius: '9999px',
                      backgroundColor: colors['brand-cyan'],
                      color: colors['ink-on-brand'],
                      fontSize: '11px',
                      fontWeight: 600,
                      marginRight: '6px',
                      border: borders.hairline,
                    }}
                  >
                    {t(`p1Common.commType.${log.entryType}`)}
                  </span>
                  {formatDateTime(log.occurredAt, i18n.language)}
                </div>
              ))
            )}
          </HubSection>
        </Flex>
      )}

      {/* Panels */}
      <MilestonesPanel
        isOpen={milestonesPanelOpen}
        onClose={() => setMilestonesPanelOpen(false)}
        childId={effectiveChildId}
        onMutate={fetchAll}
        getToken={getTokenRef.current}
      />

      <CommunicationLogsPanel
        isOpen={commLogsPanelOpen}
        onClose={() => setCommLogsPanelOpen(false)}
        childId={effectiveChildId}
        onMutate={fetchAll}
        getToken={getTokenRef.current}
      />
    </Box>
  );
}
