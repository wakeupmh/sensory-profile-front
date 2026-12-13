import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Box, Flex } from '@radix-ui/themes';
import { patternsApi } from '../../services/api';
import { useAuthContext } from '../../context/AuthContext';
import type { ChildPatterns, PatternFinding, PatternGap } from '../../types/patterns';
import { colors, spacing } from '../../theme/tokens';
import GumroadCard from '../design-system/GumroadCard';
import GumroadButton from '../design-system/GumroadButton';
import GumroadHeading, { GumroadText } from '../design-system/GumroadHeading';
import QuietTag from '../domain/QuietTag';
import LoadingSpinner from '../LoadingSpinner';
import { ErrorState } from '../domain/ErrorState';

const PERIOD_DAYS = 60;

const CONFIDENCE_TONE = { low: 'cream', medium: 'yellow', high: 'mint' } as const;

function FindingItem({ finding, total }: { finding: PatternFinding; total: number }) {
  const { t, i18n } = useTranslation();
  const fmt = (n: number) => n.toLocaleString(i18n.language, { maximumFractionDigits: 1 });
  const base = `patterns.kinds.${finding.kind}`;
  const sentence = t(`${base}.${finding.direction}`, {
    period: finding.params.period ? t(`patterns.period.${finding.params.period}`) : '',
  });
  const detail =
    finding.unit === 'events'
      ? t('patterns.detailEvents', { events: finding.exposed.events, total })
      : t('patterns.detailDays', {
          exposedRate: fmt(finding.exposed.rate),
          exposedSample: finding.exposed.sample,
          exposedLabel: t(`${base}.exposed`),
          comparisonRate: fmt(finding.comparison.rate),
          comparisonSample: finding.comparison.sample,
          comparisonLabel: t(`${base}.comparison`),
        });
  return (
    <Box as="div" data-testid={`pattern-${finding.kind}`} style={{ padding: `${spacing.sm} 0` }}>
      <GumroadText level="body-md" as="p" style={{ marginBottom: spacing.xxs }}>
        {sentence}
      </GumroadText>
      <GumroadText level="body-sm" as="p" color={colors['ink-muted']}>
        {detail}
      </GumroadText>
      {finding.kind === 'sleep_short' && typeof finding.params.thresholdHours === 'number' && (
        <GumroadText level="caption" as="p" color={colors['ink-muted']}>
          {t('patterns.sleepThreshold', { hours: fmt(finding.params.thresholdHours) })}
        </GumroadText>
      )}
      <Box style={{ marginTop: spacing.xxs }}>
        <QuietTag tone={CONFIDENCE_TONE[finding.confidence]}>{t(`patterns.confidence.${finding.confidence}`)}</QuietTag>
      </Box>
    </Box>
  );
}

function GapList({ gaps }: { gaps: PatternGap[] }) {
  const { t } = useTranslation();
  // Um pedido por tipo de registro; fica o que falta mais.
  const byNeed = new Map<string, PatternGap>();
  for (const g of gaps) {
    const prev = byNeed.get(g.need);
    if (!prev || g.required - g.have > prev.required - prev.have) byNeed.set(g.need, g);
  }
  return (
    <ul style={{ margin: 0, paddingLeft: '1.2em' }}>
      {[...byNeed.values()].map((g) => (
        <li key={g.need}>
          <GumroadText level="body-sm" as="span">
            {t(`patterns.need.${g.need}`, { have: g.have, required: g.required })}
          </GumroadText>
        </li>
      ))}
    </ul>
  );
}

/**
 * "Gatilhos e padrões": associações simples entre os episódios de
 * comportamento e o sono, o humor, o dia da semana e o período do dia. Fala
 * sempre em "costuma", mostra as amostras e lembra que associação não é causa.
 */
const PatternsCard: React.FC<{ childId: string }> = ({ childId }) => {
  const { t } = useTranslation();
  const { getToken } = useAuthContext();
  const [data, setData] = useState<ChildPatterns | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      try {
        setLoading(true);
        setError(null);
        const token = await getToken();
        const result = await patternsApi.get(token, childId, PERIOD_DAYS, signal);
        if (!signal?.aborted) setData(result);
      } catch {
        if (signal?.aborted) return;
        setError(t('patterns.error'));
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [childId, getToken, t],
  );

  useEffect(() => {
    const ctrl = new AbortController();
    void load(ctrl.signal);
    return () => ctrl.abort();
  }, [load]);

  return (
    <section aria-labelledby={`patterns-${childId}`}>
      <GumroadHeading level="title-lg" as="h2" style={{ marginBottom: spacing.sm }}>
        <span id={`patterns-${childId}`}>{t('patterns.title')}</span>
      </GumroadHeading>
      {loading ? (
        <GumroadCard color="white" className="vela-paper" shadow="md" padding="xl" style={{ textAlign: 'center' }}>
          <LoadingSpinner size="large" text={t('patterns.loading')} />
        </GumroadCard>
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : data ? (
        <GumroadCard color="white" className="vela-paper" shadow="md" padding="lg">
          <Flex direction="column" gap="3">
            <GumroadText level="body-sm" as="p" color={colors['ink-muted']}>
              {t('patterns.subtitle', { days: data.periodDays, loggedDays: data.loggedDays })}
            </GumroadText>

            {data.status === 'ok' && (
              <Box>
                {data.findings.map((f) => (
                  <FindingItem key={f.kind} finding={f} total={data.totalEvents} />
                ))}
              </Box>
            )}

            {data.status === 'no_patterns' && (
              <GumroadText level="body-md" as="p">
                {t('patterns.noPatterns', { days: data.periodDays })}
              </GumroadText>
            )}

            {data.status === 'insufficient_data' && (
              <Box>
                <GumroadHeading level="title-sm" as="h3" style={{ marginBottom: spacing.xs }}>
                  {t('patterns.insufficientTitle')}
                </GumroadHeading>
                <GumroadText level="body-sm" as="p" style={{ marginBottom: spacing.xs }}>
                  {t('patterns.insufficientDesc')}
                </GumroadText>
              </Box>
            )}

            {data.insufficient.length > 0 && (
              <Box>
                {data.status !== 'insufficient_data' && (
                  <GumroadText level="body-sm" as="p" style={{ marginBottom: spacing.xxs }}>
                    {t('patterns.moreComparisons')}
                  </GumroadText>
                )}
                <GapList gaps={data.insufficient} />
              </Box>
            )}

            {data.status === 'insufficient_data' && (
              <Box>
                <GumroadButton variant="secondary" size="md" asChild>
                  <Link to={`/logs?childId=${childId}`} style={{ textDecoration: 'none' }}>
                    {t('patterns.goLog')}
                  </Link>
                </GumroadButton>
              </Box>
            )}

            <GumroadText level="caption" as="p" color={colors['ink-muted']}>
              {t('patterns.caution')}
            </GumroadText>
          </Flex>
        </GumroadCard>
      ) : null}
    </section>
  );
};

export default PatternsCard;
