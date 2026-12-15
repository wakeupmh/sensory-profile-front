import React from 'react';
import { useTranslation } from 'react-i18next';
import type { SmartFormField, SmartFormSchema } from '../../../../types/smartForms';
import { choiceOptions } from '../../simpleFlow';
import TideScale, { type TideOption } from '../TideScale';
import { chipStyle, skipChipStyle } from '../chipStyle';
import { spacing } from '../../../../theme/tokens';
import { widgetRow, type WidgetProps } from './types';

export interface TideChoices {
  /** Rated options, rare (left) to frequent (right). */
  rated: TideOption[];
  /** Options off the scale ("não se aplica"), kept as chips. */
  offScale: Array<{ value: string; label: string }>;
}

/**
 * The options a tide scale can show, or null when there are too few to draw
 * one: a single choice needs three rated options; a numeric scale needs two points.
 */
export function tideChoices(field: SmartFormField, schema: SmartFormSchema | undefined): TideChoices | null {
  if (field.type === 'scale') {
    const min = field.scaleMin ?? 1;
    const max = field.scaleMax ?? 5;
    const count = max - min + 1;
    if (count < 2) return null;
    return {
      rated: Array.from({ length: count }, (_, i) => ({ value: String(min + i), label: String(min + i), level: i + 1 })),
      offScale: [],
    };
  }
  if (field.type !== 'single_choice' || !schema) return null;
  const all = choiceOptions(field, schema);
  const rated = all
    .filter((o): o is typeof o & { level: number } => o.level != null)
    .sort((a, b) => a.level - b.level)
    .map((o) => ({ value: o.value, label: o.label, level: o.level }));
  if (rated.length < 3) return null;
  return { rated, offScale: all.filter((o) => o.level == null).map((o) => ({ value: o.value, label: o.label })) };
}

/**
 * A frequency or numeric scale answered on the tide. Scale answers are stored
 * as numbers, choice answers as the option value.
 */
const TideWidget: React.FC<WidgetProps> = ({ field, schema, value, questionLabel, onAnswer, onSkip }) => {
  const { t } = useTranslation();
  const choices = tideChoices(field, schema);
  if (!choices) return null;
  const current = typeof value === 'string' || typeof value === 'number' ? String(value) : null;
  return (
    <div style={{ display: 'grid', gap: spacing.sm, width: '100%' }}>
      <TideScale
        options={choices.rated}
        value={current}
        questionLabel={questionLabel ?? field.label}
        hint={t('smartForms.chat.tideHint')}
        onAnswer={(v) => onAnswer(field.type === 'scale' ? Number(v) : v)}
      />
      {(choices.offScale.length > 0 || onSkip) && (
        <div style={widgetRow}>
          {choices.offScale.map((o) => (
            <button key={o.value} type="button" className="vg-chip" style={chipStyle(current === o.value)} onClick={() => onAnswer(o.value)}>
              {o.label}
            </button>
          ))}
          {onSkip && (
            <button type="button" onClick={onSkip} style={skipChipStyle}>
              {t('smartForms.chat.skip')}
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default TideWidget;
