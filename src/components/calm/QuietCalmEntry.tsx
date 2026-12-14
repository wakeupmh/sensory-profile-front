import { useTranslation } from 'react-i18next';
import GumroadButton from '../design-system/GumroadButton';
import { useCalmMode } from './useCalmMode';

/** The quiet entry on Home: one tap to "Hoje está difícil". */
export default function QuietCalmEntry() {
  const { t } = useTranslation();
  const { active, turnOn } = useCalmMode();
  if (active) return null;
  return (
    <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 16 }}>
      <GumroadButton variant="ghost" size="sm" onClick={turnOn}>
        {t('calm.entry.hardDay')}
      </GumroadButton>
    </div>
  );
}
