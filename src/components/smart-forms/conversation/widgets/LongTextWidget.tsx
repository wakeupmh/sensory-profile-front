import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { borders, colors, fonts, radii, spacing } from '../../../../theme/tokens';
import DictateButton from '../../../design-system/DictateButton';
import { primaryButton, widgetRow, type WidgetProps } from './types';

/** A roomy four-row text box with dictation and a send button. Value: the text, trimmed. */
const LongTextWidget: React.FC<WidgetProps> = ({ value, onAnswer, questionLabel }) => {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(typeof value === 'string' ? value : '');
  const text = draft.trim();

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (text) onAnswer(text);
      }}
      style={{ display: 'grid', gap: spacing.xs, width: '100%' }}
    >
      <textarea
        aria-label={questionLabel ?? t('widgets.longtext.label')}
        rows={4}
        value={draft}
        placeholder={t('widgets.longtext.placeholder')}
        onChange={(e) => setDraft(e.target.value)}
        style={{
          minHeight: '120px',
          padding: '14px 16px',
          borderRadius: radii.lg,
          border: borders.default,
          backgroundColor: colors.canvas,
          color: colors.ink,
          fontFamily: fonts.body,
          fontSize: '17px',
          lineHeight: 1.5,
          resize: 'vertical',
          boxSizing: 'border-box',
          width: '100%',
        }}
      />
      <div style={widgetRow}>
        <DictateButton
          fieldLabel={questionLabel ?? ''}
          onText={(s) => setDraft((d) => (d.trim() ? `${d.trim()} ${s.trim()}` : s.trim()))}
        />
        <button type="submit" disabled={!text} style={primaryButton(Boolean(text))}>
          {t('widgets.longtext.send')}
        </button>
      </div>
    </form>
  );
};

export default LongTextWidget;
