import React, { useState } from 'react';
import { ArrowRightIcon, CheckIcon } from '@radix-ui/react-icons';
import { useTranslation } from 'react-i18next';
import { borders, colors, fonts, radii, spacing } from '../../../theme/tokens';
import type { SmartFormAnswerValue, SmartFormField, SmartFormSchema } from '../../../types/smartForms';
import DictateButton from '../../design-system/DictateButton';
import SignaturePadInput from '../SignaturePadInput';
import { choiceOptions, pickWidget } from '../simpleFlow';
import { chipStyle, disabledChipStyle, skipChipStyle } from './chipStyle';
import { DomainBadge, detectOptionCue, type CueKind } from './domainCues';
import DateWidget from './widgets/DateWidget';
import LongTextWidget from './widgets/LongTextWidget';
import NumberWidget from './widgets/NumberWidget';
import TideWidget, { tideChoices } from './widgets/TideWidget';
import TimeWidget from './widgets/TimeWidget';
import YesNoWidget from './widgets/YesNoWidget';
import type { WidgetProps } from './widgets/types';

interface QuickRepliesProps {
  field: SmartFormField;
  schema: SmartFormSchema;
  value: SmartFormAnswerValue | undefined;
  questionLabel: string;
  /** `label` is what the transcript shows for this answer. */
  onAnswer: (value: SmartFormAnswerValue, label: string) => void;
  onSkip: () => void;
  /** Child's first name, for widgets that personalize their copy. */
  childName?: string;
}

const Dots: React.FC<{ level?: number | null }> = ({ level }) =>
  level == null ? null : (
    <span aria-hidden="true" style={{ display: 'flex', gap: '3px' }}>
      {[1, 2, 3, 4, 5].map((d) => (
        <span
          key={d}
          style={{
            width: '8px',
            height: '8px',
            borderRadius: radii.pill,
            backgroundColor: d <= level ? colors.accent : 'transparent',
            border: `1.5px solid ${d <= level ? colors.accent : colors['ink-muted']}`,
            opacity: d <= level ? 1 : 0.5,
          }}
        />
      ))}
    </span>
  );

/**
 * The reply area under the guide's question: tap chips for choices,
 * a composer (type or dictate) for text, a date picker or signature pad.
 */
