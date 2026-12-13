import React from 'react';
import { Flex } from '@radix-ui/themes';
import { useTranslation } from 'react-i18next';
import { Pencil1Icon, TrashIcon } from '@radix-ui/react-icons';
import { colors, shadows, radii, fonts } from '../../theme/tokens';
import GumroadCard from '../design-system/GumroadCard';
import GumroadHeading from '../design-system/GumroadHeading';
import { GumroadText } from '../design-system/GumroadHeading';
import QuietTag from '../domain/QuietTag';
import type { Therapist } from '../../types/therapy';

interface TherapistCardProps {
  therapist: Therapist;
  onEdit: (therapist: Therapist) => void;
  onDelete: (id: string) => void;
}

const SPECIALTY_COLORS = {
  aba: 'salmon',
  ot: 'cyan',
  fonoaudiologia: 'lavender',
  psicologia: 'yellow',
  fisioterapia: 'mint',
} as const;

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

const TherapistCard: React.FC<TherapistCardProps> = ({ therapist, onEdit, onDelete }) => {
  const { t } = useTranslation();
  return (
    <GumroadCard color="white" className="vela-paper" padding="md" shadow="md">
      <Flex justify="between" align="start">
        <Flex direction="column" gap="1">
          <GumroadHeading level="title-md" style={{ fontFamily: fonts.display }}>
            {therapist.name}
          </GumroadHeading>
          <QuietTag tone={SPECIALTY_COLORS[therapist.specialty]}>
            {t(`p2Therapy.types.${therapist.specialty}.label`)}
          </QuietTag>
          {therapist.phone && (
            <GumroadText level="body-sm" style={{ opacity: 0.7 }}>
              {therapist.phone}
            </GumroadText>
          )}
          {therapist.email && (
            <GumroadText level="body-sm" style={{ opacity: 0.7 }}>
              {therapist.email}
            </GumroadText>
          )}
        </Flex>
        <Flex gap="2">
          <button
            style={iconBtnStyle} className="vela-icon-btn"
            onClick={() => onEdit(therapist)}
            type="button"
            aria-label={t('p2Therapy.card.editAria')}
          >
            <Pencil1Icon />
          </button>
          <button
            style={iconBtnStyle} className="vela-icon-btn quiet-danger"
            onClick={() => onDelete(therapist.id)}
            type="button"
            aria-label={t('p2Therapy.card.removeAria')}
          >
            <TrashIcon />
          </button>
        </Flex>
      </Flex>
    </GumroadCard>
  );
};

export default TherapistCard;
