import { useState } from 'react';
import CalmBottleLink from './CalmBottleLink';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { ChildData } from '../../services/api';
import CalmMedicationsCard from './CalmMedicationsCard';
import CalmHelpSheet from './CalmHelpSheet';
import '../../styles/calm.css';

/**
 * The home on a hard day: three big cards and nothing else. Crisis screen,
 * today's medication, and asking for help. Everything else waits for tomorrow.
 */
export default function CalmHome({ childrenList }: { childrenList: ChildData[] }) {
  const { t } = useTranslation();
  const [helpOpen, setHelpOpen] = useState(false);
  const firstChild = childrenList[0];

  return (
    <div className="calm-home" data-testid="calm-home">
      <h1 className="calm-home__title">{t('calm.home.title')}</h1>
      <p className="calm-home__lead">{t('calm.home.lead')}</p>

      <div className="calm-home__cards">
        <Link to="/crise" className="calm-card calm-card--button" style={{ textDecoration: 'none', color: 'inherit' }}>
          <span className="calm-card__title">{t('calm.home.logCrisis')}</span>
          <span className="calm-card__hint">{t('calm.home.logCrisisHint')}</span>
        </Link>

        <div className="calm-card">
          <CalmMedicationsCard childrenList={childrenList} />
        </div>

        <button type="button" className="calm-card calm-card--button" onClick={() => setHelpOpen(true)}>
          <span className="calm-card__title">{t('calm.home.askHelp')}</span>
          <span className="calm-card__hint">{t('calm.home.askHelpHint')}</span>
        </button>
      </div>

      <p className="calm-home__lead">
        <Link to="/pausa?from=/dashboard" style={{ color: 'inherit' }}>{t('calm.home.pause')}</Link>
      </p>

      <CalmBottleLink />

      <CalmHelpSheet open={helpOpen} onClose={() => setHelpOpen(false)} childId={firstChild?.id} />
    </div>
  );
}
