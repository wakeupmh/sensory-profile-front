import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuthContext } from '../../context/AuthContext';
import { bottleApi } from '../../services/api';
import type { Bottle } from '../../services/api';
import { formatDateTime } from '../../utils/date';
import type { MomentSlotProps } from '../dashboard/momentSlot';
import GumroadButton from '../design-system/GumroadButton';
import BottleSea from './BottleSea';
import { isBottleSnoozed, snoozeBottle } from './snooze';

/**
 * Uma garrafa que a própria pessoa guardou chegou à praia. Mostra só a data:
 * o texto vem quando ela escolhe abrir. Não diz por que apareceu hoje.
 */
export default function AshoreCard({ active = true, onAvailability }: MomentSlotProps) {
  const { t, i18n } = useTranslation();
  const { getToken } = useAuthContext();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const reportRef = useRef(onAvailability);
  reportRef.current = onAvailability;
  const [bottle, setBottle] = useState<Bottle | null>(null);
  const [body, setBody] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (isBottleSnoozed()) {
      reportRef.current?.(false);
      return;
    }
    const ctrl = new AbortController();
    (async () => {
      let found: Bottle | null = null;
      try {
        found = (await bottleApi.shelf(await getTokenRef.current(), ctrl.signal)).ashore ?? null;
      } catch {
        // Opcional no Início: uma falha só a esconde.
      }
      if (ctrl.signal.aborted) return;
      setBottle(found);
      reportRef.current?.(found !== null);
    })();
    return () => ctrl.abort();
  }, []);

  if (!active || !bottle) return null;

  const open = async () => {
    setBusy(true);
    setFailed(false);
    try {
      setBody((await bottleApi.open(await getTokenRef.current(), bottle.id)).body);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  const later = () => {
    snoozeBottle();
    setBottle(null);
  };
  const date = formatDateTime(bottle.createdAt, i18n.language, { day: 'numeric', month: 'long' });

  return (
    <section className="bottle-card" aria-labelledby="ashore-title" data-testid="bottle-ashore">
      <BottleSea mode="ashore" />
      <h2 id="ashore-title" className="bottle-card__title">{t('bottles.ashore.title')}</h2>
      <p className="bottle-muted">{t('bottles.ashore.body', { date })}</p>
      <div aria-live="polite">{body !== null && <p className="bottle-note">{body}</p>}</div>
      {failed && <p role="alert" className="bottle-muted">{t('bottles.openError')}</p>}
      <div className="bottle-actions">
        {body === null ? (
          <>
            <GumroadButton variant="primary" size="md" loading={busy} onClick={() => void open()}>{t('bottles.open')}</GumroadButton>
            <button type="button" className="vela-quiet-link" onClick={later}>{t('bottles.ashore.later')}</button>
          </>
        ) : (
          <button type="button" className="vela-quiet-link" onClick={() => setBottle(null)}>{t('bottles.ashore.back')}</button>
        )}
      </div>
    </section>
  );
}
