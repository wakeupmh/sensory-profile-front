import React from 'react';
import { useTranslation } from 'react-i18next';
import type { SmartFormField } from '../../../../types/smartForms';
import { bigButton, widgetRow, type WidgetProps } from './types';

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
const YES = ['sim', 'yes'];
const NO = ['nao', 'no'];

/**
 * The two options of a 2-option single choice, as [yes, no]: matched by label
 * (sim/não/yes/no), otherwise by order.
 */
export function yesNoOptions(field: SmartFormField): [{ value: string; label: string }, { value: string; label: string }] | null {
  const opts = field.options ?? [];
  if (opts.length !== 2) return null;
  const yes = opts.find((o) => YES.includes(fold(o.label))) ?? opts[0];
  const no = opts.find((o) => o !== yes && NO.includes(fold(o.label))) ?? opts.find((o) => o !== yes) ?? opts[1];
  return [yes, no];
}

/**
 * Two big buttons. A boolean answers true/false; a 2-option single choice
 * answers the value of the option it maps to.
 */
const YesNoWidget: React.FC<WidgetProps> = ({ field, value, onAnswer }) => {
  const { t } = useTranslation();

  if (field.type === 'boolean') {
    const choices: Array<[boolean, string]> = [
      [true, t('widgets.yesno.yes')],
      [false, t('widgets.yesno.no')],
    ];
    return (
      <div style={widgetRow}>
        {choices.map(([v, label]) => (
          <button key={String(v)} type="button" aria-pressed={value === v} onClick={() => onAnswer(v)} style={{ ...bigButton(value === v), minWidth: '140px' }}>
            {label}
          </button>
        ))}
      </div>
    );
  }

  const pair = yesNoOptions(field);
  if (!pair) return null;
  return (
    <div style={widgetRow}>
      {pair.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onAnswer(o.value)}
          style={{ ...bigButton(value === o.value), minWidth: '140px' }}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
};

export default YesNoWidget;
