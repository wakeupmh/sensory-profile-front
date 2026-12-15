import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useDomainResource } from '../../hooks/useDomainResource';
import { logApi } from '../../services/api';
import GumroadButton from '../design-system/GumroadButton';
import GumroadCard from '../design-system/GumroadCard';
import GumroadHeading, { GumroadText } from '../design-system/GumroadHeading';
import { colors, spacing } from '../../theme/tokens';
import { normalizeSupportedLanguage } from '../../i18n';
import type { DailyLog } from '../../types/logs';
import { sleepSummaryText, sleepWindowFrom, summarizeSleep } from './sleep';

interface SleepSummaryCardProps {
  childId: string;
  childName?: string;
}

const touchLink = {
  display: 'inline-flex',
  alignItems: 'center',
  minHeight: '44px',
  color: colors.ink,
  fontWeight: 700,
  textDecoration: 'underline',
} as const;

const isAbort = (err: unknown) => err instanceof DOMException && err.name === 'AbortError';

export default function SleepSummaryCard({ childId, childName }: SleepSummaryCardProps) {
  const { t, i18n } = useTranslation();
  const [status, setStatus] = useState('');

  const { data, loading, error } = useDomainResource<DailyLog[]>(
    async (token, signal) => {
      const page = await logApi.getLogs(
        token,
        { childId, logType: 'sleep', from: sleepWindowFrom(new Date()), limit: 100 },
        signal,
      );
      return page.data;
    },
    [childId],
    { errorMessage: t('diarioExtras.sleep.error') },
  );

  const registerHref = `/logs?new=${encodeURIComponent(childId)}`;
  const summary = data ? summarizeSleep(data, new Date()) : null;

  async function handleCopy() {
    if (!summary) return;
    const body = sleepSummaryText(summary, t);
    const text = childName ? `${childName}\n${body}` : body;

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ text });
        setStatus(t('diarioExtras.sleep.shared'));
        return;
      } catch (err) {
        // Cancelar o compartilhamento não é erro; qualquer outra falha cai no clipboard.
        if (isAbort(err)) return;
      }
    }

    try {
      await navigator.clipboard.writeText(text);
      setStatus(t('diarioExtras.sleep.copied'));
    } catch {
      setStatus(t('diarioExtras.sleep.copyFailed'));
    }
  }

  const locale = normalizeSupportedLanguage(i18n.language);
  const formatNumber = (value: number) => value.toLocaleString(locale, { maximumFractionDigits: 1 });

  return (
    <GumroadCard shadow="sm" padding="md" color="white">
      <GumroadHeading level="title-md" as="h2" style={{ marginBottom: spacing.sm }}>
        {t('diarioExtras.sleep.title')}
      </GumroadHeading>

      {loading && !data && (
        <GumroadText level="body-sm" as="p" color={colors['ink-muted']}>
          {t('diarioExtras.sleep.loading')}
        </GumroadText>
      )}

      {error && (
        <GumroadText level="body-sm" as="p" color={colors['ink-muted']} role="status">
          {error}
        </GumroadText>
      )}

      {summary && summary.nights === 0 && (
        <>
          <GumroadText level="body-sm" as="p" color={colors['ink-muted']} style={{ marginBottom: spacing.sm }}>
            {t('diarioExtras.sleep.empty')}
          </GumroadText>
          <Link to={registerHref} style={touchLink}>
            {t('diarioExtras.sleep.register')}
          </Link>
        </>
      )}

      {summary && summary.nights > 0 && (
        <>
          <GumroadText level="body-md" as="p" color={colors.ink} style={{ fontWeight: 700, marginBottom: spacing.sm }}>
            {t('diarioExtras.sleep.nightsLogged', { count: summary.nights })}
          </GumroadText>

          <ul style={{ listStyle: 'none', padding: 0, margin: `0 0 ${spacing.sm}`, display: 'grid', gap: '4px' }}>
            <li>
              <GumroadText level="body-sm" as="span" color={colors.ink}>
                {t('diarioExtras.sleep.bedtime')} {summary.bedtimeMedian ?? t('diarioExtras.sleep.noTime')}
              </GumroadText>
            </li>
            <li>
              <GumroadText level="body-sm" as="span" color={colors.ink}>
                {t('diarioExtras.sleep.waketime')} {summary.waketimeMedian ?? t('diarioExtras.sleep.noTime')}
              </GumroadText>
            </li>
            <li>
              <GumroadText level="body-sm" as="span" color={colors.ink}>
                {t('diarioExtras.sleep.wakings')}:{' '}
                {summary.avgWakings === null
                  ? t('diarioExtras.sleep.noTime')
                  : `${formatNumber(summary.avgWakings)} ${t('diarioExtras.sleep.wakingsUnit')}`}
              </GumroadText>
            </li>
            <li>
              <GumroadText level="body-sm" as="span" color={colors.ink}>
                {t('diarioExtras.sleep.quality')}:{' '}
                {([3, 2, 1] as const)
                  .map((level) => `${t(`diarioExtras.sleep.quality${level}`)} ${summary.quality[level]}`)
                  .join(' · ')}
              </GumroadText>
            </li>
          </ul>

          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm }}>
            <GumroadButton variant="secondary" size="md" onClick={handleCopy}>
              {t('diarioExtras.sleep.copy')}
            </GumroadButton>
            <Link to={registerHref} style={touchLink}>
              {t('diarioExtras.sleep.register')}
            </Link>
          </div>

          <div aria-live="polite">
            {status && (
              <GumroadText level="body-sm" as="p" color={colors.ink} style={{ marginTop: spacing.sm }}>
                {status}
              </GumroadText>
            )}
          </div>
        </>
      )}
    </GumroadCard>
  );
}
