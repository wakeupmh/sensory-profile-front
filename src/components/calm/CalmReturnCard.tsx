import { useTranslation } from 'react-i18next';
import GumroadButton from '../design-system/GumroadButton';
import { GumroadText } from '../design-system/GumroadHeading';
import { useCalmMode } from './useCalmMode';
import '../../styles/calm.css';

/** Once, after the calm day ends: back to normal, or one more simple day. */
export default function CalmReturnCard() {
  const { t } = useTranslation();
  const { expired, turnOff, extend } = useCalmMode();
  if (!expired) return null;
  return (
    <section aria-labelledby="calm-return-title" className="calm-return" data-testid="calm-return">
      <h2 id="calm-return-title" className="calm-card__title">{t('calm.back.title')}</h2>
      <GumroadText level="body-sm" as="p" style={{ marginBottom: 12 }}>
        {t('calm.back.body')}
      </GumroadText>
      <div className="calm-return__actions">
        <GumroadButton variant="primary" size="md" onClick={turnOff}>
          {t('calm.back.normal')}
        </GumroadButton>
        <GumroadButton variant="secondary" size="md" onClick={extend}>
          {t('calm.back.moreDay')}
        </GumroadButton>
      </div>
    </section>
  );
}
