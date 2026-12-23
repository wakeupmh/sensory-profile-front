import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Flex } from '@radix-ui/themes';
import type { ChildData } from '../../services/api';
import { isDayClosed } from '../../services/closeDay';
import { useNightTone } from '../../hooks/useNightTone';
import type { MomentSlotProps } from '../dashboard/momentSlot';
import GumroadButton from '../design-system/GumroadButton';
import GumroadCard from '../design-system/GumroadCard';
import { GumroadText } from '../design-system/GumroadHeading';
import { colors, radii, spacing } from '../../theme/tokens';

const MAX_CARDS = 3;

/** Home, só no modo noite: um convite quieto por criança que ainda não teve o dia fechado. */
export default function CloseDayCard({ childrenList, active = true, onAvailability }: { childrenList: ChildData[] } & MomentSlotProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { isNight } = useNightTone();
  const pending = isNight ? childrenList.filter((c) => !isDayClosed(c.id)).slice(0, MAX_CARDS) : [];
  const has = pending.length > 0;
  const reportRef = useRef(onAvailability);
  reportRef.current = onAvailability;
  useEffect(() => reportRef.current?.(has), [has]);
  if (!active || !has) return null;

  return (
    <Flex direction="column" gap="3" mb="5" data-testid="closeday-cards">
      {pending.map((child) => (
        <GumroadCard
          key={child.id}
          color="white"
          shadow="none"
          padding="md"
          style={{ border: `1px solid ${colors['border-subtle']}`, borderRadius: radii.xl }}
        >
          <GumroadText level="body-md" as="p" color={colors.ink} style={{ margin: 0 }}>
            {t('closeday.card.ask', { name: child.name.trim().split(/\s+/)[0] || child.name })}
          </GumroadText>
          <GumroadButton
            type="button"
            variant="secondary"
            size="md"
            style={{ marginTop: spacing.sm }}
            onClick={() => navigate(`/children/${encodeURIComponent(child.id)}/fechar-o-dia`)}
          >
            {t('closeday.card.button')}
          </GumroadButton>
        </GumroadCard>
      ))}
    </Flex>
  );
}
