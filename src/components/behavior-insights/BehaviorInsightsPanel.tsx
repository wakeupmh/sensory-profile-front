import type { TFunction } from 'i18next';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Box, Flex } from '@radix-ui/themes';
import {
  ArrowUpIcon,
  ArrowDownIcon,
  Cross2Icon,
  PlusIcon,
} from '@radix-ui/react-icons';
import { behaviorInsightsApi } from '../../services/api';
import { useAuthContext } from '../../context/AuthContext';
import type { BehaviorInsights, BehaviorOccurrence, BehaviorTopItem } from '../../types/behaviorInsights';
import { borders, colors, spacing, radii, tapTargetStyle, fonts } from '../../theme/tokens';
import GumroadCard from '../design-system/GumroadCard';
import GumroadButton from '../design-system/GumroadButton';
import QuietTag from '../domain/QuietTag';
import GumroadHeading, { GumroadText } from '../design-system/GumroadHeading';
import LoadingSpinner from '../LoadingSpinner';
import { ErrorState } from '../domain/ErrorState';
import SimpleBarChart, { type BarDatum } from './SimpleBarChart';
import HorizonGlyph from '../domain/HorizonGlyph';

interface BehaviorInsightsPanelProps {
  childId: string;
}

const PERIOD_OPTIONS = [7, 30, 90];

const HOUR_BLOCKS = [
  { key: '0-3', label: '0–3h', start: 0, end: 3 },
  { key: '4-7', label: '4–7h', start: 4, end: 7 },
  { key: '8-11', label: '8–11h', start: 8, end: 11 },
  { key: '12-15', label: '12–15h', start: 12, end: 15 },
  { key: '16-19', label: '16–19h', start: 16, end: 19 },
  { key: '20-23', label: '20–23h', start: 20, end: 23 },
] as const;

const INTENSITY_COLORS: Record<number, 'mint' | 'cyan' | 'yellow' | 'peach' | 'salmon'> = {
  1: 'mint',
  2: 'cyan',
  3: 'yellow',
  4: 'peach',
  5: 'salmon',
};

type ActiveFilter =
  | { kind: 'weekday'; value: number; label: string }
  | { kind: 'hourBlock'; value: string; label: string }
  | { kind: 'antecedent'; value: string; label: string }
  | { kind: 'behavior'; value: string; label: string };

function buildWeekdayData(byWeekday: Record<string, number>, t: TFunction): BarDatum[] {
  return [0, 1, 2, 3, 4, 5, 6].map((idx) => {
    const label = t(`cInsights.weekday.${idx}`);
    const count = byWeekday[String(idx)] ?? 0;
    return {
      key: String(idx),
      label,
      value: count,
      tooltip: `${label}: ${count}`,
    };
  });
}

function buildHourBlockData(byHour: Record<string, number>): BarDatum[] {
  return HOUR_BLOCKS.map((block) => {
    let total = 0;
    for (let h = block.start; h <= block.end; h++) {
      total += byHour[String(h)] ?? 0;
    }
    return {
      key: block.key,
      label: block.label,
      value: total,
      tooltip: `${block.label}: ${total}`,
    };
  });
}

