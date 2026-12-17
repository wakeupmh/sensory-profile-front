import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Box, Flex } from '@radix-ui/themes';
import { learningApi, patternsApi } from '../../services/api';
import { useAuthContext } from '../../context/AuthContext';
import type { ChildPatterns, PatternConfidence, PatternFinding, PatternGap, PatternKind } from '../../types/patterns';
import { borders, colors, radii, spacing } from '../../theme/tokens';
import GumroadCard from '../design-system/GumroadCard';
import GumroadButton from '../design-system/GumroadButton';
import GumroadHeading, { GumroadText } from '../design-system/GumroadHeading';
import QuietTag from '../domain/QuietTag';
import LoadingSpinner from '../LoadingSpinner';
import { ErrorState } from '../domain/ErrorState';

const PERIOD_DAYS = 60;

const CONFIDENCE_TONE = { low: 'cream', medium: 'yellow', high: 'mint' } as const;
const CONFIDENCE_RANK: Record<PatternConfidence, number> = { high: 3, medium: 2, low: 1 };
const TOPIC_TONE: Record<PatternKind, 'cyan' | 'lavender' | 'peach' | 'yellow'> = {
  sleep_short: 'cyan',
  mood_low: 'lavender',
  weekend: 'peach',
  time_of_day: 'yellow',
};

function formatFindingText(finding: PatternFinding, total: number, t: TFunction, language: string) {
  const fmt = (n: number) => n.toLocaleString(language, { maximumFractionDigits: 1 });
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
  return { fmt, sentence, detail };
}

function pickTopFinding(findings: PatternFinding[]): PatternFinding | null {
  if (findings.length === 0) return null;
  return [...findings].sort((a, b) => {
    const confDiff = CONFIDENCE_RANK[b.confidence] - CONFIDENCE_RANK[a.confidence];
    if (confDiff !== 0) return confDiff;
    return (b.ratio ?? 0) - (a.ratio ?? 0);
  })[0];
}

