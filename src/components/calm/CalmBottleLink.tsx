import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuthContext } from '../../context/AuthContext';
import { bottleApi } from '../../services/api';

/** No dia difícil: uma linha quieta, só se houver uma garrafa na praia. Quem quiser, abre. */
export default function CalmBottleLink() {
  const { t } = useTranslation();
  const { getToken } = useAuthContext();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const [ashore, setAshore] = useState(false);

  useEffect(() => {
    const ctrl = new AbortController();
    (async () => {
      try {
        const shelf = await bottleApi.shelf(await getTokenRef.current(), ctrl.signal);
        if (!ctrl.signal.aborted) setAshore(Boolean(shelf.ashore));
      } catch {
        /* opcional: sem garrafa, a tela segue simples */
      }
    })();
    return () => ctrl.abort();
  }, []);

  if (!ashore) return null;
  return (
    <p className="calm-home__lead">
      <Link to="/garrafas" style={{ color: 'inherit' }}>{t('bottles.calmLink')}</Link>
    </p>
  );
}
