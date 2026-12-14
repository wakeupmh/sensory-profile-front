import React, { useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { colors, fonts, spacing } from '../../theme/tokens';
import GumroadButton from '../design-system/GumroadButton';
import { SKIES, STARS, waveSvg } from '../smart-forms/conversation/SkyVoyage';
import { dayPart, type DayPart } from '../smart-forms/conversation/companion';

export interface HarbourArrivalProps {
  title: string;
  body: string;
  note?: string;
  actionLabel: string;
  onAction: () => void;
  quietAction?: { label: string; onClick: () => void };
  /** For tests; defaults to the caller's own clock. */
  part?: DayPart;
}

/**
 * Arriving after accepting an invite: the boat sails into harbour under the
 * sky of the hour, one sentence says where you are now, one button goes on.
 * Motion comes only from keyframe classes, so reduced motion keeps the scene still.
 */
const HarbourArrival: React.FC<HarbourArrivalProps> = ({ title, body, note, actionLabel, onAction, quietAction, part: forcedPart }) => {
  const { t } = useTranslation();
  const part = useMemo(() => forcedPart ?? dayPart(new Date()), [forcedPart]);
  const sky = SKIES[part];
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <section aria-labelledby="harbour-arrival-title" data-testid="harbour-arrival" data-daypart={part} className="sky-rise" style={{ borderRadius: 24, overflow: 'hidden', background: colors.surface }}>
      <div aria-hidden="true" style={{ position: 'relative', height: 160, background: sky.sky }}>
        {part === 'night' &&
          STARS.map(([x, y], i) => (
            <span key={i} className="vs-star" style={{ position: 'absolute', left: `${x}%`, top: `${y}%`, width: 3, height: 3, borderRadius: '50%', background: '#FFF', animationDelay: `${(i % 5) * 0.6}s` }} />
          ))}
        <span style={{ position: 'absolute', left: '14%', top: 26, width: 28, height: 28, borderRadius: '50%', background: sky.sun, boxShadow: `0 0 0 9px ${sky.glow}, 0 0 32px 12px ${sky.glow}` }} />
        <svg width="60" height="112" viewBox="0 0 70 130" style={{ position: 'absolute', right: '6%', bottom: 20 }}>
          <path className="arrive-beam" d="M35 22 L70 6 L70 38 Z" fill="rgba(255,240,170,0.5)" />
          <rect x="27" y="14" width="16" height="14" rx="2" fill="#FFE27A" stroke="#0A0A1A" strokeWidth="2" />
          <path d="M24 14 L35 4 L46 14 Z" fill="#FF7A59" stroke="#0A0A1A" strokeWidth="2" strokeLinejoin="round" />
          <path d="M26 28 H44 L48 112 H22 Z" fill="#FFFFFF" stroke="#0A0A1A" strokeWidth="2" strokeLinejoin="round" />
          <rect x="6" y="110" width="64" height="10" fill="#6B4E3D" stroke="#0A0A1A" strokeWidth="2" />
        </svg>
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 28, background: sky.sea }}>
          <div className="vs-wave" style={{ position: 'absolute', left: 0, right: 0, top: -7, height: 8, backgroundImage: waveSvg(sky.sea), backgroundRepeat: 'repeat-x' }} />
        </div>
        <span className="arrive-boat" style={{ position: 'absolute', left: '56%', bottom: 14, width: 40, height: 42 }}>
          <span className="vs-boat" style={{ display: 'block' }}>
            <svg width="40" height="42" viewBox="0 0 32 34">
              <path d="M17 2 L17 24 L29 24 Z" fill="#FFFFFF" />
              <path d="M15 7 L15 24 L5 24 Z" fill="#FFFFFF" opacity="0.85" />
              <path d="M16 1 V26" stroke="#0A0A1A" strokeWidth="1.5" />
              <path d="M3 26 H30 L26 32 H7 Z" fill="#0A0A1A" />
            </svg>
          </span>
        </span>
      </div>
      <div style={{ padding: spacing.lg, display: 'grid', gap: spacing.sm, textAlign: 'center' }}>
        <p className="sky-line" style={{ margin: 0, fontSize: 13, letterSpacing: '0.04em', color: colors['ink-muted'] }}>
          {t('velaArrival.eyebrow')}
        </p>
        <h2 id="harbour-arrival-title" ref={headingRef} tabIndex={-1} className="sky-line" style={{ margin: 0, fontFamily: fonts.display, fontSize: 26, fontWeight: 700, outline: 'none' }}>
          {title}
        </h2>
        <p className="sky-line" style={{ margin: 0, fontSize: 17, lineHeight: 1.5, color: colors.ink, animationDelay: '120ms' }}>
          {body}
        </p>
        {note && <p style={{ margin: 0, fontSize: 14, color: colors['ink-muted'] }}>{note}</p>}
        <div style={{ display: 'grid', gap: spacing.xs, marginTop: spacing.sm }}>
          <GumroadButton variant="primary" onClick={onAction} style={{ width: '100%', minHeight: 52 }}>
            {actionLabel}
          </GumroadButton>
          {quietAction && (
            <button type="button" className="vela-text-action" onClick={quietAction.onClick}>
              {quietAction.label}
            </button>
          )}
        </div>
      </div>
    </section>
  );
};

export default HarbourArrival;
