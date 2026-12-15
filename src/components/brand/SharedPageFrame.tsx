import React from 'react';
import { useTranslation } from 'react-i18next';
import { colors, fonts } from '../../theme/tokens';
import { VelaLogo } from './VelaMark';
import { SKIES, waveSvg } from '../smart-forms/conversation/SkyVoyage';
import { dayPart } from '../smart-forms/conversation/companion';

interface SharedPageFrameProps {
  /** Page title, rendered as the page's h1 inside the sky band. Omit for states without a title. */
  title?: React.ReactNode;
  /** A quiet line under the title (read-only note, dates). */
  subtitle?: React.ReactNode;
  /** Quiet secondary actions, top right of the band (e.g. back). */
  actions?: React.ReactNode;
  maxWidth?: number;
  children: React.ReactNode;
}

/**
 * What a therapist or school sees when opening a shared link: one calm sky band
 * with the Vela logo and the title, content on clean paper, a quiet footer.
 */
const SharedPageFrame: React.FC<SharedPageFrameProps> = ({ title, subtitle, actions, maxWidth = 960, children }) => {
  const { t } = useTranslation();
  const part = dayPart(new Date());
  const sky = SKIES[part];
  const skyInk = part === 'dusk' || part === 'night' ? '#FFFFFF' : '#0A0A1A';

  return (
    <div className="vela-shared vela-page" data-testid="shared-page-frame">
      <header className="vela-shared-sky" style={{ background: sky.sky, color: skyInk }}>
        <div style={{ maxWidth, margin: '0 auto', padding: '20px 20px 36px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <span
              className="vela-shared-logo"
              style={{
                background: 'rgba(255,255,255,0.85)',
                borderRadius: 999,
                padding: '4px 12px 4px 8px',
                '--color-ink': '#0A0A1A',
                '--color-card-surface': '#FFFFFF',
              } as React.CSSProperties}
            >
              <VelaLogo size={24} />
            </span>
            {actions && <div className="vela-shared-actions" style={{ display: 'flex', gap: 8 }}>{actions}</div>}
          </div>
          {title && (
            <h1 style={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 'clamp(1.5rem, 3vw, 2rem)', letterSpacing: '-0.02em', margin: '28px 0 4px', color: 'inherit' }}>
              {title}
            </h1>
          )}
          {subtitle && <p style={{ margin: 0, fontSize: 14, opacity: 0.85 }}>{subtitle}</p>}
        </div>
        <div aria-hidden="true" className="vela-shared-sea" style={{ position: 'relative', height: 10, background: sky.sea }}>
          <div className="vs-wave" style={{ position: 'absolute', left: 0, right: 0, top: -7, height: 8, backgroundImage: waveSvg(sky.sea), backgroundRepeat: 'repeat-x' }} />
        </div>
      </header>

      <main style={{ maxWidth, margin: '0 auto', padding: '32px 20px 48px' }}>
        <div className="vela-shared-paper" style={{ background: colors.surface, border: '1px solid var(--color-border-subtle, rgba(10,10,26,0.08))', borderRadius: 16, padding: 'clamp(20px, 4vw, 40px)' }}>
          {children}
        </div>
      </main>

      <footer style={{ textAlign: 'center', padding: '0 20px 40px', fontSize: 13, color: colors['ink-muted'], fontFamily: fonts.body }}>
        {t('velaShared.footer')}
      </footer>
    </div>
  );
};

/** A calm, centered state (loading, invalid link) inside the paper. */
export const SharedState: React.FC<{ role?: string; children: React.ReactNode }> = ({ role, children }) => (
  <div role={role} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, padding: '48px 0', textAlign: 'center' }}>
    {children}
  </div>
);

export default SharedPageFrame;
