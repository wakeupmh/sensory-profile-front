import { memo } from 'react';
import { colors, fonts, tapTargetStyle } from '../../theme/tokens';

interface FilterPillProps {
  active: boolean;
  label: string;
  onClick: () => void;
}

export const FilterPill = memo(({ active, label, onClick }: FilterPillProps) => (
  <button type="button" aria-pressed={active} onClick={onClick} style={tapTargetStyle}>
    <span
      style={{
      padding: '4px 14px',
      borderRadius: '9999px',
      border: `1.5px solid ${active ? colors.ink : colors['border-subtle']}`,
      background: active ? colors.ink : 'transparent',
      color: active ? colors.canvas : colors.ink,
      fontWeight: 600,
      fontSize: '0.85rem',
      cursor: 'pointer',
      transition: 'background var(--dur-quick, 160ms) var(--ease-settle, ease), color var(--dur-quick, 160ms) var(--ease-settle, ease)',
      fontFamily: fonts.display,
      whiteSpace: 'nowrap',
    }}
    >
      {label}
    </span>
  </button>
));

FilterPill.displayName = 'FilterPill';
