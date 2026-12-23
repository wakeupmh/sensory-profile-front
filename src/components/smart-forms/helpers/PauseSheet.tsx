import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BellIcon } from '@radix-ui/react-icons';
import GumroadModal from '../../design-system/GumroadModal';
import NotifyHere from '../../reminders/NotifyHere';
import GumroadButton from '../../design-system/GumroadButton';
import { useToast } from '../../../context/ToastContext';

/** 20:00 today, or tomorrow when today's has passed (or is under an hour away). */
export function reminderTimes(now = new Date()): { today: Date | null; tomorrow: Date } {
  const today = new Date(now);
  today.setHours(20, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  return { today: today.getTime() - now.getTime() > 60 * 60 * 1000 ? today : null, tomorrow };
}

interface PauseSheetProps {
  open: boolean;
  onClose: () => void;
  formTitle: string;
  remaining: number;
  minutes: number;
  onRemind: (title: string, dueAt: Date) => Promise<void>;
  onLeave: () => void;
}

/** "Continuar depois": everything is saved; optionally a reminder at 8 pm. */
export default function PauseSheet({ open, onClose, formTitle, remaining, minutes, onRemind, onLeave }: PauseSheetProps) {
  const { t } = useTranslation();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const { today, tomorrow } = reminderTimes();

  const remind = async (dueAt: Date, when: string) => {
    setBusy(true);
    try {
      await onRemind(t('formHelp.pause.reminderTitle', { title: formTitle }), dueAt);
      toast.success(t('formHelp.pause.reminded', { when }));
      onLeave();
    } catch {
      toast.error(t('formHelp.pause.error'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <GumroadModal open={open} onClose={onClose} title={t('formHelp.pause.title')} variant="sheet" closeDisabled={busy}>
      <div className="sf-share">
        <p className="sf-share__muted">
          {t('formHelp.pause.body', {
            count: remaining,
            time: t('smartForms.simple.minutesLeft', { count: minutes }),
          })}
        </p>
        <div className="sf-pause__buttons">
          {today && (
            <GumroadButton variant="primary" disabled={busy} onClick={() => void remind(today, t('formHelp.pause.today'))}>
              <BellIcon aria-hidden /> {t('formHelp.pause.remindToday')}
            </GumroadButton>
          )}
          <GumroadButton
            variant={today ? 'secondary' : 'primary'}
            disabled={busy}
            onClick={() => void remind(tomorrow, t('formHelp.pause.tomorrow'))}
          >
            <BellIcon aria-hidden /> {t('formHelp.pause.remindTomorrow')}
          </GumroadButton>
          <NotifyHere />
          <button type="button" className="vela-text-action" disabled={busy} onClick={onLeave}>
            {t('formHelp.pause.noReminder')}
          </button>
          <button type="button" className="vela-text-action" disabled={busy} onClick={onClose}>
            {t('formHelp.pause.stay')}
          </button>
        </div>
      </div>
    </GumroadModal>
  );
}
