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

const SHOWN_ITEMS = 3;

/**
 * Home: o último turno passado para esta criança. Quem chega vê o que ficou
 * anotado e o recado sem precisar perguntar. Sem turno, não aparece nada.
 */
export default function LastHandoffCard({ child }: { child: ChildData }) {
  const { t, i18n } = useTranslation();
  const { getToken } = useAuthContext();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const [handoff, setHandoff] = useState<CareHandoff | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    (async () => {
      try {
        const token = await getTokenRef.current();
        const [latest] = await handoffApi.list(token, child.id, 1, ctrl.signal);
        if (!ctrl.signal.aborted) setHandoff(latest ?? null);
      } catch {
        // O turno é opcional na Home: uma falha só o esconde.
        if (!ctrl.signal.aborted) setHandoff(null);
      }
    })();
    return () => ctrl.abort();
  }, [child.id]);

  if (!handoff) return null;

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
