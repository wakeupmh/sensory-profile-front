import { useTranslation } from 'react-i18next';
import { useCalmMode, useCalmServerSync } from './useCalmMode';
import '../../styles/calm.css';

/** The slim line under the top of every screen while calm mode is on; also keeps devices in step. */
export default function CalmBanner() {
  const { t } = useTranslation();
  const { active, turnOff } = useCalmMode();
  useCalmServerSync();
  if (!active) return null;
  return (
    <div role="status" className="calm-banner" data-testid="calm-banner">
      <span>{t('calm.banner.on')}</span>
      <span aria-hidden="true"> · </span>
      <button type="button" className="calm-banner__action" onClick={turnOff}>
        {t('calm.banner.off')}
      </button>
    </div>
  );
}
