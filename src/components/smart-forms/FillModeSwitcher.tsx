import React from 'react';
import { useTranslation } from 'react-i18next';
import { borders, colors, fonts, radii } from '../../theme/tokens';
import { FILL_MODES, type FillMode } from './fillMode';

interface FillModeSwitcherProps {
  mode: FillMode;
  onChange: (mode: FillMode) => void;
  /** Plain-language modes need the compiler's output. */
  guidedAvailable: boolean;
}

/** Segmented control: one question at a time, a chat with the guide, or the full form. */
const FillModeSwitcher: React.FC<FillModeSwitcherProps> = ({ mode, onChange, guidedAvailable }) => {
  const { t } = useTranslation();
  const modes = guidedAvailable ? FILL_MODES : (['classic'] as FillMode[]);
  if (modes.length < 2) return null;
  return (
    <div
      role="radiogroup"
      aria-label={t('smartForms.modes.label')}
      style={{
        display: 'flex',
        gap: '4px',
        padding: '4px',
        borderRadius: radii.pill,
        border: borders.hairline,
        backgroundColor: colors['surface-cream'],
        width: '100%',
        maxWidth: '520px',
        boxSizing: 'border-box',
      }}
    >
      {modes.map((m) => {
        const on = m === mode;
        return (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(m)}
            style={{
              flex: 1,
              minHeight: '44px',
              padding: '6px 10px',
              borderRadius: radii.pill,
              border: 'none',
              backgroundColor: on ? colors.surface : 'transparent',
              boxShadow: on ? 'var(--shadow-card-sm)' : 'none',
              color: on ? colors.ink : colors['ink-muted'],
              fontFamily: fonts.display,
              fontSize: '14px',
              fontWeight: 700,
              cursor: 'pointer',
              transition: 'background-color 0.2s ease',
            }}
          >
            {t(`smartForms.modes.${m}`)}
          </button>
        );
      })}
    </div>
  );
};

export default FillModeSwitcher;