function FindingItem({
  finding,
  total,
  index,
  highlighted = false,
  saveState,
  onSave,
}: {
  finding: PatternFinding;
  total: number;
  index: number;
  highlighted?: boolean;
  saveState: 'idle' | 'saving' | 'saved' | 'error';
  onSave: (finding: PatternFinding, sentence: string, detail: string) => void;
}) {
  const { t, i18n } = useTranslation();
  const { fmt, sentence, detail } = formatFindingText(finding, total, t, i18n.language);

  return (
    <Box
      as="div"
      data-testid={`pattern-${finding.kind}`}
      style={
        highlighted
          ? {
              background: colors['surface-cream'],
              color: colors.ink,
              borderLeft: `4px solid ${colors.accent}`,
              borderRadius: radii.md,
              padding: spacing.md,
              marginBottom: spacing.xs,
            }
          : {
              padding: `${spacing.sm} 0`,
              borderTop: index > 0 ? borders.hairline : 'none',
            }
      }
    >
      {highlighted && (
        <GumroadText level="caption" as="p" color={colors['ink-muted']} style={{ margin: `0 0 ${spacing.xxs}`, fontWeight: 700 }}>
          {t('patterns.summaryHeading')}
        </GumroadText>
      )}
      <Flex align="center" gap="3" wrap="wrap" style={{ marginBottom: spacing.xxs }}>
        <QuietTag tone={TOPIC_TONE[finding.kind]}>{t(`patterns.topics.${finding.kind}`)}</QuietTag>
        <QuietTag tone={CONFIDENCE_TONE[finding.confidence]}>{t(`patterns.confidence.${finding.confidence}`)}</QuietTag>
      </Flex>
      <GumroadText
        level="body-md"
        as="p"
        className={highlighted ? 'vela-insight-sentence' : undefined}
        style={{ margin: `0 0 ${spacing.xxs}`, fontWeight: 500 }}
      >
        {sentence}
      </GumroadText>
      <GumroadText level="body-sm" as="p" color={colors['ink-muted']} style={{ margin: 0 }}>
        {detail}
      </GumroadText>
      {finding.kind === 'sleep_short' && typeof finding.params.thresholdHours === 'number' && (
        <GumroadText level="caption" as="p" color={colors['ink-muted']} style={{ margin: `${spacing.xxs} 0 0` }}>
          {t('patterns.sleepThreshold', { hours: fmt(finding.params.thresholdHours) })}
        </GumroadText>
      )}
      <Flex align="center" gap="3" wrap="wrap" style={{ marginTop: spacing.xs }}>
        {saveState === 'saved' ? (
          <>
            <GumroadText level="body-sm" as="span" color={colors.ink} style={{ fontWeight: 600 }}>
              ✓ {t('patterns.savedLearning')}
            </GumroadText>
            <Link to="/evolucao?aba=aprendizados" className="vela-text-action" style={{ paddingLeft: 0 }}>
              {t('patterns.openLearnings')}
            </Link>
          </>
        ) : (
          <button
            type="button"
            className="vela-text-action"
            onClick={() => onSave(finding, sentence, detail)}
            disabled={saveState === 'saving'}
            style={{ paddingLeft: 0 }}
          >
            {saveState === 'saving' ? t('patterns.savingLearning') : t('patterns.saveLearning')}
          </button>
        )}
        {saveState === 'error' && (
          <GumroadText level="caption" as="span" color={colors.error}>
            {t('patterns.saveError')}
          </GumroadText>
        )}
      </Flex>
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
  const { t, i18n } = useTranslation();
  const { getToken } = useAuthContext();
  const [data, setData] = useState<ChildPatterns | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [savedMap, setSavedMap] = useState<Record<string, 'idle' | 'saving' | 'saved' | 'error'>>({});
  const copyTimer = useRef<number | null>(null);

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

  useEffect(() => {
    return () => {
      if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
    };
  }, []);

  const orderedFindings = useMemo(() => {
    if (data?.status !== 'ok') return [];
    const top = pickTopFinding(data.findings);
    if (!top) return [];
    return [top, ...data.findings.filter((f) => f.kind !== top.kind)];
  }, [data]);

  const copySummary = async () => {
    if (!data || data.status !== 'ok') return;
    const lines = [
      t('patterns.copyHeader', { days: data.periodDays }),
      ...data.findings.map((f) => {
        const { sentence, detail } = formatFindingText(f, data.totalEvents, t, i18n.language);
        return `• ${sentence} (${detail})`;
      }),
      t('patterns.caution'),
    ];
    try {
      await navigator.clipboard?.writeText(lines.join('\n'));
      setCopied(true);
      if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
      copyTimer.current = window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard indisponível.
    }
  };

  const saveFindingAsLearning = async (finding: PatternFinding, sentence: string, detail: string) => {
    if (savedMap[finding.kind] === 'saving' || savedMap[finding.kind] === 'saved') return;
    setSavedMap((prev) => ({ ...prev, [finding.kind]: 'saving' }));
    try {
      const token = await getToken();
      await learningApi.create(token, {
        childId,
        category: finding.kind === 'mood_low' ? 'behavior' : 'routine',
        outcome: 'hypothesis',
        sourceType: 'system',
        title: `${t(`patterns.topics.${finding.kind}`)} — ${t('patterns.title')}`,
        summary: `${sentence} ${detail}`,
      });
      setSavedMap((prev) => ({ ...prev, [finding.kind]: 'saved' }));
    } catch {
      setSavedMap((prev) => ({ ...prev, [finding.kind]: 'error' }));
    }
  };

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
            <GumroadText level="body-sm" as="p" color={colors['ink-muted']} style={{ margin: 0 }}>
              {t('patterns.subtitle', { days: data.periodDays, count: data.loggedDays })}
            </GumroadText>

            {data.status === 'ok' && orderedFindings.length > 0 && (
              <>
                <Flex align="center" gap="3" wrap="wrap" data-testid="patterns-actions">
                  <button
                    type="button"
                    className="vela-text-action"
                    onClick={() => void copySummary()}
                    style={{ paddingLeft: 0 }}
                  >
                    {copied ? `✓ ${t('patterns.copiedSummary')}` : t('patterns.copySummary')}
                  </button>
                  <Link to={`/consolidated/${encodeURIComponent(childId)}`} className="vela-text-action" style={{ paddingLeft: 0 }}>
                    {t('patterns.takeToConsult')}
                  </Link>
                </Flex>
                <Box>
                  {orderedFindings.map((f, idx) => (
                    <FindingItem
                      key={f.kind}
                      finding={f}
                      total={data.totalEvents}
                      index={idx}
                      highlighted={idx === 0}
                      saveState={savedMap[f.kind] ?? 'idle'}
                      onSave={(finding, sentence, detail) => void saveFindingAsLearning(finding, sentence, detail)}
                    />
                  ))}
                </Box>
              </>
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

            <GumroadText level="caption" as="p" color={colors['ink-muted']} style={{ margin: 0 }}>
              {t('patterns.caution')}
            </GumroadText>
          </Flex>
        </GumroadCard>
      ) : null}
    </section>
  );
};

export default PatternsCard;
