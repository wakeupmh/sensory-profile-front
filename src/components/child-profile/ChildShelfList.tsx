import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PlusIcon } from '@radix-ui/react-icons';
import type { ChildShelf } from '../../types/child';
import GumroadButton from '../design-system/GumroadButton';
import GumroadModal from '../design-system/GumroadModal';
import { addLinks, shelfRows } from './childShelf';
import './childShelf.css';

interface ChildShelfListProps {
  childId: string;
  childName: string;
  shelf: ChildShelf;
  onAddReminder: () => void;
}

/** O que a criança já tem, uma linha por assunto; o resto espera atrás de "Adicionar". */
export default function ChildShelfList({ childId, childName, shelf, onAddReminder }: ChildShelfListProps) {
  const { t } = useTranslation();
  const [adding, setAdding] = useState(false);
  const rows = shelfRows(shelf, childId);

  return (
    <section aria-label={t('childHub.shelf', { name: childName })} className="child-shelf">
      {rows.length === 0 ? (
        <div className="child-shelf__empty">
          <p>{t('childHub.empty')}</p>
          <Link to="/falar" className="vela-quiet-link">{t('tell.nav')}</Link>
        </div>
      ) : (
        <ul className="child-list">
          {rows.map((row) => (
            <li key={row.id}>
              <Link to={row.to} className="vela-row-link">
                <span className="child-row__title">{t(`childHub.rows.${row.id}`)}</span>{' '}
                <span className="child-row__facts">{row.facts.map(({ key, count }) => t(`childHub.facts.${key}`, { count })).join(' · ')}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <GumroadButton variant="secondary" size="md" onClick={() => setAdding(true)} style={{ marginTop: 16 }}>
        <PlusIcon aria-hidden="true" />
        {t('childHub.add')}
      </GumroadButton>

      <GumroadModal open={adding} onClose={() => setAdding(false)} title={t('childHub.addTitle')}>
        <ul className="child-list">
          <li>
            <button type="button" className="vela-row-link child-row__button" onClick={() => { setAdding(false); onAddReminder(); }}>
              <span className="child-row__title">{t('childHub.addItems.reminder')}</span>
            </button>
          </li>
          {addLinks(childId).map(({ id, to }) => (
            <li key={id}>
              <Link to={to} className="vela-row-link" onClick={() => setAdding(false)}>
                <span className="child-row__title">{t(`childHub.addItems.${id}`)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </GumroadModal>
    </section>
  );
}
