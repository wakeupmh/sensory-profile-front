import { colors, spacing, fonts } from '../../theme/tokens';

export const previewItemStyle: React.CSSProperties = {
  fontSize: '15px',
  color: colors.ink,
  fontFamily: fonts.body,
  padding: `${spacing.xs} ${spacing.xxs}`,
  borderTop: `1px solid ${colors['border-subtle']}`,
};

export const emptyStyle: React.CSSProperties = {
  margin: `0 ${spacing.xxs}`,
  fontSize: '15px',
  color: colors['ink-muted'],
  fontFamily: fonts.body,
};
