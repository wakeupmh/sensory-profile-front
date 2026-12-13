import React from 'react';
import { useTranslation } from 'react-i18next';
import { colors, fonts } from '../../theme/tokens';
import { VelaMark } from './VelaMark';

/** Waiting, the Vela way: the sail rocks on a small wave instead of a spinner. */
const VelaLoader: React.FC<{ size?: number; text?: string }> = ({ size = 40, text }) => {
  const { t } = useTranslation();
  return (
    <div role="status" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
      <VelaMark size={size} alive />
      {text ? (
        <span style={{ fontFamily: fonts.body, fontSize: 14, color: colors['ink-muted'] }}>{text}</span>
      ) : (
        <span className="sr-only">{t('p2Common.loading')}</span>
      )}
    </div>
  );
};

export default VelaLoader;
