import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useCalmMode } from '../calm/useCalmMode';
import '../bottles/bottles.css';
import '../speech/speech.css';

/** Logo abaixo do céu, de dia e de noite: falar, a crise a um toque, o dia difícil e o momento bom. */
export default function HomeQuickRow() {
  const { t } = useTranslation();
  const { active, turnOn } = useCalmMode();
  return (
    <nav className="home-quick" aria-label={t('bottles.quick.label')}>
      <Link to="/falar" className="home-quick__talk press-in">{t('speech.title')}</Link>
      <Link to="/crise" className="home-quick__crisis press-in">{t('bottles.quick.crisis')}</Link>
      {!active && (
        <button type="button" className="vela-quiet-link" onClick={turnOn}>{t('calm.entry.hardDay')}</button>
      )}
      <Link to="/garrafas" className="vela-quiet-link">{t('bottles.quick.keep')}</Link>
    </nav>
  );
}
