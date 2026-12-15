import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useDomainResource } from '../../hooks/useDomainResource';
import { logApi } from '../../services/api';
import type { DailyLog } from '../../types/logs';
import GumroadCard from '../design-system/GumroadCard';
import GumroadHeading, { GumroadText } from '../design-system/GumroadHeading';
import { colors, spacing } from '../../theme/tokens';
import { formatDateTime } from '../../utils/date';
import { pendingCrises } from './pendingCrises';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Lembrete discreto no diário: crises anotadas com um toque que ainda não têm
 * o resto do registro. Sem pendências, não aparece nada.
 */
export default function PendingCrisesCard({ childId }: { childId: string }) {
  const { t, i18n } = useTranslation();

  const logs = useDomainResource<DailyLog[]>(
    async (token, signal) => {
      const from = new Date(Date.now() - 7 * DAY_MS).toISOString();
      const page = await logApi.getLogs(token, { childId, logType: 'abc', from, limit: 50 }, signal);
      return page.data ?? [];
    },
    [childId],
  );

  const pending = useMemo(
    () => (logs.data ? pendingCrises(logs.data, Date.now()) : []),
    [logs.data],
  );

  if (logs.loading || logs.error || pending.length === 0) return null;

  return (
    <GumroadCard shadow="sm" padding="md" color="cream" style={{ marginBottom: spacing.xl }}>
      <GumroadHeading level="title-sm" as="h2" style={{ marginBottom: spacing.xxs }}>
        {t('pausa.pending.title')}
      </GumroadHeading>
      <GumroadText level="body-sm" as="p" color={colors.ink} style={{ opacity: 0.7 }}>
        {t('pausa.pending.hint')}
      </GumroadText>
      <ul style={{ listStyle: 'none', padding: 0, margin: `${spacing.xs} 0 0`, display: 'grid', gap: spacing.xxs }}>
        {pending.map((log) => (
          <li key={log.id}>
            <Link
              to={`/crise/completar/${encodeURIComponent(log.id)}`}
              style={{ color: colors.ink, fontWeight: 700, minHeight: '44px', display: 'inline-flex', alignItems: 'center' }}
            >
              {`${t('pausa.pending.crisis')} · ${formatDateTime(log.occurredAt, i18n.language)}`}
            </Link>
          </li>
        ))}
      </ul>
    </GumroadCard>
  );
}
