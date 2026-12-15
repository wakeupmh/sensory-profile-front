import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { colors, fonts } from '../../../../theme/tokens';
import { bigButton, primaryButton, type WidgetProps } from './types';

/** A non-negative number typed with a dot or a comma, or null when it isn't one. */
export const parseAmount = (raw: string): number | null => {
  const s = raw.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  return Number(s);
};

const stepperStyle: React.CSSProperties = { ...bigButton(), width: '56px', padding: 0, fontSize: '28px', lineHeight: 1 };

/**
 * A stepper with the number large in the middle, the unit after it, and a
 * confirm button. The number can also be typed. Value: the number as a string.
 */
const NumberWidget: React.FC<WidgetProps> = ({ field, value, onAnswer, questionLabel }) => {
  const { t } = useTranslation();
  const unit = field.widgetUnit?.trim() || null;
  const [draft, setDraft] = useState(typeof value === 'string' || typeof value === 'number' ? String(value) : '');
  const amount = parseAmount(draft);
  const confirm = () => {
    if (amount != null) onAnswer(String(amount));
  };
  const step = (delta: number) => {
    const next = Math.max(0, Math.round(((amount ?? 0) + delta) * 100) / 100);
    setDraft(String(next));
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        confirm();
      }}
      style={{ display: 'grid', gap: '10px', width: '100%', justifyItems: 'end' }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
        <button type="button" aria-label={t('widgets.number.decrease')} disabled={(amount ?? 0) <= 0} onClick={() => step(-1)} style={stepperStyle}>
          −
        </button>
        <span style={{ display: 'inline-flex', alignItems: 'baseline', gap: '8px' }}>
          <input
            type="text"
            inputMode="decimal"
            aria-label={questionLabel ?? t('widgets.number.label')}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            style={{
              width: `${Math.max(2, draft.length + 1)}ch`,
              minHeight: '52px',
              border: 'none',
              borderBottom: `2px solid ${colors.accent}`,
              background: 'transparent',
              color: colors.ink,
              fontFamily: fonts.display,
              fontSize: '40px',
              fontWeight: 700,
              textAlign: 'center',
            }}
          />
          {unit && <span style={{ fontSize: '20px', fontWeight: 600, color: colors.ink }}>{unit}</span>}
        </span>
        <button type="button" aria-label={t('widgets.number.increase')} onClick={() => step(1)} style={stepperStyle}>
          +
        </button>
      </div>
      <button type="submit" disabled={amount == null} style={primaryButton(amount != null)}>
        {t('widgets.number.confirm')}
      </button>
    </form>
  );
};

export default NumberWidget;
