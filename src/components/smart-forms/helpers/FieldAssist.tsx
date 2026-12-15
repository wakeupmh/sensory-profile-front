import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CheckIcon, ChatBubbleIcon, PlusIcon, Share1Icon } from '@radix-ui/react-icons';
import type { SmartFormAnswerValue, SmartFormField, SmartFormSchema } from '../../../types/smartForms';
import { useToast } from '../../../context/ToastContext';
import { confirmTap } from '../../../utils/haptics';
import { formatLocalDate } from '../../../utils/date';
import { choiceOptions, isAnswered } from '../simpleFlow';
import { appendNote } from './velaNotes';
import type { FillHelpers } from './useFillHelpers';

/** Fields someone without an account can answer through a link. */
export function delegable(field: SmartFormField): boolean {
  return (
    ['text', 'textarea', 'single_choice', 'multi_choice', 'boolean', 'scale', 'date'].includes(field.type) &&
    (!field.audience || field.audience === 'caregiver')
  );
}

/** An answer as words, for "Da última vez: …". */
export function answerLabel(
  field: SmartFormField,
  schema: SmartFormSchema,
  value: SmartFormAnswerValue,
  t: (k: string) => string,
): string {
  if (value === true) return t('smartForms.wizard.yes');
  if (value === false) return t('smartForms.wizard.no');
  if (value === 'na') return t('smartForms.wizard.na');
  const options = field.type === 'single_choice' || field.type === 'multi_choice' ? choiceOptions(field, schema) : [];
  const label = (v: unknown) => options.find((o) => o.value === String(v))?.label ?? String(v);
  return Array.isArray(value) ? value.map(label).join(', ') : label(value);
}

/** Whether FieldAssist has anything to offer for this question. Shared so the conversation shows its help pill only then. */
export function hasAssist(field: SmartFormField, helpers: FillHelpers, value: SmartFormAnswerValue): boolean {
  const unanswered = !isAnswered(value);
  return (
    helpers.notesFor(field).length > 0 ||
    (helpers.previous?.answers[field.id] !== undefined && unanswered) ||
    Boolean(helpers.asked[field.id]) ||
    (Boolean(helpers.nextAppointment) && unanswered && field.type !== 'signature') ||
    (delegable(field) && unanswered)
  );
}

interface FieldAssistProps {
  field: SmartFormField;
  schema: SmartFormSchema;
  value: SmartFormAnswerValue;
  questionText: string;
  helpers: FillHelpers;
  onAnswer: (value: SmartFormAnswerValue) => void;
  onAskedDoctor: () => void;
  onShare: () => void;
}

/**
 * What Vela can offer under a question: what the family already noted, last
 * time's answer, sending the doubt to the next appointment, or asking someone
 * else. Each piece shows only when it has something to offer.
 */
export default function FieldAssist({ field, schema, value, questionText, helpers, onAnswer, onAskedDoctor, onShare }: FieldAssistProps) {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const notes = helpers.notesFor(field);
  const text = typeof value === 'string' ? value : '';
  const previous = helpers.previous?.answers[field.id];
  const showPrevious = previous !== undefined && !isAnswered(value);
  const asked = helpers.asked[field.id];
  const appt = helpers.nextAppointment;
  const canAsk = Boolean(appt) && !isAnswered(value) && field.type !== 'signature';
  const canShare = delegable(field) && !isAnswered(value);

  if (!hasAssist(field, helpers, value)) return null;

  const ask = async () => {
    setBusy(true);
    try {
      await helpers.askDoctor(field, questionText);
      confirmTap();
      onAskedDoctor();
    } catch {
      toast.error(t('formHelp.doctor.error'));
    } finally {
      setBusy(false);
    }
  };

  const undo = async () => {
    try {
      await helpers.undoAskDoctor(field.id);
    } catch {
      toast.error(t('formHelp.doctor.undoError'));
    }
  };

  return (
    <div className="sf-assist">
      {notes.length > 0 && (
        <div className="sf-assist__block">
          <p className="sf-assist__title">{t('formHelp.notes.title')}</p>
          <div className="sf-assist__chips">
            {notes.map((note) => {
              const used = text.includes(note);
              return (
                <button
                  key={note}
                  type="button"
                  className="sf-assist__chip"
                  aria-pressed={used}
                  aria-label={t('formHelp.notes.add', { text: note })}
                  disabled={used}
                  onClick={() => {
                    confirmTap();
                    onAnswer(appendNote(text, note));
                  }}
                >
                  {used ? <CheckIcon aria-hidden /> : <PlusIcon aria-hidden />}
                  <span>{note}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {showPrevious && (
        <div className="sf-assist__previous">
          <span>{t('formHelp.previous.lastTime', { value: answerLabel(field, schema, previous, t) })}</span>
          <button
            type="button"
            className="vela-text-action"
            onClick={() => {
              confirmTap();
              onAnswer(previous);
            }}
          >
            {t('formHelp.previous.use')}
          </button>
        </div>
      )}

      {asked && appt ? (
        <div className="sf-assist__asked" role="status">
          <CheckIcon aria-hidden />
          <span>{t('formHelp.doctor.asked', { date: formatLocalDate(appt.occurredAt.slice(0, 10), i18n.language) })}</span>
          <button type="button" className="vela-text-action" onClick={() => void undo()}>
            {t('formHelp.doctor.undo')}
          </button>
        </div>
      ) : (
        (canAsk || canShare) && (
          <div className="sf-assist__actions">
            {canAsk && (
              <button type="button" className="vela-text-action" disabled={busy} onClick={() => void ask()}>
                <ChatBubbleIcon aria-hidden /> {t('formHelp.doctor.ask')}
              </button>
            )}
            {canShare && (
              <button type="button" className="vela-text-action" onClick={onShare}>
                <Share1Icon aria-hidden /> {t('formHelp.share.ask')}
              </button>
            )}
          </div>
        )
      )}
    </div>
  );
}
