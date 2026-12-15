import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { borders, colors, radii, spacing } from '../../../../theme/tokens';
import { bigButton, primaryButton, widgetRow, type WidgetProps } from './types';

const pad = (n: number) => String(n).padStart(2, '0');

/** A local calendar date as YYYY-MM-DD (not UTC, so late evening stays on the same day). */
export const isoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const todayIso = (now = new Date()) => isoDate(now);
export const yesterdayIso = (now = new Date()) => isoDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));

const isIso = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

/** A big card with a native date input, plus "Hoje" and "Ontem" that answer at once. Value: YYYY-MM-DD. */
const DateWidget: React.FC<WidgetProps> = ({ value, onAnswer, questionLabel }) => {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(isIso(value) ? value : '');
  const valid = isIso(draft);

  return (
    <div style={{ display: 'grid', gap: spacing.xs, width: '100%' }}>
      <div style={widgetRow}>
        <button type="button" onClick={() => onAnswer(todayIso())} style={bigButton(value === todayIso())}>
          {t('widgets.date.today')}
        </button>
        <button type="button" onClick={() => onAnswer(yesterdayIso())} style={bigButton(value === yesterdayIso())}>
          {t('widgets.date.yesterday')}
        </button>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) onAnswer(draft);
        }}
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: spacing.xs,
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: spacing.sm,
          borderRadius: radii.lg,
          border: borders.default,
          backgroundColor: colors.surface,
        }}
      >
        <input
          type="date"
          aria-label={questionLabel ?? t('widgets.date.label')}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          style={{ minHeight: '52px', padding: '8px 12px', fontSize: '18px', borderRadius: radii.md, border: borders.default, backgroundColor: colors.canvas, color: colors.ink }}
        />
        <button type="submit" disabled={!valid} style={primaryButton(valid)}>
          {t('widgets.date.confirm')}
        </button>
      </form>
    </div>
  );
};

export default DateWidget;
