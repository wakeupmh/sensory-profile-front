import React from 'react';
import { colors } from '../../../theme/tokens';

export type GuideMood = 'idle' | 'talking' | 'thinking' | 'happy';

interface GuideAvatarProps {
  mood?: GuideMood;
  size?: number;
}

/**
 * Vela's guide: a small sail ("vela") in a soft circle. It breathes while
 * idle, pulses while speaking, bobs while "thinking" and hops when the
 * caregiver reaches a milestone. Motion is CSS-only, so reduce-motion
 * settings freeze it.
 */
const GuideAvatar: React.FC<GuideAvatarProps> = ({ mood = 'idle', size = 40 }) => (
  <span
    aria-hidden="true"
    className={`vg-avatar vg-avatar--${mood}`}
    style={{ width: size, height: size, flexShrink: 0, display: 'inline-block', position: 'relative' }}
  >
    <span className="vg-avatar-ring" style={{ borderColor: colors.accent }} />
    <svg width={size} height={size} viewBox="0 0 40 40" style={{ position: 'relative', display: 'block' }}>
      <circle cx="20" cy="20" r="19" fill={colors.accent} />
      {/* sail */}
      <path d="M21 8 L21 27 L31 27 Z" fill={colors.canvas} />
      <path d="M19 12 L19 27 L11 27 Z" fill={colors.canvas} opacity="0.75" />
      {/* hull */}
      <path d="M10 29 H31 L28 33 H13 Z" fill={colors.ink} />
    </svg>
  </span>
);

export default GuideAvatar;
