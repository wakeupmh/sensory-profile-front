import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SKIES, waveSvg } from '../smart-forms/conversation/SkyVoyage';
import { dayPart } from '../smart-forms/conversation/companion';
import { VelaLogo } from '../brand/VelaMark';
import { fonts } from '../../theme/tokens';

interface ReportSkyBandProps {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
}

/** Calm header band for printable reports: the caregiver's sky above, flattened to white on paper. */
const ReportSkyBand: React.FC<ReportSkyBandProps> = ({ title, subtitle, actions }) => {
  const { t } = useTranslation();
  const [part] = useState(() => dayPart(new Date()));
  const sky = SKIES[part];
  const isDarkSky = part === 'dusk' || part === 'night';
  const ink = isDarkSky ? '#FFFFFF' : '#0A0A1A';
  return (
    <header
      className="vela-report-band"
      style={{
        background: sky.sky,
        color: ink,
        '--color-ink': ink,
        '--color-card-surface': isDarkSky ? '#171A21' : '#FFFFFF',
      } as React.CSSProperties}
    >
      <div className="vela-report-wordmark" aria-label={t('velaReport.wordmark')}>
        <VelaLogo size={20} />
      </div>
      <div className="vela-report-band-row">
        <div style={{ flex: '1 1 240px', minWidth: 0 }}>
          <h1 className="vela-report-title" style={{ fontFamily: fonts.display }}>{title}</h1>
          {subtitle && <p className="vela-report-subtitle">{subtitle}</p>}
        </div>
        {actions && <div className="vela-report-actions screen-only">{actions}</div>}
      </div>
      <div aria-hidden="true" className="vela-report-sea" style={{ background: sky.sea }}>
        <div className="vs-wave" style={{ position: 'absolute', left: 0, right: 0, top: -7, height: 8, backgroundImage: waveSvg(sky.sea), backgroundRepeat: 'repeat-x' }} />
      </div>
    </header>
  );
};

export default ReportSkyBand;
