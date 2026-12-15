import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { colors, fonts, spacing } from '../../../../theme/tokens';
import { bigButton, primaryButton, widgetRow, type WidgetProps } from './types';

/** Evening times most caregivers answer with; "Outro horário" covers the rest. */
export const COMMON_TIMES = ['19:30', '20:00', '20:30', '21:00', '21:30', '22:00'] as const;

/** "HH:MM" on a 24-hour clock. */
export const isClockTime = (v: unknown): v is string => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);

/** A row of common times, plus a native time input for any other time of day. Value: "HH:MM". */
const TimeWidget: React.FC<WidgetProps> = ({ value, onAnswer, questionLabel }) => {
  const { t } = useTranslation();
  const current = isClockTime(value) ? value : '';
  const [custom, setCustom] = useState(current !== '' && !(COMMON_TIMES as readonly string[]).includes(current));
  const [draft, setDraft] = useState(custom ? current : '');
  const valid = isClockTime(draft);

  return (
    <div style={{ display: 'grid', gap: spacing.xs, width: '100%' }} role="group" aria-label={questionLabel}>
      <div style={widgetRow}>
        {COMMON_TIMES.map((time) => (
          <button
            key={time}
            type="button"
            aria-pressed={current === time}
            onClick={() => onAnswer(time)}
            style={{ ...bigButton(current === time), fontVariantNumeric: 'tabular-nums' }}
          >
            {time}
          </button>
        ))}
        <button type="button" aria-expanded={custom} onClick={() => setCustom(!custom)} style={bigButton(custom)}>
          {t('widgets.time.other')}
        </button>
      </div>
      {custom && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (valid) onAnswer(draft);
          }}
          style={widgetRow}
        >
          <input
            type="time"
            aria-label={t('widgets.time.otherLabel')}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            style={{ ...bigButton(), fontFamily: fonts.display, fontSize: '20px', color: colors.ink }}
          />
          <button type="submit" disabled={!valid} style={primaryButton(valid)}>
            {t('widgets.time.confirm')}
          </button>
        </form>
      )}
    </div>
  );
};

export default TimeWidget;
