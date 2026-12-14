import { formatLocalDate as formatDate, formatDateTime } from '../../utils/date';
import React from 'react';
import { Link } from 'react-router-dom';
import { Flex } from '@radix-ui/themes';
import { useTranslation } from 'react-i18next';
import { CalendarIcon, Pencil2Icon, TrashIcon } from '@radix-ui/react-icons';
import { colors, shadows, radii, fonts } from '../../theme/tokens';
import GumroadCard from '../design-system/GumroadCard';
import GumroadHeading from '../design-system/GumroadHeading';
import { GumroadText } from '../design-system/GumroadHeading';
import QuietTag from '../domain/QuietTag';
import type { MedicalAppointmentSummary } from '../../types/medical';
import { downloadICS, generateICS } from '../../utils/ics';

/** Builds the calendar entry for an appointment: its time, place, and a nudge an hour before. */
export function appointmentICS(
  appointment: MedicalAppointmentSummary,
  labels: { title: string; description?: string },
): string {
  const start = new Date(appointment.occurredAt);
  return generateICS({
    uid: `appointment-${appointment.id}`,
    title: labels.title,
    description: labels.description,
    date: start,
    start,
    durationMinutes: 60,
    location: appointment.clinicName ?? undefined,
    alarmMinutesBefore: 60,
  });
}

interface AppointmentCardProps {
  appointment: MedicalAppointmentSummary;
  onEdit: (a: MedicalAppointmentSummary) => void;
  onDelete: (id: string) => void;
  /** Mostrado só em consultas que já passaram: abre "Anotar o que o médico disse". */
  onAfterVisit?: (a: MedicalAppointmentSummary) => void;
}

const iconBtnStyle: React.CSSProperties = {
  width: '32px',
  height: '32px',
  border: `2px solid ${colors.ink}`,
  borderRadius: radii.md,
  backgroundColor: colors.canvas,
  boxShadow: shadows['card-sm'],
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: 0,
};

const AppointmentCard: React.FC<AppointmentCardProps> = ({ appointment, onEdit, onDelete, onAfterVisit }) => {
  const { t, i18n } = useTranslation();
  const isPast = new Date(appointment.occurredAt).getTime() <= Date.now();
  const summaryPreview = appointment.summary
    ? appointment.summary.length > 80
      ? appointment.summary.slice(0, 80) + '…'
      : appointment.summary
    : null;

  return (
    <GumroadCard color="white" className="vela-paper" padding="md" shadow="md">
      <Flex justify="between" align="start">
        <Flex direction="column" gap="1" style={{ flex: 1, minWidth: 0 }}>
          <GumroadHeading level="title-md" style={{ fontFamily: fonts.display }}>
            {formatDateTime(appointment.occurredAt, i18n.language)}
          </GumroadHeading>

          {(appointment.doctorName || appointment.specialty) && (
            <Flex align="center" gap="2" style={{ flexWrap: 'wrap' }}>
              {appointment.doctorName && (
                <GumroadText level="body-sm" style={{ fontWeight: 600 }}>
                  {t('p2Medical.doctorPrefix', { name: appointment.doctorName })}
                </GumroadText>
              )}
              {appointment.specialty && (
                <QuietTag tone="cyan">{appointment.specialty}</QuietTag>
              )}
            </Flex>
          )}

          {appointment.clinicName && (
            <GumroadText level="body-sm" style={{ opacity: 0.7 }}>
              {appointment.clinicName}
            </GumroadText>
          )}

          {summaryPreview && (
            <GumroadText level="body-sm" style={{ opacity: 0.6, fontStyle: 'italic' }}>
              {summaryPreview}
            </GumroadText>
          )}

          {new Date(appointment.occurredAt).getTime() > Date.now() && (
            <Flex direction="column" align="start">
              <Link
                to={`/medical/appointments/${appointment.id}/prep`}
                style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, fontWeight: 600, color: colors.ink }}
              >
                {t('consultPrep.cta')} →
              </Link>
              <button
                type="button"
                className="vela-text-action"
                style={{ minHeight: 44, paddingLeft: 0 }}
                onClick={() => {
                  const who = appointment.doctorName ? t('p2Medical.doctorPrefix', { name: appointment.doctorName }) : '';
                  const title = [t('p2Medical.appts.calendarTitle'), appointment.specialty, who].filter(Boolean).join(' · ');
                  downloadICS(
                    t('p2Medical.appts.calendarFile', { id: appointment.id }),
                    appointmentICS(appointment, { title, description: appointment.summary ?? undefined }),
                  );
                }}
              >
                <CalendarIcon aria-hidden />
                {t('p2Medical.appts.addToCalendar')}
              </button>
            </Flex>
          )}

          {isPast && onAfterVisit && (
            <button
              type="button"
              className="vela-text-action"
              style={{ minHeight: 44, paddingLeft: 0, fontWeight: 600, textAlign: 'left' }}
              onClick={() => onAfterVisit(appointment)}
            >
              {t('afterVisit.open')}
            </button>
          )}

          {appointment.followUpDate && (
            <GumroadText level="body-sm" style={{ color: colors['brand-cyan'], fontWeight: 600 }}>
              {t('p2Medical.appts.followUp', { date: formatDate(appointment.followUpDate, i18n.language) })}
            </GumroadText>
          )}
        </Flex>

        <Flex gap="2" style={{ marginLeft: '12px', flexShrink: 0 }}>
          <button
            style={iconBtnStyle} className="vela-icon-btn"
            onClick={() => onEdit(appointment)}
            type="button"
            aria-label={t('p2Medical.appts.editAria')}
          >
            <Pencil2Icon />
          </button>
          <button
            style={iconBtnStyle} className="vela-icon-btn quiet-danger"
            onClick={() => onDelete(appointment.id)}
            type="button"
            aria-label={t('p2Medical.appts.removeAria')}
          >
            <TrashIcon />
          </button>
        </Flex>
      </Flex>
    </GumroadCard>
  );
};

export default AppointmentCard;
