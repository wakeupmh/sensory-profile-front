import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Box, Flex } from '@radix-ui/themes';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../context/ToastContext';
import { CalendarIcon, CheckIcon, Cross2Icon, ExclamationTriangleIcon, Pencil1Icon, PlusIcon } from '@radix-ui/react-icons';
import { reminderApi } from '../../services/api';
import { useAuthContext } from '../../context/AuthContext';
import type { CreateReminderPayload, UpcomingReminder } from '../../types/reminders';
import { REMINDER_ORIGIN_ICONS } from '../../types/reminders';
import type { ReminderPerson } from '../../types/reminders';
import '../../styles/tasks.css';
import { borders, colors, radii, shadows } from '../../theme/tokens';
import { generateICS, downloadICS } from '../../utils/ics';
import GumroadCard from '../design-system/GumroadCard';
import GumroadButton from '../design-system/GumroadButton';
import GumroadHeading, { GumroadText } from '../design-system/GumroadHeading';
import LoadingSpinner from '../LoadingSpinner';
import CreateReminderModal, { type ReminderDraft } from './CreateReminderModal';
import { compareReminderWhen, formatReminderWhen, reminderIcsTimes } from '../../utils/reminderDate';

interface RemindersWidgetProps {
  childId: string;
  days?: number;
  /** Sem lembretes, não ocupa a tela; muda o número para abrir o formulário de um novo. */
  onlyWithContent?: { createSignal: number };
}

