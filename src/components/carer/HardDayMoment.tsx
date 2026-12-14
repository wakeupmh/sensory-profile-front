import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Flex } from '@radix-ui/themes';
import GumroadModal from '../design-system/GumroadModal';
import GumroadButton from '../design-system/GumroadButton';
import { GumroadText } from '../design-system/GumroadHeading';
import { useToast } from '../../context/ToastContext';
import { addHardDayReminder, HARD_DAY_EVENT, HardDayDetail } from '../../utils/hardDay';
import { spacing } from '../../theme/tokens';
import { useAuthContext } from '../../context/AuthContext';
import { learningApi } from '../../services/api';
import type { Learning } from '../../types/learnings';
import { confirmTap } from '../../utils/haptics';
import { useCalmMode } from '../calm/useCalmMode';

/** How many strategies to offer: enough to choose, few enough to read mid-crisis. */
const WORKED_MAX = 2;

/**
 * The calm moment after a crisis log: one kind line, an optional box-breathing
 * circle (static under reduced motion), and two ways out. Mounted once in the
 * Layout; opened by `announceHardDay`, which fires only after the save.
 */
export default function HardDayMoment() {
  const { t } = useTranslation();
  const toast = useToast();
  const [detail, setDetail] = useState<HardDayDetail | null>(null);
  const [breathing, setBreathing] = useState(false);
  const { getToken } = useAuthContext();
  const calm = useCalmMode();
  const [worked, setWorked] = useState<Learning[]>([]);
  const [usedIds, setUsedIds] = useState<string[]>([]);

  // What already worked with this child, most used first. Offline or failing:
  // the moment simply stays as it was.
  const childId = detail?.childId;
  useEffect(() => {
    setWorked([]);
    setUsedIds([]);
    if (!childId) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const token = await getToken();
        const page = await learningApi.list(
          token,
          { childId, outcome: 'effective', status: 'active', page: 1, limit: 20 },
          controller.signal,
        );
        const best = [...(page.data ?? [])]
          .sort((a, b) => b.appliedCount - a.appliedCount)
          .slice(0, WORKED_MAX);
        if (!controller.signal.aborted) setWorked(best);
      } catch {
        /* nothing to offer */
      }
    })();
    return () => controller.abort();
  }, [childId, getToken]);

  const markUsed = async (learning: Learning) => {
    setUsedIds((ids) => [...ids, learning.id]);
    confirmTap();
    try {
      await learningApi.apply(await getToken(), learning.id);
    } catch {
      setUsedIds((ids) => ids.filter((id) => id !== learning.id));
      toast.error(t('hardDay.worked.error'));
    }
  };

  useEffect(() => {
    const onHardDay = (e: Event) => {
      setBreathing(false);
      setDetail((e as CustomEvent<HardDayDetail>).detail ?? {});
    };
    window.addEventListener(HARD_DAY_EVENT, onHardDay);
    return () => window.removeEventListener(HARD_DAY_EVENT, onHardDay);
  }, []);

  const close = () => setDetail(null);
  const later = () => {
    addHardDayReminder(detail?.logId);
    close();
    toast.info(t('hardDay.reminderSaved'));
  };
  const simplifyToday = () => {
    calm.turnOn();
    close();
    toast.info(t('calm.hardDay.simplified'));
  };

  return (
    <GumroadModal open={detail !== null} onClose={close} title={t('hardDay.title')} variant="center" maxWidth="420px">
      <div className="hard-day" data-testid="hard-day-moment">
        <GumroadText level="body-lg" as="p" style={{ textAlign: 'center', margin: `${spacing.sm} 0 ${spacing.md}` }}>
          {t('hardDay.line')}
        </GumroadText>
        {worked.length > 0 && (
          <section className="hard-day__worked" aria-labelledby="hard-day-worked-title">
            <h3 id="hard-day-worked-title" className="hard-day__worked-title">
              {t('hardDay.worked.title')}
            </h3>
            <ul>
              {worked.map((learning) => {
                const used = usedIds.includes(learning.id);
                return (
                  <li key={learning.id} className="hard-day__worked-item">
                    <div>
                      <strong>{learning.title}</strong>
                      {learning.actionTaken ? <p>{learning.actionTaken}</p> : learning.summary ? <p>{learning.summary}</p> : null}
                    </div>
                    <button
                      type="button"
                      className="vela-text-action"
                      disabled={used}
                      aria-pressed={used}
                      onClick={() => void markUsed(learning)}
                    >
                      {used ? t('hardDay.worked.used') : t('hardDay.worked.useNow')}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
        {breathing ? (
          <div className="hard-day__breath" role="img" aria-label={t('hardDay.breathLabel')}>
            <span className="hard-day__circle" aria-hidden="true" />
            <GumroadText level="body-sm" as="p" className="hard-day__steps">
              {t('hardDay.breathSteps')}
            </GumroadText>
          </div>
        ) : (
          <Flex justify="center" mb="4">
            <GumroadButton variant="ghost" size="md" onClick={() => setBreathing(true)}>
              {t('hardDay.breathe')}
            </GumroadButton>
          </Flex>
        )}
        <Flex direction="column" gap="2" mt="3">
          <GumroadButton variant="secondary" size="md" onClick={simplifyToday}>
            {t('calm.hardDay.simplify')}
          </GumroadButton>
          <GumroadButton variant="secondary" size="md" onClick={later}>
            {t('hardDay.later')}
          </GumroadButton>
          <GumroadButton variant="primary" size="md" onClick={close}>
            {t('hardDay.back')}
          </GumroadButton>
        </Flex>
      </div>
    </GumroadModal>
  );
}