const QuickReplies: React.FC<QuickRepliesProps> = ({ field, schema, value, questionLabel, onAnswer, onSkip, childName = '' }) => {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(typeof value === 'string' || typeof value === 'number' ? String(value) : '');
  const [multi, setMulti] = useState<string[]>(Array.isArray(value) ? value.map(String) : []);

  const skip = (
    <button type="button" onClick={onSkip} style={skipChipStyle}>
      {t('smartForms.chat.skip')}
    </button>
  );

  // The compiler's widget, when it fits this field (anything else is the default control below).
  // Tide is the default for rated single choices; "chips" keeps the plain chip row.
  const widget = pickWidget(field);
  const widgetProps: WidgetProps = {
    field,
    value,
    schema,
    childName,
    questionLabel,
    onAnswer: (v) => onAnswer(v, String(v)),
    onSkip,
  };
  const useTide = Boolean(tideChoices(field, schema)) && (widget === 'tide' || (widget == null && field.type === 'single_choice'));
  if (useTide) return <TideWidget {...widgetProps} />;
  const widgetBody =
    widget === 'time' ? <TimeWidget {...widgetProps} />
    : widget === 'number' ? <NumberWidget {...widgetProps} />
    : widget === 'yesno' ? <YesNoWidget {...widgetProps} />
    : widget === 'date' ? <DateWidget {...widgetProps} />
    : widget === 'longtext' ? <LongTextWidget {...widgetProps} />
    : null;
  if (widgetBody) {
    return (
      <div style={{ display: 'grid', gap: spacing.xs, width: '100%' }}>
        {widgetBody}
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>{skip}</div>
      </div>
    );
  }

  const wrap = (children: React.ReactNode, role?: string) => (
    <div
     
      role={role}
      aria-label={role ? questionLabel : undefined}
      style={{ display: 'flex', flexWrap: 'wrap', gap: spacing.xs, justifyContent: 'flex-end' }}
    >
      {children}
    </div>
  );

  if (field.type === 'single_choice') {
    return wrap(
      <>
        {choiceOptions(field, schema).map((o, i) => {
          const cue = o.level == null ? detectOptionCue(o.label, o.value) : null;
          const selected = value === o.value;
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onAnswer(o.value, o.label)}
              style={{ ...chipStyle(selected), animationDelay: `${i * 40}ms` }}
              className="vg-chip"
            >
              {cue ? (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                  <DomainBadge kind={cue} selected={selected} />
                  <span>{o.label}</span>
                </span>
              ) : (
                o.label
              )}
              <Dots level={o.level} />
            </button>
          );
        })}
        {skip}
      </>,
      'radiogroup',
    );
  }

  if (field.type === 'boolean') {
    const opts: Array<[SmartFormAnswerValue, string, CueKind]> = [
      [true, t('smartForms.wizard.yes'), 'yes'],
      [false, t('smartForms.wizard.no'), 'no'],
      ['na', t('smartForms.wizard.na'), 'na'],
    ];
    return wrap(
      <>
        {opts.map(([v, label, cue], i) => {
          const selected = value === v;
          return (
            <button
              key={String(v)}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onAnswer(v, label)}
              style={{ ...chipStyle(selected), animationDelay: `${i * 40}ms` }}
              className="vg-chip"
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                <DomainBadge kind={cue} selected={selected} />
                <span>{label}</span>
              </span>
            </button>
          );
        })}
        {skip}
      </>,
      'radiogroup',
    );
  }

  if (field.type === 'scale') {
    const min = field.scaleMin ?? 1;
    const max = field.scaleMax ?? 5;
    const nums = Array.from({ length: Math.max(2, max - min + 1) }, (_, i) => min + i);
    return wrap(
      <>
        {nums.map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={Number(value) === n}
            onClick={() => onAnswer(n, String(n))}
            style={{ ...chipStyle(Number(value) === n), minWidth: '52px', alignItems: 'center' }}
            className="vg-chip"
          >
            {n}
          </button>
        ))}
        {skip}
      </>,
      'radiogroup',
    );
  }

  if (field.type === 'multi_choice') {
    const opts = choiceOptions(field, schema);
    return wrap(
      <>
        {opts.map((o) => {
          const on = multi.includes(o.value);
          const cue = detectOptionCue(o.label, o.value);
          return (
            <button
              key={o.value}
              type="button"
              role="checkbox"
              aria-checked={on}
              onClick={() => setMulti(on ? multi.filter((v) => v !== o.value) : [...multi, o.value])}
              style={chipStyle(on)}
              className="vg-chip"
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                {on ? <CheckIcon aria-hidden="true" /> : cue ? <DomainBadge kind={cue} selected={false} /> : null}
                <span>{o.label}</span>
              </span>
            </button>
          );
        })}
        <button
          type="button"
          disabled={multi.length === 0}
          onClick={() => onAnswer(multi, opts.filter((o) => multi.includes(o.value)).map((o) => o.label).join(', '))}
          style={multi.length === 0 ? disabledChipStyle : chipStyle(true)}
        >
          {t('smartForms.chat.send')}
        </button>
        {skip}
      </>,
    );
  }

  if (field.type === 'signature') {
    return (
      <div style={{ display: 'grid', gap: spacing.xs }}>
        <SignaturePadInput value={typeof value === 'string' ? value : ''} onChange={(v) => setDraft(v)} fieldLabel={questionLabel} />
        <div style={{ display: 'flex', gap: spacing.xs, justifyContent: 'flex-end' }}>
          {skip}
          <button
            type="button"
            disabled={!draft}
            onClick={() => onAnswer(draft, t('smartForms.chat.signed'))}
            style={!draft ? disabledChipStyle : chipStyle(true)}
          >
            {t('smartForms.chat.send')}
          </button>
        </div>
      </div>
    );
  }

  // text, textarea, date: a composer
  const isDate = field.type === 'date';
  const submit = () => {
    const v = draft.trim();
    if (!v) return onSkip();
    const label = isDate && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v.split('-').reverse().join('/') : v;
    onAnswer(v, label);
  };
  const inputStyle: React.CSSProperties = {
    flex: 1,
    minWidth: 0,
    minHeight: '52px',
    padding: '12px 16px',
    borderRadius: radii.lg,
    border: borders.default,
    backgroundColor: colors.canvas,
    color: colors.ink,
    fontFamily: fonts.body,
    fontSize: '17px',
    boxSizing: 'border-box',
  };
  return (
    <div style={{ display: 'grid', gap: spacing.xs }}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        style={{ display: 'flex', gap: spacing.xs, alignItems: 'stretch' }}
      >
        {field.type === 'textarea' ? (
          <textarea
            aria-label={questionLabel}
            rows={2}
            value={draft}
            placeholder={t('smartForms.simple.speakOrType')}
            onChange={(e) => setDraft(e.target.value)}
            style={{ ...inputStyle, resize: 'vertical' }}
          />
        ) : (
          <input
            aria-label={questionLabel}
            type={isDate ? 'date' : 'text'}
            value={draft}
            placeholder={isDate ? undefined : t('smartForms.simple.speakOrType')}
            onChange={(e) => setDraft(e.target.value)}
            style={inputStyle}
          />
        )}
        <button
          type="submit"
          aria-label={t('smartForms.chat.send')}
          style={{
            width: '52px',
            flexShrink: 0,
            borderRadius: radii.pill,
            border: 'none',
            backgroundColor: colors.ink,
            color: colors.canvas,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <ArrowRightIcon width={20} height={20} aria-hidden="true" />
        </button>
      </form>
      <div style={{ display: 'flex', gap: spacing.xs, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
        {!isDate && (
          <DictateButton
            fieldLabel={questionLabel}
            onText={(text) => setDraft((d) => (d.trim() ? `${d.trim()} ${text.trim()}` : text.trim()))}
          />
        )}
        {skip}
      </div>
    </div>
  );
};

export default QuickReplies;
