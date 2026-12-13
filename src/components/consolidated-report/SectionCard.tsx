import React from 'react';
import { colors, fonts, spacing } from '../../theme/tokens';

interface SectionCardProps {
  title: string;
  icon?: React.ReactNode;
  /** Kept for API compatibility; the calm paper style no longer paints accents. */
  accentColor?: string;
  children: React.ReactNode;
}

const isEmojiOnly = (icon: React.ReactNode) =>
  typeof icon === 'string' && /^\p{Extended_Pictographic}/u.test(icon);

const SectionCard: React.FC<SectionCardProps> = ({ title, icon, children }) => {
  const showIcon = icon != null && icon !== false && !isEmojiOnly(icon);
  return (
    <section className="vela-report-section" aria-label={title}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: spacing.xs,
          paddingBottom: spacing.xs,
          borderBottom: `1px solid ${colors['border-subtle']}`,
        }}
      >
        {showIcon && <span aria-hidden="true" style={{ color: colors['ink-muted'], lineHeight: 1, display: 'inline-flex' }}>{icon}</span>}
        <h2
          style={{
            fontFamily: fonts.display,
            fontWeight: 600,
            fontSize: '1.05rem',
            letterSpacing: '0.01em',
            margin: 0,
            color: colors.ink,
          }}
        >
          {title}
        </h2>
      </div>
      <div style={{ paddingTop: spacing.md }}>{children}</div>
    </section>
  );
};

export default SectionCard;
