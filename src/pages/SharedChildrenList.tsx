import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Box, Flex, TextField } from '@radix-ui/themes';
import { useTranslation } from 'react-i18next';
import { ExclamationTriangleIcon, MagnifyingGlassIcon, PersonIcon } from '@radix-ui/react-icons';
import { useAuthContext } from '../context/AuthContext';
import { sharedChildrenApi } from '../services/api';
import type { ProfessionalDashboardChild } from '../types/childSharing';
import { borders, colors, spacing, radii } from '../theme/tokens';
import GumroadCard from '../components/design-system/GumroadCard';
import GumroadButton from '../components/design-system/GumroadButton';
import GumroadHeading, { GumroadText } from '../components/design-system/GumroadHeading';
import LoadingSpinner from '../components/LoadingSpinner';
import QuietTag from '../components/domain/QuietTag';
import { FilterPill } from '../components/domain/FilterPill';
import HorizonGlyph from '../components/domain/HorizonGlyph';
import { formatDateTime, formatShortDate } from '../utils/date';
import { changeCounts, filterDashboard } from '../utils/proDashboard';

function safe(fn: () => string, fallback: string): string {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

/**
 * Professional landing: every child shared with me, with what changed since
 * my last visit. Rows needing attention come first (ordered by the API).
 */
export default function SharedChildrenList() {
  const { t, i18n } = useTranslation();
  const { getToken, isLoaded, session } = useAuthContext();
  const [rows, setRows] = useState<ProfessionalDashboardChild[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [onlyAttention, setOnlyAttention] = useState(false);

  const fetchAll = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const token = await getToken();
      setRows(await sharedChildrenApi.dashboard(token));
    } catch {
      setError(t('p2Share.children.loadError'));
    } finally {
      setLoading(false);
    }
  }, [getToken, t]);

  useEffect(() => {
    if (isLoaded && session) fetchAll();
  }, [isLoaded, session, fetchAll]);

  const visible = useMemo(() => filterDashboard(rows, query, onlyAttention), [rows, query, onlyAttention]);
  const attentionCount = rows.filter((r) => r.needsAttention).length;

  return (
    <Box>
      <Box mb="5">
        <GumroadHeading level="display-sm" as="h1" style={{ marginBottom: spacing.xs }}>
          {t('p2Share.children.title')}
        </GumroadHeading>
        <GumroadText level="body-sm" as="p" color={colors.ink} style={{ opacity: 0.7 }}>
          {t('p2Share.dashboard.subtitle')}
        </GumroadText>
      </Box>

      {loading ? (
        <GumroadCard color="cream" shadow="sm" padding="xl" style={{ textAlign: 'center' }}>
          <LoadingSpinner size="large" text={t('p2Share.loading')} />
        </GumroadCard>
      ) : error ? (
        <GumroadCard role="alert" color="cream" shadow="sm" padding="md">
          <Flex align="center" gap="3" wrap="wrap">
            <ExclamationTriangleIcon aria-hidden="true" />
            <GumroadText level="body-md" as="span">{error}</GumroadText>
            <GumroadButton variant="secondary" size="sm" onClick={fetchAll}>{t('p2Share.retry')}</GumroadButton>
          </Flex>
        </GumroadCard>
      ) : rows.length === 0 ? (
        <GumroadCard color="cream" shadow="sm" padding="xl">
          <Flex direction="column" align="center" gap="3">
            <HorizonGlyph size={48} />
            <GumroadText level="body-sm" as="p" color={colors.ink} style={{ opacity: 0.7, textAlign: 'center' }}>
              {t('p2Share.children.empty')}
            </GumroadText>
          </Flex>
        </GumroadCard>
      ) : (
        <>
          <Flex gap="2" align="center" wrap="wrap" mb="4">
            <Box style={{ flex: '1 1 220px' }}>
              <TextField.Root
                size="3"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('p2Share.dashboard.searchPlaceholder')}
                aria-label={t('p2Share.dashboard.searchPlaceholder')}
              >
                <TextField.Slot><MagnifyingGlassIcon aria-hidden="true" /></TextField.Slot>
              </TextField.Root>
            </Box>
            {attentionCount > 0 && (
              <FilterPill
                active={onlyAttention}
                label={t('p2Share.dashboard.onlyAttention', { count: attentionCount })}
                onClick={() => setOnlyAttention((v) => !v)}
              />
            )}
          </Flex>

          {visible.length === 0 ? (
            <GumroadText level="body-sm" as="p" style={{ opacity: 0.7 }}>{t('p2Share.dashboard.noMatch')}</GumroadText>
          ) : (
            <Flex direction="column" gap="3" asChild>
              <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                {visible.map((child) => {
                  const changes = changeCounts(child);
                  return (
                    <li key={child.childId} data-testid="dashboard-row">
                      <GumroadCard color="white" shadow="sm" padding="md">
                        <Flex justify="between" gap="3" direction={{ initial: 'column', sm: 'row' }} align={{ initial: 'start', sm: 'center' }}>
                          <Flex gap="3" align="start">
                            <Box
                              aria-hidden="true"
                              style={{
                                width: 40, height: 40, borderRadius: radii.full, flexShrink: 0,
                                backgroundColor: colors['surface-cream'], border: borders.default,
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                              }}
                            >
                              <PersonIcon aria-hidden="true" />
                            </Box>
                            <Flex direction="column" gap="1">
                              <GumroadHeading level="title-sm" as="h2">{child.name}</GumroadHeading>
                              {child.needsAttention && (
                                <QuietTag tone="peach">
                                  {child.attentionReasons.includes('more_crises_than_usual')
                                    ? t('p2Share.dashboard.attention.moreCrises')
                                    : t('p2Share.dashboard.attention.newCrises')}
                                </QuietTag>
                              )}
                              <GumroadText level="caption" as="p" style={{ opacity: 0.7 }}>
                                {child.lastViewedAt
                                  ? t('p2Share.dashboard.sinceVisit', {
                                      date: safe(() => formatShortDate(child.lastViewedAt as string, i18n.language), child.lastViewedAt),
                                    })
                                  : t('p2Share.dashboard.sinceWeek')}
                              </GumroadText>
                              <Flex gap="2" wrap="wrap">
                                {changes.length === 0 ? (
                                  <QuietTag>{t('p2Share.dashboard.nothingNew')}</QuietTag>
                                ) : (
                                  changes.map((c) => (
                                    <QuietTag key={c.key} tone={c.key === 'crises' ? 'salmon' : 'mint'}>
                                      {t(`p2Share.dashboard.change.${c.key}`, { count: c.count })}
                                    </QuietTag>
                                  ))
                                )}
                                {child.nextAppointment && (
                                  <QuietTag tone="lavender">
                                    {t('p2Share.dashboard.nextAppointment', {
                                      date: safe(() => formatDateTime(child.nextAppointment!.at, i18n.language), child.nextAppointment.at),
                                      label: child.nextAppointment.label ?? '',
                                    }).trim()}
                                  </QuietTag>
                                )}
                              </Flex>
                            </Flex>
                          </Flex>
                          <GumroadButton variant="primary" size="sm" asChild>
                            <Link
                              to={`/shared/children/${child.childId}`}
                              aria-label={t('p2Share.children.openAria', { name: child.name })}
                              style={{ textDecoration: 'none', minHeight: 44, display: 'inline-flex', alignItems: 'center' }}
                            >
                              {t('p2Share.children.open')}
                            </Link>
                          </GumroadButton>
                        </Flex>
                      </GumroadCard>
                    </li>
                  );
                })}
              </ul>
            </Flex>
          )}
        </>
      )}
    </Box>
  );
}
