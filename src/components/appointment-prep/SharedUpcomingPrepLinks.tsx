import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { colors, spacing } from '../../theme/tokens';
import { formatDateTime } from '../../utils/date';

interface RawAppointment {
  id: string;
  occurred_at?: string;
  occurredAt?: string;
  doctor_name?: string | null;
  doctorName?: string | null;
  specialty?: string | null;
}

/** Upcoming appointments for a professional's shared child, each linking to its prep sheet. */
export function upcomingFromShared(medical: unknown, now = Date.now()): Array<{ id: string; occurredAt: string; who: string }> {
  const raw = ((medical as { appointments?: RawAppointment[] } | null)?.appointments ?? []) as RawAppointment[];
  return raw
    .map((a) => ({
      id: a.id,
      occurredAt: String(a.occurredAt ?? a.occurred_at ?? ''),
      who: [a.doctorName ?? a.doctor_name, a.specialty].filter(Boolean).join(' · '),
    }))
    .filter((a) => a.occurredAt && new Date(a.occurredAt).getTime() > now)
    .sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
}

const SharedUpcomingPrepLinks = ({ childId, medical }: { childId: string; medical: unknown }) => {
  const { t, i18n } = useTranslation();
  const upcoming = upcomingFromShared(medical);
  if (upcoming.length === 0) return null;
  return (
    <ul style={{ listStyle: 'none', padding: 0, margin: `0 0 ${spacing.md}` }}>
      {upcoming.map((a) => (
        <li key={a.id}>
          <Link
            to={`/shared/children/${childId}/appointments/${a.id}/prep`}
            style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, fontWeight: 600, color: colors.ink }}
          >
            {t('consultPrep.shared.link', { when: formatDateTime(a.occurredAt, i18n.language), who: a.who })}
          </Link>
        </li>
      ))}
    </ul>
  );
};

export default SharedUpcomingPrepLinks;
