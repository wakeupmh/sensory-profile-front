import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuthContext } from '../../context/AuthContext';
import { notificationApi } from '../../services/api';
import '../../styles/tasks.css';
import { getCurrentPushSubscription, getPushPermissionState, subscribeToPush } from '../../services/pushNotifications';

type State = 'checking' | 'on' | 'off' | 'blocked' | 'email';

/**
 * Embaixo da hora de um lembrete: este aparelho vai avisar? Se não vai, dá
 * para ligar aqui, em vez de descobrir quando o lembrete não tocar.
 */
export default function NotifyHere() {
  const { t } = useTranslation();
  const { getToken } = useAuthContext();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const [state, setState] = useState<State>('checking');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      let next: State = 'email';
      try {
        const permission = getPushPermissionState();
        if (permission === 'denied') next = 'blocked';
        else if (permission !== 'unsupported') {
          const [subscription, key] = await Promise.all([
            // Só pergunta ao service worker quando já houve permissão: sem ele registrado, `ready` nunca volta.
            permission === 'granted' ? getCurrentPushSubscription() : null,
            notificationApi.getPushPublicKey(await getTokenRef.current()),
          ]);
          if (key) next = subscription ? 'on' : 'off';
        }
      } catch {
        /* sem resposta: não promete aviso no aparelho */
      }
      if (!cancelled) setState(next);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const turnOn = async () => {
    setBusy(true);
    setFailed(false);
    try {
      await subscribeToPush(await getTokenRef.current());
      setState('on');
    } catch {
      if (getPushPermissionState() === 'denied') setState('blocked');
      else setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  if (state === 'checking') return null;
  return (
    <p className="notify-here" role="status">
      {t(`reminderTime.${state}`)}
      {state === 'off' && (
        <button type="button" className="vela-quiet-link" disabled={busy} onClick={() => void turnOn()}>
          {t(busy ? 'reminderTime.turningOn' : 'reminderTime.turnOn')}
        </button>
      )}
      {failed && <span role="alert">{t('reminderTime.failed')}</span>}
    </p>
  );
}
