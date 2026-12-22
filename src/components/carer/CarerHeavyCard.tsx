import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Flex } from '@radix-ui/themes';
import GumroadButton from '../design-system/GumroadButton';
import { GumroadText } from '../design-system/GumroadHeading';
import { useAuthContext } from '../../context/AuthContext';
import { carerApi } from '../../services/api/carer';
import type { MomentSlotProps } from '../dashboard/momentSlot';
import { useCalmMode } from '../calm/useCalmMode';
import { isHeavyCardSnoozed, isHeavyStretch, snoozeHeavyCard } from './carerPattern';
import { colors, radii, spacing } from '../../theme/tokens';

/**
 * "Cuidar de quem cuida" on Home: gentle, never red. Shown only when the
 * carer's recent check-ins have been heavy, and not while calm mode is on.
 */
export default function CarerHeavyCard({ childId, active = true, onAvailability }: { childId?: string } & MomentSlotProps) {
  const { t } = useTranslation();
  const { getToken } = useAuthContext();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const { active: calm, turnOn } = useCalmMode();
  const reportRef = useRef(onAvailability);
  reportRef.current = onAvailability;
  const [heavy, setHeavy] = useState(false);
  const [snoozed, setSnoozed] = useState(() => isHeavyCardSnoozed(new Date()));

  useEffect(() => {
    if (snoozed) {
      reportRef.current?.(false);
      return;
    }
    let alive = true;
    (async () => {
      try {
        const { entries } = await carerApi.list(await getTokenRef.current());
        if (!alive) return;
        const now = isHeavyStretch(entries, new Date());
        setHeavy(now);
        reportRef.current?.(now);
      } catch {
        /* optional card: on any error, simply don't show it */
        if (alive) reportRef.current?.(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [snoozed]);

  if (!active || !heavy || snoozed || calm) return null;

  const later = () => {
    snoozeHeavyCard(new Date());
    setSnoozed(true);
  };

  return (
    <section
      aria-label={t('calm.heavy.title')}
      data-testid="carer-heavy"
      style={{
        border: `1px solid ${colors['border-subtle']}`,
        borderRadius: radii.xl,
        padding: spacing.md,
        marginBottom: spacing.lg,
        background: colors['surface-cream'],
      }}
    >
      <GumroadText level="body-md" as="p" style={{ fontWeight: 600, marginBottom: spacing.xs }}>
        {t('calm.heavy.title')}
      </GumroadText>
      <GumroadText level="body-sm" as="p" style={{ marginBottom: spacing.sm }}>
        {t('calm.heavy.body')}
      </GumroadText>
      <Flex gap="2" wrap="wrap">
        <GumroadButton variant="primary" size="sm" onClick={turnOn}>
          {t('calm.heavy.simplify')}
        </GumroadButton>
        <GumroadButton variant="secondary" size="sm" asChild>
          <Link to={childId ? `/children/${encodeURIComponent(childId)}/turno` : '/children'} style={{ textDecoration: 'none' }}>
            {t('calm.heavy.askSomeone')}
          </Link>
        </GumroadButton>
        <button type="button" className="vela-text-action" onClick={later}>
          {t('calm.heavy.later')}
        </button>
      </Flex>
    </section>
  );
}
