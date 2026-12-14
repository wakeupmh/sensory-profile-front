import React, { useEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { colors, fonts, radii, spacing } from '../../../theme/tokens';
import GumroadButton from '../../design-system/GumroadButton';
import { SKIES, STARS, waveSvg } from './SkyVoyage';
import { dayPart } from './companion';

interface ArrivalSceneProps {
  childName: string;
  onPrint: () => void;
  onReview: () => void;
}

/**
 * The end of the voyage: the boat sails into harbour under the same sky the
 * form started in, the lighthouse blinks, and the guide says thank you.
 * One clear next step (print or keep), two quiet ones.
 */
const ArrivalScene: React.FC<ArrivalSceneProps> = ({ childName, onPrint, onReview }) => {
  const { t } = useTranslation();
  const part = useMemo(() => dayPart(new Date()), []);
  const sky = SKIES[part];
  const dark = part === 'dusk' || part === 'night';
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <section aria-labelledby="arrival-title" className="sky-rise" style={{ borderRadius: '24px', overflow: 'hidden', border: `2px solid ${colors.ink}`, background: colors.surface }}>
      <div aria-hidden="true" style={{ position: 'relative', height: 190, background: sky.sky }}>
        {part === 'night' &&
          STARS.map(([x, y], i) => (
            <span key={i} className="vs-star" style={{ position: 'absolute', left: `${x}%`, top: `${y}%`, width: 3, height: 3, borderRadius: '50%', background: '#FFF', animationDelay: `${(i % 5) * 0.6}s` }} />
          ))}
        <span style={{ position: 'absolute', left: '14%', top: 30, width: 30, height: 30, borderRadius: '50%', background: sky.sun, boxShadow: `0 0 0 9px ${sky.glow}, 0 0 32px 12px ${sky.glow}` }} />
        {/* lighthouse on the pier */}
        <svg width="70" height="130" viewBox="0 0 70 130" style={{ position: 'absolute', right: '6%', bottom: 22 }}>
          <path className="arrive-beam" d="M35 22 L70 6 L70 38 Z" fill={dark ? 'rgba(255,240,170,0.55)' : 'rgba(255,240,170,0.35)'} />
          <rect x="27" y="14" width="16" height="14" rx="2" fill="#FFE27A" stroke="#0A0A1A" strokeWidth="2" />
          <path d="M24 14 L35 4 L46 14 Z" fill="#FF7A59" stroke="#0A0A1A" strokeWidth="2" strokeLinejoin="round" />
          <path d="M26 28 H44 L48 112 H22 Z" fill="#FFFFFF" stroke="#0A0A1A" strokeWidth="2" strokeLinejoin="round" />
          <path d="M25 52 H45 L46 66 H24 Z M23 84 H47 L48 98 H22 Z" fill="#FF7A59" />
          <rect x="6" y="110" width="64" height="10" fill="#6B4E3D" stroke="#0A0A1A" strokeWidth="2" />
        </svg>
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 30, background: sky.sea }}>
          <div className="vs-wave" style={{ position: 'absolute', left: 0, right: 0, top: -7, height: 8, backgroundImage: waveSvg(sky.sea), backgroundRepeat: 'repeat-x' }} />
          <div className="vs-wave vs-wave--back" style={{ position: 'absolute', left: 0, right: 0, top: 8, height: 8, backgroundImage: waveSvg(sky.wave), backgroundRepeat: 'repeat-x', opacity: 0.7 }} />
        </div>
        {/* the boat comes home */}
        <span className="arrive-boat" style={{ position: 'absolute', left: '58%', bottom: 16, width: 44, height: 46 }}>
          <span className="vs-boat" style={{ display: 'block' }}>
            <svg width="44" height="46" viewBox="0 0 32 34">
              <path d="M17 2 L17 24 L29 24 Z" fill="#FFFFFF" />
              <path d="M15 7 L15 24 L5 24 Z" fill="#FFFFFF" opacity="0.85" />
              <path d="M16 1 V26" stroke="#0A0A1A" strokeWidth="1.5" />
              <path d="M3 26 H30 L26 32 H7 Z" fill="#0A0A1A" />
            </svg>
          </span>
        </span>
      </div>
      <div style={{ padding: spacing.lg, display: 'grid', gap: spacing.sm, textAlign: 'center' }}>
        <h2
          id="arrival-title"
          ref={headingRef}
          tabIndex={-1}
          className="sky-line"
          style={{ margin: 0, fontFamily: fonts.display, fontSize: '28px', fontWeight: 700, outline: 'none' }}
        >
          {t('smartForms.arrival.title')}
        </h2>
        <p className="sky-line" style={{ margin: 0, fontSize: '17px', lineHeight: 1.5, color: colors.ink, animationDelay: '120ms' }}>
          {t('smartForms.arrival.body', { child: childName })}
        </p>
        <div style={{ display: 'grid', gap: spacing.xs, marginTop: spacing.sm }}>
          <GumroadButton variant="primary" onClick={onPrint} style={{ width: '100%', minHeight: '52px' }}>
            {t('smartForms.arrival.print')}
          </GumroadButton>
          <div style={{ display: 'flex', justifyContent: 'center', gap: spacing.md, flexWrap: 'wrap' }}>
            <button type="button" className="vela-text-action" onClick={onReview}>
              {t('smartForms.arrival.review')}
            </button>
            <Link to="/dashboard" className="vela-text-action" style={{ borderRadius: radii.sm }}>
              {t('smartForms.arrival.home')}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ArrivalScene;
