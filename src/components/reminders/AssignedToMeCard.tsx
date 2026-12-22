import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Flex } from '@radix-ui/themes';
import { useTranslation } from 'react-i18next';
import GumroadButton from '../design-system/GumroadButton';
import GumroadCard from '../design-system/GumroadCard';
import GumroadHeading, { GumroadText } from '../design-system/GumroadHeading';
import { reminderApi } from '../../services/api';
import { useAuthContext } from '../../context/AuthContext';
import type { AssignedReminder } from '../../types/reminders';
import { compareReminderWhen, formatReminderWhen } from '../../utils/reminderDate';
import { spacing } from '../../theme/tokens';
import '../../styles/tasks.css';

/**
 * "Combinado com você": lembretes que ficaram com a pessoa logada, de qualquer
 * criança que ela acompanha. Ainda não montado em nenhuma tela (Home fica com
 * outro lote); exportado para ser encaixado depois.
 */
/** `quiet`: na Home, só aparece quando há algo combinado (nada de vazio, carregando ou erro). */
const AssignedToMeCard: React.FC<{ quiet?: boolean }> = ({ quiet = false }) => {
  const { t, i18n } = useTranslation();
  const { getToken } = useAuthContext();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;

  const [items, setItems] = useState<AssignedReminder[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const token = await getTokenRef.current();
      setItems((await reminderApi.assignedToMe(token)).sort(compareReminderWhen));
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const markDone = async (item: AssignedReminder) => {
    setBusyId(item.id);
    setActionError(null);
    try {
      const token = await getTokenRef.current();
      await reminderApi.markAssignedDone(token, item.id);
      setItems((prev) => prev.filter((r) => r.id !== item.id));
    } catch {
      setActionError(t('tasks.mine.doneError'));
    } finally {
      setBusyId(null);
    }
  };

  if (quiet && (loading || loadError || items.length === 0)) return null;

  return (
    <GumroadCard color="cream" shadow="md" padding="lg" style={{ marginBottom: spacing.lg }}>
      <GumroadHeading level="title-md" as="h2" style={{ marginBottom: 4 }}>{t('tasks.mine.title')}</GumroadHeading>
      <GumroadText level="body-sm" as="p" style={{ opacity: 0.75, marginBottom: spacing.sm }}>{t('tasks.mine.intro')}</GumroadText>

      {loading ? (
        <GumroadText level="body-sm" as="p" style={{ opacity: 0.6 }}>{t('tasks.mine.loading')}</GumroadText>
      ) : loadError ? (
        <Flex align="center" gap="3" wrap="wrap">
          <GumroadText level="body-sm" as="span" role="alert">{t('tasks.mine.loadError')}</GumroadText>
          <GumroadButton variant="secondary" size="sm" onClick={load}>{t('tasks.mine.retry')}</GumroadButton>
        </Flex>
      ) : items.length === 0 ? (
        <GumroadText level="body-sm" as="p" style={{ opacity: 0.7, fontStyle: 'italic' }}>{t('tasks.mine.empty')}</GumroadText>
      ) : (
        <Flex direction="column" gap="2">
          {items.map((item) => (
            <div key={item.id} className="tasks-mine__item">
              <div className="tasks-mine__body">
                <GumroadText level="body-sm" as="p" style={{ fontWeight: 600, wordBreak: 'break-word' }}>{item.title}</GumroadText>
                <GumroadText level="caption" as="p" style={{ opacity: 0.7 }}>
                  {t('tasks.mine.childAndDate', { child: item.childFirstName, date: formatReminderWhen(item, i18n.language) })}
                </GumroadText>
              </div>
              <GumroadButton
                variant="primary"
                size="sm"
                onClick={() => markDone(item)}
                disabled={busyId === item.id}
                aria-label={t('tasks.mine.doneAria', { title: item.title })}
              >
                {t('tasks.mine.done')}
              </GumroadButton>
            </div>
          ))}
        </Flex>
      )}

      {actionError && (
        <GumroadText level="body-sm" as="p" role="alert" style={{ marginTop: spacing.sm }}>{actionError}</GumroadText>
      )}
    </GumroadCard>
  );
};

export default AssignedToMeCard;
