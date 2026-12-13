import React from 'react';
import { colors } from '../../theme/tokens';

type TagColor = 'yellow' | 'cyan' | 'salmon' | 'mint' | 'lavender' | 'peach' | 'cream';

const DOT: Record<TagColor, string> = {
  yellow: colors['brand-yellow'],
  cyan: colors['brand-cyan'],
  salmon: colors['brand-salmon'],
  mint: colors['brand-mint'],
  lavender: colors['brand-lavender'],
  peach: colors['brand-peach'],
  cream: colors['ink-muted'],
};

/**
 * Vela's quiet tag: a small colored dot and a muted label, instead of a
 * loud filled badge. The color hints at the kind; the words carry meaning.
 */
const QuietTag: React.FC<{ color?: TagColor; children: React.ReactNode }> = ({ color = 'cream', children }) => (
  <span className="vela-tag">
    <span className="vela-tag-dot" aria-hidden="true" style={{ backgroundColor: DOT[color] }} />
    {children}
  </span>
);

export default QuietTag;