const RemindersWidget: React.FC<RemindersWidgetProps> = ({ childId, days = 14, onlyWithContent }) => {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const { getToken } = useAuthContext();
  const [reminders, setReminders] = useState<UpcomingReminder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [completingIds, setCompletingIds] = useState<Set<string>>(new Set());
  const [busyId, setBusyId] = useState<string | null>(null);
  const [people, setPeople] = useState<ReminderPerson[]>([]);
  const [onlyMine, setOnlyMine] = useState(false);
  const [editing, setEditing] = useState<ReminderDraft | null>(null);

  const fetchReminders = useCallback(async () => {
    if (!childId) return;
    try {
      setLoading(true);
      setError(null);
      const token = await getToken();
      const data = await reminderApi.getUpcoming(token, childId, days);
      setReminders(data);
    } catch {
      setError(t('p2Reminders.loadError'));
    } finally {
      setLoading(false);
    }
  }, [childId, days, getToken, t]);

  useEffect(() => {
    fetchReminders();
  }, [fetchReminders]);

  // Quem pode cuidar disso. Se falhar, a lista segue sem os chips de responsável.
  useEffect(() => {
    if (!childId) return;
    let cancelled = false;
    (async () => {
      try {
        const token = await getToken();
        const list = await reminderApi.people(token, childId);
        if (!cancelled) setPeople(list);
      } catch {
        if (!cancelled) setPeople([]);
      }
    })();
    return () => { cancelled = true; };
  }, [childId, getToken]);

  const createSignal = onlyWithContent?.createSignal ?? 0;
  useEffect(() => {
    if (createSignal > 0) setModalOpen(true);
  }, [createSignal]);

  const meId = people.find((p) => p.isMe)?.userId ?? null;

  const sorted = useMemo(
    () => [...reminders]
      .filter((r) => !onlyMine || (meId !== null && r.assigneeUserId === meId))
      .sort(compareReminderWhen),
    [reminders, onlyMine, meId],
  );

  /** "com você", "com Ana" ou "com o responsável principal". Null quando não há responsável. */
  const withLabel = (item: UpcomingReminder): string | null => {
    if (!item.assigneeUserId) return null;
    if (item.assigneeUserId === meId) return t('tasks.with.me');
    const person = people.find((p) => p.userId === item.assigneeUserId);
    if (item.assigneeName || person?.name) return t('tasks.with.other', { name: item.assigneeName || person?.name });
    return t('tasks.with.owner');
  };

  const handleAction = (item: UpcomingReminder, status: 'done' | 'dismissed') => {
    if (item.origin !== 'manual' || busyId) return;
    setCompletingIds((prev) => new Set(prev).add(item.id));
    setBusyId(item.id);
    window.setTimeout(async () => {
      try {
        const token = await getToken();
        await reminderApi.update(token, item.id, { status });
        setReminders((prev) => prev.filter((r) => r.id !== item.id));
      } catch {
        // Erro de ação vira toast: o estado `error` esconderia a lista inteira
        toast.error(t('p2Reminders.updateError'));
        setCompletingIds((prev) => {
          const next = new Set(prev);
          next.delete(item.id);
          return next;
        });
      } finally {
        setBusyId(null);
      }
    }, 220);
  };

  const handleCreate = async (payload: CreateReminderPayload) => {
    const token = await getToken();
    if (editing) {
      const { childId: _childId, ...changes } = payload;
      void _childId;
      await reminderApi.update(token, editing.id, changes);
    } else {
      await reminderApi.create(token, payload);
    }
    await fetchReminders();
  };

  /** Abre o lembrete para editar: busca as observações, que a lista não traz. */
  const openEdit = async (item: UpcomingReminder) => {
    let notes = item.notes ?? null;
    try {
      const token = await getToken();
      notes = (await reminderApi.get(token, item.id)).notes ?? null;
    } catch {
      /* sem rede: edita com o que a lista já tem */
    }
    setEditing({ id: item.id, title: item.title, dueAt: item.dueAt, hasTime: item.hasTime, notes, assigneeUserId: item.assigneeUserId ?? null });
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditing(null);
  };

  // O filtro aparece sempre que a família tem uma pessoa para cuidar (mesmo sem nada atribuído ainda).
  const showMineFilter = meId !== null;

  const handleAddToCalendar = (item: UpcomingReminder) => {
    const ics = generateICS({
      uid: item.id,
      title: item.title,
      description: t(`p2Reminders.origin.${item.origin}`),
      ...reminderIcsTimes(item),
    });
    downloadICS(t('p2Reminders.icsName', { id: item.id }), ics);
  };

  if (!childId) return null;

  const modal = (
    <CreateReminderModal
      isOpen={modalOpen}
      onClose={closeModal}
      childId={childId}
      onSubmit={handleCreate}
      people={people}
      editing={editing}
    />
  );
  if (onlyWithContent && !error && reminders.length === 0) return modal;

  return (
    <GumroadCard color="cream" shadow="md" padding="lg">
      <Flex justify="between" align="center" mb="3" gap="2">
        <GumroadHeading level="title-md" as="h2">
          {t('p2Reminders.title')}
        </GumroadHeading>
        <GumroadButton variant="secondary" size="sm" onClick={() => setModalOpen(true)}>
          <PlusIcon />
          {t('p2Reminders.new')}
        </GumroadButton>
      </Flex>

      {loading ? (
        <LoadingSpinner size="medium" text={t('p2Reminders.loading')} />
      ) : error ? (
        <Flex align="center" gap="3" wrap="wrap" role="alert" style={{ color: colors.error }}>
          <Flex align="center" gap="2">
            <ExclamationTriangleIcon />
            <GumroadText level="body-sm" as="span">{error}</GumroadText>
          </Flex>
          <GumroadButton variant="secondary" size="sm" onClick={fetchReminders}>
            {t('p2Reminders.retry')}
          </GumroadButton>
        </Flex>
      ) : (
        <>
        {showMineFilter && (
          <Flex gap="2" wrap="wrap" mb="3">
            <button
              type="button"
              className="tasks-chip"
              aria-pressed={onlyMine}
              aria-label={t('tasks.filter.mineAria')}
              data-on={onlyMine ? 'true' : 'false'}
              onClick={() => setOnlyMine((v) => !v)}
            >
              {t('tasks.filter.mine')}
            </button>
          </Flex>
        )}
        {sorted.length === 0 ? (
          <GumroadText level="body-sm" as="p" style={{ opacity: 0.6, fontStyle: 'italic' }}>
            {onlyMine ? t('tasks.filter.mineEmpty') : t('p2Reminders.empty', { days })}
          </GumroadText>
        ) : (
        <Flex direction="column" gap="2">
          {sorted.map((item) => {
            const isCompleting = completingIds.has(item.id);
            return (
              <Flex
                key={item.id}
                align="center"
                gap="3"
                style={{
                  background: colors.surface,
                  border: borders.default,
                  borderRadius: radii.md,
                  padding: '12px 14px',
                  boxShadow: shadows['card-sm'],
                  opacity: isCompleting ? 0.5 : 1,
                  transition: 'opacity 0.2s ease',
                }}
              >
                {item.origin === 'manual' ? (
                  <button
                    type="button"
                    onClick={() => handleAction(item, 'done')}
                    aria-label={t('p2Reminders.done')}
                    disabled={isCompleting}
                    style={{
                      width: '28px',
                      height: '28px',
                      flexShrink: 0,
                      borderRadius: radii.full,
                      border: borders.default,
                      backgroundColor: isCompleting ? colors['brand-mint'] : colors.canvas,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {isCompleting && <CheckIcon />}
                  </button>
                ) : (
                  <span aria-hidden="true" style={{ fontSize: '18px', flexShrink: 0 }}>{REMINDER_ORIGIN_ICONS[item.origin]}</span>
                )}

                <Box style={{ flex: 1, minWidth: 0 }}>
                  <GumroadText
                    level="body-sm"
                    as="p"
                    style={{
                      fontWeight: 600,
                      textDecoration: isCompleting ? 'line-through' : 'none',
                      transition: 'text-decoration 0.2s ease',
                      wordBreak: 'break-word',
                    }}
                  >
                    {item.title}
                  </GumroadText>
                  <Flex align="center" gap="2" wrap="wrap">
                    <GumroadText level="caption" as="span" style={{ opacity: 0.65 }}>
                      {formatReminderWhen(item, i18n.language)}
                    </GumroadText>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        fontSize: '11px',
                        fontWeight: 700,
                        padding: '2px 8px',
                        borderRadius: radii.pill,
                        border: borders.default,
                        backgroundColor: item.origin === 'manual' ? colors['brand-lavender'] : colors['surface-cream'],
                      }}
                    >
                      <span aria-hidden="true">{REMINDER_ORIGIN_ICONS[item.origin]}</span> {t(`p2Reminders.origin.${item.origin}`)}
                    </span>
                    {withLabel(item) && (
                      <GumroadText level="caption" as="span" style={{ fontWeight: 600 }}>
                        {withLabel(item)}
                      </GumroadText>
                    )}
                  </Flex>
                </Box>

                <button
                  type="button"
                  onClick={() => handleAddToCalendar(item)}
                  aria-label={t('p2Reminders.addToCalendar')}
                  title={t('p2Reminders.addToCalendar')}
                  style={{
                    width: '28px',
                    height: '28px',
                    flexShrink: 0,
                    borderRadius: radii.md,
                    border: borders.default,
                    backgroundColor: colors.canvas,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <CalendarIcon />
                </button>

                {item.origin === 'manual' && (
                  <button
                    type="button"
                    onClick={() => void openEdit(item)}
                    aria-label={t('tasks.edit.aria', { title: item.title })}
                    title={t('tasks.edit.title')}
                    disabled={isCompleting}
                    style={{
                      width: '28px',
                      height: '28px',
                      flexShrink: 0,
                      borderRadius: radii.md,
                      border: borders.default,
                      backgroundColor: colors.canvas,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Pencil1Icon />
                  </button>
                )}

                {item.origin === 'manual' && (
                  <button
                    type="button"
                    onClick={() => handleAction(item, 'dismissed')}
                    aria-label={t('p2Reminders.dismiss')}
                    disabled={isCompleting}
                    style={{
                      width: '28px',
                      height: '28px',
                      flexShrink: 0,
                      borderRadius: radii.md,
                      border: borders.default,
                      backgroundColor: colors.canvas,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Cross2Icon />
                  </button>
                )}
              </Flex>
            );
          })}
        </Flex>
        )}
        </>
      )}

      {modal}
    </GumroadCard>
  );
};

export default RemindersWidget;
