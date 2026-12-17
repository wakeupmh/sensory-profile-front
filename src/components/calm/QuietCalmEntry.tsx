import { useTranslation } from 'react-i18next';
import { useCalmMode } from './useCalmMode';

/** The quiet entry on Home: one tap to "Hoje está difícil". */
export default function QuietCalmEntry() {
  const { t } = useTranslation();
  const { active, turnOn } = useCalmMode();
  if (active) return null;
  return (
    <div style={{ marginBottom: 16 }}>
      <button type="button" className="vela-quiet-link" onClick={turnOn}>
        {t('calm.entry.hardDay')}
      </button>
    </div>
  );
}
