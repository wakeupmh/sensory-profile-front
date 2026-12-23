import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Flex } from '@radix-ui/themes';
import { useAuthContext } from '../../context/AuthContext';
import { appointmentApi } from '../../services/api';
import type { MedicalAppointmentSummary } from '../../types/medical';
import type { MomentSlotProps } from '../dashboard/momentSlot';
import GumroadCard from '../design-system/GumroadCard';
import { GumroadText } from '../design-system/GumroadHeading';
import { colors, radii, spacing } from '../../theme/tokens';
import { formatDateTime } from '../../utils/date';

export const PREP_WINDOW_DAYS = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Home nudge: an appointment within the next 3 days → "Preparar consulta". */
const UpcomingConsultPrompt = ({ childNames = {}, active = true, onAvailability }: { childNames?: Record<string, string> } & MomentSlotProps) => {
  const { t, i18n } = useTranslation();
  const { getToken } = useAuthContext();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const reportRef = useRef(onAvailability);
  reportRef.current = onAvailability;
  const [upcoming, setUpcoming] = useState<MedicalAppointmentSummary[]>([]);

  useEffect(() => {
    const ctrl = new AbortController();
    (async () => {
      try {
        const now = Date.now();
        const token = await getTokenRef.current();
        const page = await appointmentApi.list(
          token,
          { from: new Date(now).toISOString(), to: new Date(now + PREP_WINDOW_DAYS * DAY_MS).toISOString(), limit: 5 },
          ctrl.signal,
        );
        if (!ctrl.signal.aborted) {
          setUpcoming([...page.data].sort((a, b) => a.occurredAt.localeCompare(b.occurredAt)));
          reportRef.current?.(page.data.length > 0);
        }
      } catch {
        // A nudge is optional: a failure just hides it.
        if (!ctrl.signal.aborted) reportRef.current?.(false);
      }
    })();
    return () => ctrl.abort();
  }, []);

  if (!active || upcoming.length === 0) return null;

  return (
    <Flex direction="column" gap="2" style={{ marginBottom: spacing.lg }}>
      {upcoming.map((a) => {
        const who = [a.doctorName, a.specialty].filter(Boolean).join(' · ');
        const child = childNames[a.childId];
        return (
          <GumroadCard
            key={a.id}
            color="white"
            shadow="none"
            padding="md"
            style={{ border: `1px solid ${colors['border-subtle']}`, borderRadius: radii.xl }}
          >
            <Flex justify="between" align="center" gap="3" wrap="wrap">
              <GumroadText level="body-md" as="p" style={{ margin: 0 }}>
                {t('consultPrep.home.upcoming', {
                  when: formatDateTime(a.occurredAt, i18n.language),
                  who: who || t('consultPrep.home.appointment'),
                })}
                {child && ` — ${child}`}
              </GumroadText>
              <Link
                to={`/medical/appointments/${a.id}/prep`}
                style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, fontWeight: 600, color: colors.ink }}
              >
                {t('consultPrep.cta')} →
              </Link>
            </Flex>
          </GumroadCard>
        );
      })}
    </Flex>
  );
};

export default UpcomingConsultPrompt;
