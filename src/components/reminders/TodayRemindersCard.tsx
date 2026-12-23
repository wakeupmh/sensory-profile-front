import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuthContext } from '../../context/AuthContext';
import { reminderApi, type ChildData } from '../../services/api';
import type { UpcomingReminder } from '../../types/reminders';
import { todayLocal } from '../../utils/date';
import { compareReminderWhen, fromReminderWhen } from '../../utils/reminderDate';
import type { MomentSlotProps } from '../dashboard/momentSlot';
import GumroadButton from '../design-system/GumroadButton';
import GumroadCard from '../design-system/GumroadCard';
import GumroadHeading, { GumroadText } from '../design-system/GumroadHeading';
import { spacing } from '../../theme/tokens';
import '../../styles/tasks.css';

const MAX_CHILDREN = 3;

/** De hoje, ou que ficou de ontem. Mais velho que isso já não é "agora" e não prende o Início. */
export function dueNow(items: UpcomingReminder[], now: Date = new Date()): UpcomingReminder[] {
  const today = todayLocal(now);
  const yesterday = todayLocal(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  return items
    // O que ficou com alguém aparece em "Combinado com você", para essa pessoa.
    .filter((r) => r.origin === 'manual' && !r.assigneeUserId && [today, yesterday].includes(fromReminderWhen(r).day))
    .sort(compareReminderWhen);
}

/** Início: os lembretes de hoje, com um "Feito" em cada um. */
export default function TodayRemindersCard({ childrenList, active = true, onAvailability }: { childrenList: ChildData[] } & MomentSlotProps) {
  const { t } = useTranslation();
  const { getToken } = useAuthContext();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const reportRef = useRef(onAvailability);
  reportRef.current = onAvailability;
  const [items, setItems] = useState<UpcomingReminder[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const ids = childrenList.slice(0, MAX_CHILDREN).map((c) => c.id).join(',');

  useEffect(() => {
    const ctrl = new AbortController();
    void (async () => {
      let found: UpcomingReminder[] = [];
      try {
        const token = await getTokenRef.current();
        const lists = await Promise.all(ids.split(',').map((id) => reminderApi.getUpcoming(token, id, 1, ctrl.signal)));
        found = dueNow(lists.flat());
      } catch {
        // Opcional no Início: uma falha só o esconde.
      }
      if (ctrl.signal.aborted) return;
      setItems(found);
      reportRef.current?.(found.length > 0);
    })();
    return () => ctrl.abort();
  }, [ids]);

  if (!active || items.length === 0) return null;

  const done = async (item: UpcomingReminder) => {
    setBusyId(item.id);
    setFailed(false);
    try {
      await reminderApi.update(await getTokenRef.current(), item.id, { status: 'done' });
      setItems((prev) => prev.filter((r) => r.id !== item.id));
    } catch {
      setFailed(true);
    } finally {
      setBusyId(null);
    }
  };

  const today = todayLocal();
  const detail = (item: UpcomingReminder) => {
    const { day, time } = fromReminderWhen(item);
    const child = childrenList.length > 1 ? childrenList.find((c) => c.id === item.childId)?.name.trim().split(/\s+/)[0] : null;
    return [time, day < today ? t('tell.today.yesterday') : null, child].filter(Boolean).join(' · ');
  };

  return (
    <GumroadCard color="cream" shadow="none" padding="md" style={{ marginBottom: spacing.lg }}>
      <GumroadHeading level="title-md" as="h2" style={{ marginBottom: spacing.xs }}>{t('tell.today.title')}</GumroadHeading>
      {items.map((item) => (
        <div key={item.id} className="tasks-mine__item">
          <div className="tasks-mine__body">
            <GumroadText level="body-md" as="p" style={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{item.title}</GumroadText>
            {detail(item) && <GumroadText level="body-sm" as="p" style={{ opacity: 0.75 }}>{detail(item)}</GumroadText>}
          </div>
          <GumroadButton variant="secondary" size="sm" disabled={busyId !== null} aria-label={t('tell.today.doneAria', { title: item.title })} onClick={() => void done(item)}>
            {t('tell.today.done')}
          </GumroadButton>
        </div>
      ))}
      {failed && <GumroadText level="body-sm" as="p" role="alert">{t('tell.today.error')}</GumroadText>}
      <Link to={`/children/${encodeURIComponent(items[0].childId)}`} className="vela-text-action" style={{ paddingLeft: 0 }}>{t('tell.today.all')}</Link>
    </GumroadCard>
  );
}
