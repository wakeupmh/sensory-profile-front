import type React from 'react';
import { borders, colors, fonts, radii } from '../../../theme/tokens';

/** Reply chip used by the conversation's quick replies. */
export const chipStyle = (selected: boolean): React.CSSProperties => ({
  display: 'inline-flex',
  flexDirection: 'column',
  alignItems: 'flex-start',
  justifyContent: 'center',
  gap: '4px',
  minHeight: '48px',
  padding: '10px 16px',
  borderRadius: radii.lg,
  border: selected ? `2px solid ${colors.accent}` : borders.default,
  backgroundColor: selected ? colors['accent-soft'] : colors.surface,
  color: colors.ink,
  fontFamily: fonts.display,
  fontSize: '16px',
  fontWeight: 700,
  textAlign: 'left',
  cursor: 'pointer',
});

/** The "Pular" chip: dashed and quiet, so it never reads as an answer. */
export const skipChipStyle: React.CSSProperties = {
  ...chipStyle(false),
  border: '1.5px dashed var(--color-border)',
  backgroundColor: 'transparent',
  color: colors['ink-muted'],
  fontWeight: 600,
};

/** Harmonized disabled state for primary action chips in both Light & Dark modes. */
export const disabledChipStyle: React.CSSProperties = {
  ...chipStyle(false),
  border: borders.hairline,
  backgroundColor: colors.surface,
  color: colors['ink-muted'],
  opacity: 0.72,
  cursor: 'not-allowed',
};