function formatOccurredAt(iso: string, lang: string): string {
  return new Date(iso).toLocaleString(lang, {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function matchesFilter(occ: BehaviorOccurrence, filter: ActiveFilter | null): boolean {
  if (!filter) return true;
  if (filter.kind === 'weekday') {
    return new Date(occ.occurredAt).getDay() === filter.value;
  }
  if (filter.kind === 'hourBlock') {
    const block = HOUR_BLOCKS.find((b) => b.key === filter.value);
    if (!block) return true;
    const h = new Date(occ.occurredAt).getHours();
    return h >= block.start && h <= block.end;
  }
  if (filter.kind === 'antecedent') {
    return (occ.antecedent ?? '').toLowerCase() === filter.value.toLowerCase();
  }
  return (occ.behavior ?? '').toLowerCase() === filter.value.toLowerCase();
}

const TopChips: React.FC<{
  items: BehaviorTopItem[];
  selectedValue?: string | null;
  onSelect: (value: string) => void;
}> = ({ items, selectedValue, onSelect }) => {
  const { t } = useTranslation();
  if (items.length === 0) {
    return (
      <GumroadText level="body-sm" as="p" color={colors['ink-muted']} style={{ fontStyle: 'italic' }}>
        {t('cInsights.notEnoughData')}
      </GumroadText>
    );
  }
  return (
    <Flex gap="2" wrap="wrap">
      {items.slice(0, 5).map((item, idx) => {
        const isSelected = selectedValue === item.value;
        return (
          <button
            key={`${item.value}-${idx}`}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onSelect(item.value)}
            style={{
              background: isSelected ? colors.accent : colors['brand-lavender'],
              color: isSelected ? colors['accent-ink'] : colors['ink-on-brand'],
              border: borders.default,
              borderRadius: radii.pill,
              padding: '4px 12px',
              minHeight: '32px',
              fontFamily: fonts.display,
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer',
              boxShadow: isSelected ? `0 0 0 2px ${colors.ink}` : 'none',
            }}
          >
            {item.value} · {item.count}
          </button>
        );
      })}
    </Flex>
  );
};

const BehaviorInsightsPanel: React.FC<BehaviorInsightsPanelProps> = ({ childId }) => {
  const { t, i18n } = useTranslation();
  const { getToken } = useAuthContext();
  const [days, setDays] = useState(30);
  const [insights, setInsights] = useState<BehaviorInsights | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<ActiveFilter | null>(null);

  const fetchInsights = useCallback(async () => {
    if (!childId) return;
    try {
      setLoading(true);
      setError(null);
      const token = await getToken();
      const data = await behaviorInsightsApi.get(token, childId, days);
      setInsights(data);
      setActiveFilter(null);
    } catch {
      setError(t('cInsights.loadError'));
    } finally {
      setLoading(false);
    }
  }, [childId, days, getToken, t]);

  useEffect(() => {
    fetchInsights();
  }, [fetchInsights]);

  // Older servers omit these fields: the section stays hidden unless there is data.
  const crisisSection = useMemo(() => {
    const duration = insights?.averageDurationMinutes ?? null;
    const avgMinutes = duration !== null && duration > 0 ? Math.max(1, Math.round(duration)) : null;
    const helped = (insights?.topHelped ?? []).slice(0, 5);
    if (avgMinutes === null && helped.length === 0) return null;
    return { avgMinutes, helped };
  }, [insights]);

  const filteredRecent = useMemo(() => {
    if (!insights) return [];
    return insights.recent.filter((occ) => matchesFilter(occ, activeFilter)).slice(0, 10);
  }, [insights, activeFilter]);

  if (!childId) return null;

  const toggleFilter = (next: ActiveFilter) => {
    setActiveFilter((prev) =>
      prev && prev.kind === next.kind && prev.value === next.value ? null : next,
    );
  };

  return (
    <Box>
      <Flex justify="between" align="center" mb="3" wrap="wrap" gap="3">
        <GumroadHeading level="title-lg" as="h2">
          {t('cInsights.title')}
        </GumroadHeading>
        <Flex gap="2" wrap="wrap">
          {PERIOD_OPTIONS.map((opt) => (
            <button
              key={opt}
              type="button"
              aria-pressed={days === opt}
              onClick={() => setDays(opt)}
              style={tapTargetStyle}
            >
              <span
                style={{
                  padding: '6px 16px',
                  border: borders.default,
                  borderRadius: radii.pill,
                  fontFamily: fonts.display,
                  fontSize: '13px',
                  fontWeight: 600,
                  backgroundColor: days === opt ? colors.ink : 'transparent',
                  color: days === opt ? colors.canvas : colors.ink,
                }}
              >
                {t('cInsights.days', { count: opt })}
              </span>
            </button>
          ))}
        </Flex>
      </Flex>

      {loading ? (
        <GumroadCard color="white" className="vela-paper" shadow="md" padding="xl" style={{ textAlign: 'center' }}>
          <LoadingSpinner size="large" text={t('cInsights.loading')} />
        </GumroadCard>
      ) : error ? (
        <ErrorState message={error} onRetry={fetchInsights} />
      ) : !insights || insights.totalCount === 0 ? (
        <GumroadCard color="white" className="vela-paper" shadow="md" padding="xl" style={{ textAlign: 'center' }}>
          <Flex direction="column" align="center" gap="4">
            <HorizonGlyph size={52} />
            <Box>
              <GumroadHeading level="title-md" as="h3" style={{ marginBottom: spacing.xs }}>
                {t('cInsights.emptyTitle')}
              </GumroadHeading>
              <GumroadText level="body-sm" as="p" color={colors['ink-muted']}>
                {t('cInsights.emptyDesc')}
              </GumroadText>
            </Box>
            <GumroadButton variant="primary" size="md" asChild>
              <Link to={`/logs?childId=${childId}`} style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                <PlusIcon aria-hidden="true" />
                {t('cInsights.createFirst')}
              </Link>
            </GumroadButton>
          </Flex>
        </GumroadCard>
      ) : (
        <Flex direction="column" gap="4">
          {/* Summary */}
          <GumroadCard color="white" className="vela-paper" shadow="md" padding="lg">
            <GumroadText level="body-md" as="p" className="vela-insight-sentence" style={{ marginBottom: spacing.md }}>
              {insights.percentChange === null
                ? t('velaCards.insightsSteady', { count: insights.totalCount })
                : insights.percentChange > 0
                  ? t('velaCards.insightsMore', { count: insights.totalCount })
                  : insights.percentChange < 0
                    ? t('velaCards.insightsFewer', { count: insights.totalCount })
                    : t('velaCards.insightsSteady', { count: insights.totalCount })}
            </GumroadText>
            <Flex justify="between" align="center" wrap="wrap" gap="4">
              <Box>
                <GumroadText level="body-sm" as="p" color={colors['ink-muted']} style={{ marginBottom: '4px' }}>
                  {t('cInsights.occurrences')}
                </GumroadText>
                <GumroadHeading level="display-sm" as="h3">
                  {insights.totalCount}
                </GumroadHeading>
              </Box>
              {insights.percentChange !== null && (
                <Box>
                  <Flex
                    align="center"
                    gap="1"
                    style={{
                      color: insights.percentChange > 0 ? colors['brand-salmon'] : colors.success,
                      fontWeight: 700,
                      fontSize: '15px',
                    }}
                  >
                    {insights.percentChange > 0 ? <ArrowUpIcon aria-hidden="true" /> : <ArrowDownIcon aria-hidden="true" />}
                    {t('cInsights.vsPrevious', { percent: Math.abs(insights.percentChange).toFixed(0) })}
                  </Flex>
                  <GumroadText level="caption" as="p" color={colors['ink-muted']}>
                    {t('cInsights.previousCountContext', {
                      count: insights.previousCount,
                      defaultValue: 'Previous period: {{count}}',
                    })}
                  </GumroadText>
                </Box>
              )}
              {insights.averageIntensity !== null && (
                <Box>
                  <GumroadText level="body-sm" as="p" color={colors['ink-muted']} style={{ marginBottom: '4px' }}>
                    {t('cInsights.avgIntensity')}
                  </GumroadText>
                  <GumroadHeading level="title-lg" as="h3">
                    {insights.averageIntensity.toFixed(1)}/5
                  </GumroadHeading>
                </Box>
              )}
            </Flex>
          </GumroadCard>

          {/* Distribution charts */}
          <Flex gap="4" wrap="wrap">
            <GumroadCard color="white" className="vela-paper" shadow="md" padding="lg" style={{ flex: '1 1 280px' }}>
              <Flex justify="between" align="center" mb="2" gap="2">
                <GumroadHeading level="title-sm" as="h3">
                  {t('cInsights.byWeekday')}
                </GumroadHeading>
                <GumroadText level="caption" as="span" color={colors['ink-muted']}>
                  {t('cInsights.tapToFilter', { defaultValue: 'Tap to filter' })}
                </GumroadText>
              </Flex>
              <SimpleBarChart
                label={t('cInsights.byWeekday')}
                data={buildWeekdayData(insights.byWeekday, t)}
                accentColor={colors['brand-cyan']}
                selectedKey={activeFilter?.kind === 'weekday' ? String(activeFilter.value) : null}
                onSelect={(key) => {
                  const idx = Number(key);
                  toggleFilter({
                    kind: 'weekday',
                    value: idx,
                    label: t(`cInsights.weekday.${idx}`),
                  });
                }}
              />
            </GumroadCard>

            <GumroadCard color="white" className="vela-paper" shadow="md" padding="lg" style={{ flex: '1 1 280px' }}>
              <Flex justify="between" align="center" mb="2" gap="2">
                <GumroadHeading level="title-sm" as="h3">
                  {t('cInsights.byHour')}
                </GumroadHeading>
                <GumroadText level="caption" as="span" color={colors['ink-muted']}>
                  {t('cInsights.tapToFilter', { defaultValue: 'Tap to filter' })}
                </GumroadText>
              </Flex>
              <SimpleBarChart
                label={t('cInsights.byHour')}
                data={buildHourBlockData(insights.byHour)}
                accentColor={colors['brand-yellow']}
                selectedKey={activeFilter?.kind === 'hourBlock' ? activeFilter.value : null}
                onSelect={(key) => {
                  const block = HOUR_BLOCKS.find((b) => b.key === key);
                  if (block) {
                    toggleFilter({ kind: 'hourBlock', value: block.key, label: block.label });
                  }
                }}
              />
            </GumroadCard>
          </Flex>

          {/* Top lists */}
          <Flex gap="4" wrap="wrap">
            <GumroadCard color="white" className="vela-paper" shadow="md" padding="lg" style={{ flex: '1 1 280px' }}>
              <GumroadHeading level="title-sm" as="h3" style={{ marginBottom: spacing.sm }}>
                {t('cInsights.topAntecedents')}
              </GumroadHeading>
              <TopChips
                items={insights.topAntecedents}
                selectedValue={activeFilter?.kind === 'antecedent' ? activeFilter.value : null}
                onSelect={(value) => toggleFilter({ kind: 'antecedent', value, label: value })}
              />
            </GumroadCard>
            <GumroadCard color="white" className="vela-paper" shadow="md" padding="lg" style={{ flex: '1 1 280px' }}>
              <GumroadHeading level="title-sm" as="h3" style={{ marginBottom: spacing.sm }}>
                {t('cInsights.topBehaviors')}
              </GumroadHeading>
              <TopChips
                items={insights.topBehaviors}
                selectedValue={activeFilter?.kind === 'behavior' ? activeFilter.value : null}
                onSelect={(value) => toggleFilter({ kind: 'behavior', value, label: value })}
              />
            </GumroadCard>
          </Flex>

          {/* Crisis details: só aparece quando o servidor trouxe algum dado */}
          {crisisSection && (
            <GumroadCard color="white" className="vela-paper" shadow="md" padding="lg" data-testid="crisis-insights">
              <GumroadHeading level="title-sm" as="h3" style={{ marginBottom: spacing.sm }}>
                {t('cInsights.crisisTitle')}
              </GumroadHeading>
              {crisisSection.avgMinutes !== null && (
                <GumroadText level="body-md" as="p" style={{ marginBottom: spacing.sm }}>
                  {t('cInsights.avgDuration', { count: crisisSection.avgMinutes })}
                </GumroadText>
              )}
              {crisisSection.helped.length > 0 && (
                <>
                  <GumroadText level="body-sm" as="p" color={colors['ink-muted']} style={{ marginBottom: '4px' }}>
                    {t('cInsights.helpedTitle')}
                  </GumroadText>
                  <ul style={{ margin: 0, paddingLeft: spacing.lg }}>
                    {crisisSection.helped.map((item, idx) => (
                      <li key={`${item.value}-${idx}`}>
                        {t('cInsights.helpedItem', { value: item.value, count: item.count })}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </GumroadCard>
          )}

          {/* Recent timeline */}
          <Box>
            <Flex justify="between" align="center" wrap="wrap" gap="2" style={{ marginBottom: spacing.sm }}>
              <GumroadHeading level="title-sm" as="h3">
                {t('cInsights.recent')}
              </GumroadHeading>
              {activeFilter && (
                <button
                  type="button"
                  onClick={() => setActiveFilter(null)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '4px 12px',
                    background: colors['accent-soft'],
                    color: colors.ink,
                    border: borders.default,
                    borderRadius: radii.pill,
                    fontFamily: fonts.display,
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  <span>
                    {t('cInsights.filteredBy', {
                      value: activeFilter.label,
                      defaultValue: 'Filtered: {{value}}',
                    })}
                  </span>
                  <Cross2Icon aria-hidden="true" />
                </button>
              )}
            </Flex>
            {filteredRecent.length === 0 ? (
              <GumroadCard color="white" className="vela-paper" shadow="sm" padding="md">
                <GumroadText level="body-sm" as="p" color={colors['ink-muted']}>
                  {t('cInsights.noFilteredMatches', {
                    defaultValue: 'No recent occurrences match this filter.',
                  })}
                </GumroadText>
              </GumroadCard>
            ) : (
              <Flex direction="column" gap="2">
                {filteredRecent.map((occ) => (
                  <GumroadCard key={occ.id} color="white" className="vela-paper" shadow="sm" padding="md">
                    <Flex justify="between" align="start" gap="3" wrap="wrap">
                      <Box style={{ flex: 1, minWidth: 0 }}>
                        <GumroadText level="body-sm" as="p" color={colors['ink-muted']} style={{ marginBottom: '4px' }}>
                          {formatOccurredAt(occ.occurredAt, i18n.language)}
                        </GumroadText>
                        <GumroadText level="body-sm" as="p">
                          <strong>{t('cInsights.antecedent')}:</strong> {occ.antecedent}
                        </GumroadText>
                        <GumroadText level="body-sm" as="p">
                          <strong>{t('cInsights.behavior')}:</strong> {occ.behavior}
                        </GumroadText>
                        <GumroadText level="body-sm" as="p">
                          <strong>{t('cInsights.consequence')}:</strong> {occ.consequence}
                        </GumroadText>
                      </Box>
                      {occ.intensity !== null && (
                        <QuietTag tone={INTENSITY_COLORS[occ.intensity] ?? 'cream'}>
                          {t('cInsights.intensity', { value: occ.intensity })}
                        </QuietTag>
                      )}
                    </Flex>
                  </GumroadCard>
                ))}
              </Flex>
            )}
          </Box>
        </Flex>
      )}
    </Box>
  );
};

export default BehaviorInsightsPanel;
