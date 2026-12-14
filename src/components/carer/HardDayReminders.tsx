import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Flex } from '@radix-ui/themes';
import GumroadButton from '../design-system/GumroadButton';
import { GumroadText } from '../design-system/GumroadHeading';
import { dismissHardDayReminder, readHardDayReminders } from '../../utils/hardDay';
import { colors, radii, spacing } from '../../theme/tokens';
import type { MomentSlotProps } from '../dashboard/momentSlot';

/** "Anotar detalhes depois": the quiet note on Home that brings you back. */
export default function HardDayReminders({ active = true, onAvailability }: MomentSlotProps) {
  const { t } = useTranslation();
  const [list, setList] = useState(readHardDayReminders);
  const reportRef = useRef(onAvailability);
  reportRef.current = onAvailability;
  useEffect(() => {
    reportRef.current?.(list.length > 0);
  }, [list.length]);
  if (!active || list.length === 0) return null;
  const latest = list[list.length - 1];
  const done = () => {
    dismissHardDayReminder(latest.at);
    setList(readHardDayReminders());
  };
  const to = latest.logId ? `/logs?edit=${encodeURIComponent(latest.logId)}` : '/logs';
  return (
    <section
      data-testid="hard-day-reminder"
      style={{ border: `1px solid ${colors['border-subtle']}`, borderRadius: radii.xl, padding: spacing.md, marginBottom: spacing.lg }}
    >
      <GumroadText level="body-md" as="p" style={{ marginBottom: spacing.sm }}>
        {t('hardDay.reminderText')}
      </GumroadText>
      <Flex gap="2" wrap="wrap">
        <GumroadButton variant="secondary" size="md" asChild>
          <Link to={to} onClick={done} style={{ textDecoration: 'none' }}>{t('hardDay.reminderOpen')}</Link>
        </GumroadButton>
        <button type="button" className="vela-text-action" onClick={done}>
          {t('hardDay.reminderDismiss')}
        </button>
      </Flex>
    </section>
  );
}
