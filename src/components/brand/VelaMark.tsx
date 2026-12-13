import React from 'react';
import { colors, fonts } from '../../theme/tokens';

/** The sail, its hull and one wave: Vela's mark. Paths shared with the app icon (scripts/brand-icons). */
export const SAIL_MAIN = 'M34 6 L34 40 L54 40 Z';
export const SAIL_JIB = 'M30 14 L30 40 L14 40 Z';
export const HULL = 'M9 44 H55 L49 52 H15 Z';
export const WAVE = 'M2 58 Q10 54 18 58 T34 58 T50 58 T66 58';

interface VelaMarkProps {
  size?: number;
  /** Gently bob, as on water. Off under reduced motion. */
  alive?: boolean;
  title?: string;
}

export const VelaMark: React.FC<VelaMarkProps> = ({ size = 28, alive = false, title }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    role={title ? 'img' : undefined}
    aria-label={title}
    aria-hidden={title ? undefined : true}
    focusable="false"
    style={{ display: 'block', flexShrink: 0, overflow: 'visible' }}
  >
    <g className={alive ? 'vela-bob' : undefined}>
      <path d={SAIL_MAIN} fill={colors.accent} stroke={colors.ink} strokeWidth="3" strokeLinejoin="round" />
      <path d={SAIL_JIB} fill={colors.surface} stroke={colors.ink} strokeWidth="3" strokeLinejoin="round" />
      <path d="M32 4 V45" stroke={colors.ink} strokeWidth="3" strokeLinecap="round" />
      <path d={HULL} fill={colors.ink} />
    </g>
    <path className={alive ? 'vela-wave' : undefined} d={WAVE} fill="none" stroke={colors.accent} strokeWidth="3.5" strokeLinecap="round" />
  </svg>
);

/** Mark + name, for the header, sign-in and anywhere the app introduces itself. */
export const VelaLogo: React.FC<{ size?: number; alive?: boolean; name?: string }> = ({ size = 28, alive, name = 'Vela' }) => (
  <span style={{ display: 'inline-flex', alignItems: 'center', gap: Math.round(size * 0.3) }}>
    <VelaMark size={size} alive={alive} />
    <span style={{ fontFamily: fonts.display, fontSize: Math.round(size * 0.72), fontWeight: 700, letterSpacing: '-0.02em', color: colors.ink, whiteSpace: 'nowrap' }}>
      {name}
    </span>
  </span>
);

export default VelaMark;
