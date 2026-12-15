import type React from 'react';
import { borders, colors, fonts, radii } from '../../../../theme/tokens';
import type { SmartFormAnswerValue, SmartFormField, SmartFormSchema } from '../../../../types/smartForms';

/** Props shared by every reply widget. `onAnswer` receives the value in the field's storage format. */
export interface WidgetProps {
  field: SmartFormField;
  value: SmartFormAnswerValue | undefined;
  onAnswer: (value: SmartFormAnswerValue) => void;
  onSkip?: () => void;
  childName: string;
  /** Accessible name of the live question. */
  questionLabel?: string;
  /** Needed by the tide widget to read the rated options of a scale group. */
  schema?: SmartFormSchema;
}

/** Big tap target (at least 52px tall) for one-handed use. */
export const bigButton = (selected = false): React.CSSProperties => ({
  minHeight: '52px',
  minWidth: '52px',
  padding: '10px 18px',
  borderRadius: radii.lg,
  border: selected ? `2px solid ${colors.accent}` : borders.default,
  backgroundColor: selected ? colors['accent-soft'] : colors.surface,
  color: colors.ink,
  fontFamily: fonts.display,
  fontSize: '17px',
  fontWeight: 700,
  cursor: 'pointer',
});

/** Primary action under a widget ("Confirmar", "Enviar"). */
export const primaryButton = (enabled: boolean): React.CSSProperties => ({
  ...bigButton(true),
  backgroundColor: colors.ink,
  color: colors.canvas,
  border: 'none',
  opacity: enabled ? 1 : 0.5,
  cursor: enabled ? 'pointer' : 'not-allowed',
});

export const widgetRow: React.CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '8px',
  justifyContent: 'flex-end',
  alignItems: 'center',
};
