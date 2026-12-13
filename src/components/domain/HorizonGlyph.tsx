import React from 'react';
import { colors } from '../../theme/tokens';

/**
 * A small calm sea with Vela's sail: the mark for "nothing here yet".
 * An empty page is a quiet horizon waiting for the first entry, not an
 * error. Decorative only; the text next to it carries the meaning.
 */
const HorizonGlyph: React.FC<{ size?: number }> = ({ size = 56 }) => (
  <svg width={size} height={size} viewBox="0 0 56 56" aria-hidden="true" focusable="false" style={{ display: 'block', margin: '0 auto' }}>
    <defs>
      <clipPath id="hz-clip">
        <circle cx="28" cy="28" r="27" />
      </clipPath>
    </defs>
    <circle cx="28" cy="28" r="27" fill={colors['accent-soft']} />
    <g clipPath="url(#hz-clip)">
      <circle cx="40" cy="17" r="5" fill={colors['brand-yellow']} />
      <g className="hz-sail">
        <path d="M29 12 L29 33 L40 33 Z" fill={colors.surface} stroke={colors.ink} strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M27 17 L27 33 L18 33 Z" fill={colors.surface} stroke={colors.ink} strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M16 35 H42 L38 40 H20 Z" fill={colors.ink} />
      </g>
      <g className="hz-sea">
        <path d="M0 40 Q4 37 8 40 T16 40 T24 40 T32 40 T40 40 T48 40 T56 40 T64 40 T72 40 V56 H0 Z" fill={colors.accent} />
      </g>
    </g>
    <circle cx="28" cy="28" r="27" fill="none" stroke={colors.ink} strokeWidth="2" />
  </svg>
);

export default HorizonGlyph;
