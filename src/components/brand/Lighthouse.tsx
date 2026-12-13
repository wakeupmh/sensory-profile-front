import React from 'react';
import { colors } from '../../theme/tokens';

/**
 * A small lighthouse on a rock, its light turning: Vela's mark for
 * "something went wrong" and "lost the way". Calm, not alarming.
 */
const Lighthouse: React.FC<{ size?: number }> = ({ size = 72 }) => (
  <svg width={size} height={size} viewBox="0 0 72 72" aria-hidden="true" focusable="false" style={{ display: 'block', overflow: 'visible' }}>
    <path className="lh-beam" d="M36 17 L70 6 L70 30 Z" fill="#FFE27A" opacity="0.7" />
    <path className="lh-beam lh-beam--back" d="M36 17 L2 6 L2 30 Z" fill="#FFE27A" opacity="0.45" />
    <rect x="29" y="11" width="14" height="12" rx="2" fill="#FFE27A" stroke={colors.ink} strokeWidth="2.5" />
    <path d="M26 11 L36 3 L46 11 Z" fill="#FF7A59" stroke={colors.ink} strokeWidth="2.5" strokeLinejoin="round" />
    <path d="M28 23 H44 L47 58 H25 Z" fill={colors.surface} stroke={colors.ink} strokeWidth="2.5" strokeLinejoin="round" />
    <path d="M27 33 H45 L45.8 41 H26.2 Z" fill="#FF7A59" />
    <path d="M14 64 Q20 56 30 58 H44 Q54 56 60 64 Z" fill="#8B6B57" stroke={colors.ink} strokeWidth="2.5" strokeLinejoin="round" />
    <path className="vela-wave" d="M0 68 Q6 65 12 68 T24 68 T36 68 T48 68 T60 68 T72 68" fill="none" stroke={colors.accent} strokeWidth="3" strokeLinecap="round" />
  </svg>
);

export default Lighthouse;
