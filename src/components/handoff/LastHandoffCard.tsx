import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuthContext } from '../../context/AuthContext';
import { handoffApi } from '../../services/api';
import type { ChildData } from '../../services/api';
import type { CareHandoff } from '../../types/handoff';
import GumroadCard from '../design-system/GumroadCard';
import { GumroadText } from '../design-system/GumroadHeading';
import { colors, radii, spacing } from '../../theme/tokens';
import { handoffItemText, relativeTime } from './handoffText';
import type { MomentSlotProps } from '../dashboard/momentSlot';

const SHOWN_ITEMS = 3;
/** Um turno só é "o último" por umas horas: depois disso o cartão sai da Home. */
export const HANDOFF_WINDOW_MS = 12 * 60 * 60 * 1000;

/**
 * Home: o último turno passado para esta criança. Quem chega vê o que ficou
 * anotado e o recado sem precisar perguntar. Sem turno, não aparece nada.
 */
export default function LastHandoffCard({ child, active = true, onAvailability }: { child: ChildData } & MomentSlotProps) {
  const { t, i18n } = useTranslation();
  const { getToken } = useAuthContext();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const [handoff, setHandoff] = useState<CareHandoff | null>(null);
  const [settled, setSettled] = useState(false);
  const reportRef = useRef(onAvailability);
  reportRef.current = onAvailability;

  useEffect(() => {
    const ctrl = new AbortController();
    (async () => {
      try {
        const token = await getTokenRef.current();
        const [latest] = await handoffApi.list(token, child.id, 1, ctrl.signal);
        if (ctrl.signal.aborted) return;
        const recent = latest && Date.now() - new Date(latest.createdAt).getTime() <= HANDOFF_WINDOW_MS;
        setHandoff(recent ? latest : null);
        setSettled(true);
      } catch {
        // O turno é opcional na Home: uma falha só o esconde.
        if (!ctrl.signal.aborted) {
          setHandoff(null);
          setSettled(true);
        }
      }
    })();
    return () => ctrl.abort();
  }, [child.id]);

  useEffect(() => {
    if (settled) reportRef.current?.(handoff !== null);
  }, [settled, handoff]);

  if (!active || !handoff) return null;

  const items = handoff.summary.items;
  const shown = items.slice(0, SHOWN_ITEMS);
  const hidden = items.length - shown.length;

  return (
    <section aria-label={t('handoff.last.title')} data-testid="last-handoff" style={{ marginBottom: spacing.xl }}>
      <GumroadCard color="white" shadow="none" padding="md" style={{ border: `1px solid ${colors['border-subtle']}`, borderRadius: radii.xl }}>
        <GumroadText level="caption-uppercase" as="p" color={colors['ink-muted']} style={{ margin: 0 }}>
          {t('handoff.last.title')} · {relativeTime(handoff.createdAt, new Date(), i18n.language)}
        </GumroadText>
        {handoff.authorName && (
          <GumroadText level="body-sm" as="p" color={colors['ink-muted']} style={{ margin: `${spacing.xs} 0 0` }}>
            {t('handoff.last.by', { name: handoff.authorName })}
          </GumroadText>
        )}
        {shown.length === 0 && !handoff.note && (
          <GumroadText level="body-sm" as="p" color={colors['ink-muted']} style={{ margin: `${spacing.sm} 0 0` }}>
            {t('handoff.last.empty')}
          </GumroadText>
        )}
        {shown.length > 0 && (
          <ul style={{ listStyle: 'none', padding: 0, margin: `${spacing.sm} 0 0`, display: 'grid', gap: 4 }}>
            {shown.map((item, i) => (
              <li key={`${item.key}-${i}`} style={{ color: colors.ink, fontSize: 15, lineHeight: 1.45 }}>
                {handoffItemText(item, t)}
              </li>
            ))}
          </ul>
        )}
        {hidden > 0 && (
          <GumroadText level="body-sm" as="p" color={colors['ink-muted']} style={{ margin: `${spacing.xs} 0 0` }}>
            {t('handoff.last.more', { count: hidden })}
          </GumroadText>
        )}
        {handoff.note && (
          <p style={{ margin: `${spacing.sm} 0 0`, color: colors.ink, fontSize: 15, lineHeight: 1.45 }}>
            <strong>{t('handoff.last.note')}:</strong> {handoff.note}
          </p>
        )}
        <Link
          to={`/children/${encodeURIComponent(child.id)}/turno`}
          style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, color: colors.ink, fontWeight: 600 }}
        >
          {t('handoff.last.seeAll')}
        </Link>
      </GumroadCard>
    </section>
  );
}
