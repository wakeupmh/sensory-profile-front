import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import OneTapLogSheet from '../logs/OneTapLogSheet';
import type { ChildData } from '../../services/api';
import CalmMedicationsCard from './CalmMedicationsCard';
import CalmHelpSheet from './CalmHelpSheet';
import '../../styles/calm.css';

/**
 * The home on a hard day: three big cards and nothing else. Crisis log,
 * today's medication, and asking for help. Everything else waits for tomorrow.
 */
export default function CalmHome({ childrenList }: { childrenList: ChildData[] }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [logOpen, setLogOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const firstChild = childrenList[0];

  return (
    <div className="calm-home" data-testid="calm-home">
      <h1 className="calm-home__title">{t('calm.home.title')}</h1>
      <p className="calm-home__lead">{t('calm.home.lead')}</p>

      <div className="calm-home__cards">
        <button type="button" className="calm-card calm-card--button" onClick={() => setLogOpen(true)}>
          <span className="calm-card__title">{t('calm.home.logCrisis')}</span>
          <span className="calm-card__hint">{t('calm.home.logCrisisHint')}</span>
        </button>

        <div className="calm-card">
          <CalmMedicationsCard childrenList={childrenList} />
        </div>

        <button type="button" className="calm-card calm-card--button" onClick={() => setHelpOpen(true)}>
          <span className="calm-card__title">{t('calm.home.askHelp')}</span>
          <span className="calm-card__hint">{t('calm.home.askHelpHint')}</span>
        </button>
      </div>

      <OneTapLogSheet
        open={logOpen}
        onClose={() => setLogOpen(false)}
        childrenList={childrenList}
        onMore={(childId) => navigate(`/logs?new=${encodeURIComponent(childId)}`)}
      />
      <CalmHelpSheet open={helpOpen} onClose={() => setHelpOpen(false)} childId={firstChild?.id} />
    </div>
  );
}
