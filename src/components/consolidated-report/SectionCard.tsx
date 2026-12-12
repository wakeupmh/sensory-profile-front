import React from 'react';
import { borders, colors, radii, shadows, fonts } from '../../theme/tokens';

interface SectionCardProps {
  title: string;
  icon?: React.ReactNode;
  accentColor?: string;
  children: React.ReactNode;
}

const SectionCard: React.FC<SectionCardProps> = ({
  title,
  icon,
  accentColor = colors['brand-cyan'],
  children,
}) => {
  return (
    <div
      style={{
        background: colors.surface,
        border: borders.default,
        borderRadius: radii.lg,
        boxShadow: shadows.card,
        borderLeft: `6px solid ${accentColor}`,
        overflow: 'hidden',
        marginBottom: '20px',
        pageBreakInside: 'avoid',
      }}
    >
      <div
        style={{
          padding: '14px 20px 10px',
          borderBottom: borders.hairline,
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
        }}
      >
        {icon && <span aria-hidden="true" style={{ fontSize: '1.2rem', lineHeight: 1 }}>{icon}</span>}
        <h2
          style={{
            fontFamily: fonts.display,
            fontWeight: 700,
            fontSize: '1.05rem',
            margin: 0,
            color: colors.ink,
          }}
        >
          {title}
        </h2>
      </div>
      <div style={{ padding: '16px 20px' }}>{children}</div>
    </div>
  );
};

export default SectionCard;
