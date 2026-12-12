import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Box, Flex } from '@radix-ui/themes';
import { useTranslation } from 'react-i18next';
import { childApi } from '../../services/api';
import { useAuthContext } from '../../context/AuthContext';
import { borders, colors, fonts, radii, spacing, tapTargetStyle } from '../../theme/tokens';
import GumroadCard from '../design-system/GumroadCard';
import GumroadButton from '../design-system/GumroadButton';
import { GumroadText } from '../design-system/GumroadHeading';
import { ErrorState } from '../domain/ErrorState';
import LoadingSpinner from '../LoadingSpinner';
import TimelineEventCard from './TimelineEventCard';
import { TIMELINE_TYPE_COLORS, TIMELINE_TYPE_LABELS, type TimelineEvent } from '../../types/child';

const PAGE_LIMIT = 20;

interface UnifiedTimelineProps {
  childId: string;
}

const ALL_TYPES: TimelineEvent['type'][] = [
  'assessment',
  'log',
  'therapy',
  'medical_appointment',
  'communication',
  'school_comm',
  'milestone',
];

const UnifiedTimeline: React.FC<UnifiedTimelineProps> = ({ childId }) => {
  const { t } = useTranslation();
  const [events, setEvents] = useState<TimelineEvent[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedType, setSelectedType] = useState<'all' | TimelineEvent['type']>('all');

  const { getToken } = useAuthContext();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;

  const fetchPage = useCallback(async (pageNum: number, append: boolean) => {
    try {
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
        setError(null);
      }
      const token = await getTokenRef.current();
      const result = await childApi.getTimeline(childId, token, { page: pageNum, limit: PAGE_LIMIT });
      setTotal(result.total);
      if (append) {
        setEvents((prev) => {
          const map = new Map(prev.concat(result.data).map((e) => [e.id, e]));
          return Array.from(map.values());
        });
      } else {
        setEvents(result.data);
      }
    } catch {
      setError(t('cChildProfile.loadError'));
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [childId, t]);

  useEffect(() => {
    setEvents([]);
    setTotal(0);
    setSelectedType('all');
    fetchPage(1, false);
  }, [fetchPage]);

  const presentTypes = useMemo(() => {
    const counts = new Map<TimelineEvent['type'], number>();
    for (const ev of events) {
      counts.set(ev.type, (counts.get(ev.type) ?? 0) + 1);
    }
    return ALL_TYPES.filter((type) => (counts.get(type) ?? 0) > 0).map((type) => ({
      type,
      count: counts.get(type) ?? 0,
    }));
  }, [events]);

  const visibleEvents = useMemo(
    () => (selectedType === 'all' ? events : events.filter((ev) => ev.type === selectedType)),
    [events, selectedType],
  );

  const handleLoadMore = () => {
    if (loadingMore) return;
    const nextPage = Math.ceil(events.length / PAGE_LIMIT) + 1;
    fetchPage(nextPage, true);
  };

  if (loading) {
    return (
      <GumroadCard color="cream" shadow="md" padding="xl" style={{ textAlign: 'center' }}>
        <LoadingSpinner size="large" text={t('cChildProfile.loading')} />
      </GumroadCard>
    );
  }

  if (error) {
    return <ErrorState message={error} onRetry={() => fetchPage(1, false)} />;
  }

  if (events.length === 0) {
    return (
      <GumroadCard color="cream" shadow="md" padding="lg" style={{ textAlign: 'center' }}>
        <GumroadText level="body-md" as="p" color={colors['ink-muted']}>
          {t('cChildProfile.empty')}
        </GumroadText>
      </GumroadCard>
    );
  }

  return (
    <Box>
      {presentTypes.length > 1 && (
        <Flex gap="2" wrap="wrap" mb="3" role="group" aria-label={t('cChildProfile.filterAria', { defaultValue: 'Filter timeline by type' })}>
          <button
            type="button"
            aria-pressed={selectedType === 'all'}
            onClick={() => setSelectedType('all')}
            style={tapTargetStyle}
          >
            <span
              style={{
                padding: '5px 14px',
                border: borders.default,
                borderRadius: radii.pill,
                fontFamily: fonts.display,
                fontSize: '12px',
                fontWeight: 700,
                backgroundColor: selectedType === 'all' ? colors.ink : colors.surface,
                color: selectedType === 'all' ? colors.canvas : colors.ink,
              }}
            >
              {t('p1Common.all', { defaultValue: 'All' })} ({events.length})
            </span>
          </button>

          {presentTypes.map(({ type, count }) => {
            const isSelected = selectedType === type;
            const cfg = TIMELINE_TYPE_COLORS[type];
            const label = t(`cChildProfile.timelineType.${type}`, { defaultValue: TIMELINE_TYPE_LABELS[type] });
            return (
              <button
                key={type}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setSelectedType((prev) => (prev === type ? 'all' : type))}
                style={tapTargetStyle}
              >
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '5px 12px',
                    border: borders.default,
                    borderRadius: radii.pill,
                    fontFamily: fonts.display,
                    fontSize: '12px',
                    fontWeight: 700,
                    backgroundColor: isSelected ? cfg.bg : colors.surface,
                    color: isSelected ? cfg.text : colors.ink,
                  }}
                >
                  <span
                    aria-hidden="true"
                    style={{
                      width: '8px',
                      height: '8px',
                      borderRadius: '50%',
                      backgroundColor: cfg.bg,
                      border: `1px solid ${colors.border}`,
                      flexShrink: 0,
                    }}
                  />
                  {label} ({count})
                </span>
              </button>
            );
          })}
        </Flex>
      )}

      <Flex direction="column" gap="3">
        {visibleEvents.map((event) => (
          <TimelineEventCard key={event.id} event={event} />
        ))}
      </Flex>

      {events.length < total && (
        <Box style={{ textAlign: 'center', marginTop: spacing.lg }}>
          <GumroadButton
            variant="secondary"
            size="md"
            onClick={handleLoadMore}
            disabled={loadingMore}
          >
            {loadingMore ? t('cChildProfile.loadingMore') : t('cChildProfile.loadMore')}
          </GumroadButton>
        </Box>
      )}

      <GumroadText level="body-sm" as="p" color={colors['ink-muted']} style={{ textAlign: 'center', marginTop: spacing.sm }}>
        {t('cChildProfile.countOf', { shown: visibleEvents.length, total })}
      </GumroadText>
    </Box>
  );
};

export default UnifiedTimeline;
