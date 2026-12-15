import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import QuietCard from '../questionnaire/QuietCard';
import GumroadButton from '../design-system/GumroadButton';
import { GumroadText } from '../design-system/GumroadHeading';

/** Aviso calmo para avaliações de questionários que não são mais suportados. */
const UnavailableInstrumentNotice: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <QuietCard role="status" color="cream" shadow="md" padding="xl">
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', padding: '32px 0' }}>
        <GumroadText level="body-md" as="p" style={{ textAlign: 'center' }}>
          {t('instrumentsNotice.unavailable')}
        </GumroadText>
        <GumroadButton variant="secondary" size="md" onClick={() => navigate('/dashboard')}>
          {t('instrumentsNotice.back')}
        </GumroadButton>
      </div>
    </QuietCard>
  );
};

export default UnavailableInstrumentNotice;
