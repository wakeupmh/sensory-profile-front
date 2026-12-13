import React from 'react';
import { Box } from '@radix-ui/themes';
import { colors, radii, spacing } from '../../theme/tokens';

type Tone = 'cyan' | 'yellow' | 'salmon' | 'mint' | 'lavender' | 'peach' | 'cream' | 'white';

interface QuietCardProps {
  children: React.ReactNode;
  /** Kept for drop-in compatibility; brand tones collapse to a calm surface. */
  color?: Tone;
  /** Ignored: Vela uses no offset shadows. */
  shadow?: 'sm' | 'md' | 'lg' | 'none';
  padding?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  style?: React.CSSProperties;
  role?: React.AriaRole;
}

const paddingMap: Record<string, string> = {
  sm: spacing.md,
  md: spacing.lg,
  lg: spacing.xl,
  xl: spacing.xxl,
};

/** Calm questionnaire surface: hairline border, no brand fill, no hard shadow. */
const QuietCard: React.FC<QuietCardProps> = ({ children, color = 'white', padding = 'lg', className, style, role }) => {
  const isAlert = color === 'salmon' || role === 'alert';
  const base: React.CSSProperties = {
    backgroundColor: colors.surface,
    color: colors.ink,
    border: `1px solid ${colors['border-subtle']}`,
    borderLeft: isAlert ? `3px solid ${colors['brand-salmon']}` : undefined,
    borderRadius: radii.xl,
    padding: paddingMap[padding],
    ...style,
  };
  return (
    <Box className={['quiet-card', className].filter(Boolean).join(' ')} style={base} role={role}>
      {children}
    </Box>
  );
};

export default QuietCard;
