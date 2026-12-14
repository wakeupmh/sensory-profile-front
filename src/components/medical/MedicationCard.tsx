import { formatLocalDate as formatDate } from '../../utils/date';
import React from 'react';
import { Flex } from '@radix-ui/themes';
import { useTranslation } from 'react-i18next';
import { Pencil2Icon, TrashIcon } from '@radix-ui/react-icons';
import { colors, shadows, radii, fonts } from '../../theme/tokens';
import GumroadCard from '../design-system/GumroadCard';
import GumroadHeading from '../design-system/GumroadHeading';
import { GumroadText } from '../design-system/GumroadHeading';
import QuietTag from '../domain/QuietTag';
import GumroadButton from '../design-system/GumroadButton';
import type { Medication, MedicationDose } from '../../types/medical';

interface MedicationCardProps {
  medication: Medication;
  onEdit: (med: Medication) => void;
  onDelete: (id: string) => void;
  /** Última dose nas últimas 24 h, se houver. */
  lastDose?: MedicationDose | null;
  /** Só para medicamentos ativos: anota uma dose dada agora. */
  onGive?: (med: Medication) => void;
  giving?: boolean;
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

/** "14:05", ou "ontem, 22:10" quando a dose foi antes de hoje. */
// eslint-disable-next-line react-refresh/only-export-components
export function doseWhen(iso: string, lang: string, t: (k: string, o?: Record<string, string>) => string, now = new Date()): string {
  const at = new Date(iso);
  const time = at.toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' });
  return at.toDateString() === now.toDateString() ? time : t('p2Medical.meds.dose.yesterday', { time });
}

const MedicationCard: React.FC<MedicationCardProps> = ({ medication, onEdit, onDelete, lastDose, onGive, giving }) => {
  const { t, i18n } = useTranslation();
  const notesPreview = medication.notes
    ? medication.notes.length > 60
      ? medication.notes.slice(0, 60) + '…'
      : medication.notes
    : null;

  return (
    <GumroadCard color="white" className="vela-paper" padding="md" shadow="md">
      <Flex justify="between" align="start">
        <Flex direction="column" gap="1" style={{ flex: 1, minWidth: 0 }}>
          <Flex align="center" gap="2">
            <GumroadHeading level="title-md" style={{ fontFamily: fonts.display }}>
              {medication.name}
            </GumroadHeading>
            <QuietTag tone={medication.active ? 'mint' : 'cream'}>
              {medication.active ? t('p2Medical.meds.active') : t('p2Medical.meds.inactive')}
            </QuietTag>
          </Flex>

          {(medication.dosage || medication.frequency) && (
            <GumroadText level="body-sm" style={{ opacity: 0.8 }}>
              {[medication.dosage, medication.frequency].filter(Boolean).join(' · ')}
            </GumroadText>
          )}

          {(medication.startDate || medication.endDate) && (
            <GumroadText level="body-sm" style={{ opacity: 0.7 }}>
              {medication.startDate ? formatDate(medication.startDate, i18n.language) : '—'}
              {' → '}
              {medication.endDate ? formatDate(medication.endDate, i18n.language) : t('p2Medical.meds.ongoing')}
            </GumroadText>
          )}

          {medication.prescribingDoctor && (
            <GumroadText level="body-sm" style={{ opacity: 0.7 }}>
              {t('p2Medical.doctorPrefix', { name: medication.prescribingDoctor })}
            </GumroadText>
          )}

          {notesPreview && (
            <GumroadText level="body-sm" style={{ opacity: 0.6, fontStyle: 'italic' }}>
              {notesPreview}
            </GumroadText>
          )}
        </Flex>

        <Flex gap="2" style={{ marginLeft: '12px', flexShrink: 0 }}>
          <button
            style={iconBtnStyle} className="vela-icon-btn"
            onClick={() => onEdit(medication)}
            type="button"
            aria-label={t('p2Medical.meds.editAria')}
          >
            <Pencil2Icon />
          </button>
          <button
            style={iconBtnStyle} className="vela-icon-btn quiet-danger"
            onClick={() => onDelete(medication.id)}
            type="button"
            aria-label={t('p2Medical.meds.removeAria')}
          >
            <TrashIcon />
          </button>
        </Flex>
      </Flex>

      {onGive && (
        <Flex align="center" justify="between" gap="3" mt="3" className="med-dose">
          <GumroadText level="body-sm" style={{ opacity: 0.75 }} aria-live="polite">
            {lastDose
              ? t('p2Medical.meds.dose.last', { when: doseWhen(lastDose.givenAt, i18n.language, t) })
              : t('p2Medical.meds.dose.none')}
          </GumroadText>
          <GumroadButton
            variant="secondary"
            size="sm"
            onClick={() => onGive(medication)}
            disabled={giving}
            aria-label={t('p2Medical.meds.dose.giveAria', { name: medication.name })}
          >
            {t('p2Medical.meds.dose.give')}
          </GumroadButton>
        </Flex>
      )}
    </GumroadCard>
  );
};

export default MedicationCard;
