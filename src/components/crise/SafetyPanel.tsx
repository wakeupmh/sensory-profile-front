import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

/** Orientações curtas para risco de se machucar, e o SAMU (192). Nada além disso. */
export default function SafetyPanel() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const listId = useId();

  return (
    <div className="crise-safety">
      <button
        type="button"
        className="crise-btn crise-btn--quiet"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((value) => !value)}
      >
        {t('papeis.crise.safetyToggle')}
      </button>
      {open && (
        <div id={listId} className="crise-safety__body">
          <ul className="crise-safety__list">
            <li>{t('papeis.crise.safetyTip1')}</li>
            <li>{t('papeis.crise.safetyTip2')}</li>
            <li>{t('papeis.crise.safetyTip3')}</li>
            <li>{t('papeis.crise.safetyTip4')}</li>
          </ul>
          <a href="tel:192" className="crise-btn crise-btn--danger">
            {t('papeis.crise.safetyCall')}
          </a>
        </div>
      )}
    </div>
  );
}
