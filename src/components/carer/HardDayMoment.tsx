import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Flex } from '@radix-ui/themes';
import GumroadModal from '../design-system/GumroadModal';
import GumroadButton from '../design-system/GumroadButton';
import { GumroadText } from '../design-system/GumroadHeading';
import { useToast } from '../../context/ToastContext';
import { addHardDayReminder, HARD_DAY_EVENT, HardDayDetail } from '../../utils/hardDay';
import { spacing } from '../../theme/tokens';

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

  return (
    <GumroadModal open={detail !== null} onClose={close} title={t('hardDay.title')} variant="center" maxWidth="420px">
      <div className="hard-day" data-testid="hard-day-moment">
        <GumroadText level="body-lg" as="p" style={{ textAlign: 'center', margin: `${spacing.sm} 0 ${spacing.md}` }}>
          {t('hardDay.line')}
        </GumroadText>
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
