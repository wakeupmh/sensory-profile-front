import React, { useEffect, useState } from 'react';
import { Flex } from '@radix-ui/themes';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../context/ToastContext';
import { borders, colors, shadows, radii, fonts } from '../../theme/tokens';
import GumroadButton from '../design-system/GumroadButton';
import DictateButton from '../design-system/DictateButton';
import GumroadModal from '../design-system/GumroadModal';
import { GumroadText } from '../design-system/GumroadHeading';
import NotifyHere from './NotifyHere';
import { fromReminderWhen, toReminderWhen } from '../../utils/reminderDate';
import type { CreateReminderPayload, ReminderPerson } from '../../types/reminders';
import '../../styles/tasks.css';

interface CreateReminderModalProps {
  isOpen: boolean;
  onClose: () => void;
  childId: string;
  onSubmit: (payload: CreateReminderPayload) => Promise<void>;
  /** Quem pode cuidar disso (GET /api/reminders/people). Sem lista, o campo não aparece. */
  people?: ReminderPerson[];
  /** Lembrete a editar: o formulário abre preenchido e o título vira "Editar lembrete". */
  editing?: ReminderDraft | null;
}

export interface ReminderDraft {
  id: string;
  title: string;
  dueAt: string;
  hasTime?: boolean;
  notes: string | null;
  assigneeUserId: string | null;
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  height: '44px',
  padding: '0 12px',
  border: borders.default,
  borderRadius: radii.md,
  fontFamily: fonts.display,
  fontSize: '16px',
  color: colors.ink,
  backgroundColor: 'transparent',
  boxSizing: 'border-box',
  boxShadow: shadows.input,
};

const textareaStyle: React.CSSProperties = {
  ...inputStyle,
  height: 'auto',
  padding: '10px 12px',
  resize: 'vertical',
  minHeight: '72px',
};

const labelStyle: React.CSSProperties = {
  fontFamily: fonts.display,
  fontSize: '13px',
  fontWeight: 600,
  color: colors.ink,
  marginBottom: '6px',
  display: 'block',
};

const CreateReminderModal: React.FC<CreateReminderModalProps> = ({ isOpen, onClose, childId, onSubmit, people = [], editing = null }) => {
  const { t } = useTranslation();
  const toast = useToast();
  const [title, setTitle] = useState('');
  const [day, setDay] = useState('');
  const [time, setTime] = useState('');
  const [notes, setNotes] = useState('');
  const [assigneeUserId, setAssigneeUserId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const reset = () => {
    setTitle('');
    setDay('');
    setTime('');
    setNotes('');
    setAssigneeUserId(null);
  };

  // Abrir para editar traz o lembrete, com o dia e a hora que a lista mostra.
  useEffect(() => {
    if (!isOpen || !editing) return;
    setTitle(editing.title);
    const when = fromReminderWhen(editing);
    setDay(when.day);
    setTime(when.time);
    setNotes(editing.notes ?? '');
    setAssigneeUserId(editing.assigneeUserId);
  }, [isOpen, editing]);

  const chipLabel = (p: ReminderPerson) =>
    p.isMe ? t('tasks.assign.me') : p.role === 'owner' ? t('tasks.assign.owner') : (p.name ?? '');

  const assignee = people.find((p) => p.userId === assigneeUserId) ?? null;

  const handleClose = () => {
    reset();
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !day) return;
    setSubmitting(true);
    try {
      await onSubmit({
        childId,
        title: title.trim(),
        ...toReminderWhen(day, time),
        notes: notes.trim() || (editing ? null : undefined),
        ...(people.length > 0
          ? {
              assigneeUserId,
              assigneeName: assignee && assignee.role === 'caregiver' && !assignee.isMe ? assignee.name : null,
            }
          : {}),
      });
      reset();
      onClose();
    } catch {
      toast.error(t('p2Reminders.modal.saveError'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <GumroadModal
      open={isOpen}
      onClose={handleClose}
      title={editing ? t('tasks.edit.title') : t('p2Reminders.modal.title')}
      variant="center"
      maxWidth="440px"
      closeDisabled={submitting}
    >
        <form onSubmit={handleSubmit}>
          <Flex direction="column" gap="3">
            <div>
              <label style={labelStyle} htmlFor="reminder-titulo">
                {t('p2Reminders.modal.titleField')} <span style={{ color: colors.error }} aria-hidden="true">*</span>
              </label>
              <input id="reminder-titulo"
                type="text"
                maxLength={255}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t('p2Reminders.modal.titlePh')}
                style={inputStyle}
                required
              />
            </div>
            <div>
              <label style={labelStyle} htmlFor="reminder-data">
                {t('p2Reminders.modal.date')} <span style={{ color: colors.error }} aria-hidden="true">*</span>
              </label>
              <input id="reminder-data"
                type="date"
                value={day}
                onChange={(e) => setDay(e.target.value)}
                style={inputStyle}
                required
              />
            </div>
            <div>
              <label style={labelStyle} htmlFor="reminder-hora">{t('reminderTime.time')}</label>
              <input id="reminder-hora"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                style={inputStyle}
              />
              {time && <NotifyHere />}
            </div>
            <div>
              <label style={labelStyle} htmlFor="reminder-observacoes-500">
                {t('p2Reminders.modal.notes')}
                <span style={{ fontWeight: 400, color: colors['ink-muted'], marginLeft: '6px' }}>
                  ({notes.length}/500)
                </span>
              </label>
              <textarea id="reminder-observacoes-500"
                maxLength={500}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t('p2Reminders.modal.notesPh')}
                style={textareaStyle}
              />
              <DictateButton onText={(text) => setNotes((prev) => (prev ? `${prev.trimEnd()} ${text.trim()}` : text.trim()).slice(0, 500))} fieldLabel={t('p2Reminders.modal.notes')} />
            </div>
            {people.length > 0 && (
              <fieldset className="tasks-assign" style={{ border: 'none', padding: 0, margin: 0 }}>
                <legend style={labelStyle}>{t('tasks.assign.label')}</legend>
                <GumroadText level="caption" as="p" style={{ opacity: 0.65, marginBottom: 6 }}>
                  {t('tasks.assign.hint')}
                </GumroadText>
                <Flex gap="2" wrap="wrap">
                  {people.map((p) => {
                    const on = assigneeUserId === p.userId;
                    return (
                      <button
                        key={p.userId}
                        type="button"
                        aria-pressed={on}
                        className="tasks-chip"
                        data-on={on ? 'true' : 'false'}
                        onClick={() => setAssigneeUserId(on ? null : p.userId)}
                      >
                        {chipLabel(p)}
                      </button>
                    );
                  })}
                </Flex>
              </fieldset>
            )}
            <Flex gap="2" mt="2">
              <GumroadButton variant="primary" size="md" type="submit" disabled={submitting || !title.trim() || !day}>
                {submitting ? t('p2Reminders.modal.saving') : t('p2Reminders.modal.save')}
              </GumroadButton>
              <GumroadButton variant="secondary" size="md" type="button" onClick={handleClose}>
                {t('p2Reminders.modal.cancel')}
              </GumroadButton>
            </Flex>
          </Flex>
        </form>
    </GumroadModal>
  );
};

export default CreateReminderModal;
