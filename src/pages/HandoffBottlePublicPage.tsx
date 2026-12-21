import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { isAxiosError } from 'axios';
import { handoffBottleApi } from '../services/api';
import type { BottleReply, PublicHandoffBottle } from '../services/api';
import LoadingSpinner from '../components/LoadingSpinner';
import SharedPageFrame from '../components/brand/SharedPageFrame';
import BottleSea from '../components/bottles/BottleSea';
import GumroadButton from '../components/design-system/GumroadButton';
import { handoffItemText } from '../components/handoff/handoffText';
import '../components/bottles/bottles.css';

const REPLIES: readonly BottleReply[] = ['read', 'helped', 'could_not'];

/** /g/:token: o turno que alguém mandou. Sem conta; lê e responde com um toque. */
export default function HandoffBottlePublicPage() {
  const { token = '' } = useParams();
  const { t } = useTranslation();
  const [state, setState] = useState<'loading' | 'ready' | 'gone' | 'offline'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [bottle, setBottle] = useState<PublicHandoffBottle | null>(null);
  const [reply, setReply] = useState<BottleReply | null>(null);
  const [justSent, setJustSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const ctrl = new AbortController();
    setState('loading');
    handoffBottleApi
      .getPublic(token, ctrl.signal)
      .then((b) => {
        setBottle(b);
        setReply(b.reply);
        setState('ready');
      })
      .catch((err: unknown) => {
        if (ctrl.signal.aborted) return;
        const code = isAxiosError(err) ? err.response?.status : undefined;
        setState(code === 404 || code === 410 ? 'gone' : 'offline');
      });
    return () => ctrl.abort();
  }, [token, attempt]);

  const send = async (r: BottleReply) => {
    if (sending) return;
    setSending(true);
    setFailed(false);
    try {
      await handoffBottleApi.replyPublic(token, r);
      setReply(r);
      setJustSent(true);
    } catch {
      setFailed(true);
    } finally {
      setSending(false);
    }
  };

  if (state === 'loading') return <SharedPageFrame maxWidth={560}><LoadingSpinner /></SharedPageFrame>;
  if (state === 'offline') {
    return (
      <SharedPageFrame maxWidth={560}>
        <p role="alert" className="sf-public__message">{t('bottles.public.offline')}</p>
        <GumroadButton variant="primary" onClick={() => setAttempt((n) => n + 1)}>{t('home.retry')}</GumroadButton>
      </SharedPageFrame>
    );
  }
  if (state === 'gone' || !bottle) {
    return <SharedPageFrame maxWidth={560}><p className="sf-public__message">{t('bottles.public.gone')}</p></SharedPageFrame>;
  }

  return (
    <SharedPageFrame maxWidth={560} title={t('bottles.public.title', { name: bottle.childFirstName })} subtitle={t('bottles.public.for', { who: bottle.recipientLabel })}>
      <div className="sf-public">
        {bottle.lines.length > 0 && (
          <ul className="bottle-list">
            {bottle.lines.map((item, i) => (
              <li key={i} className="bottle-row" style={{ fontSize: 18, lineHeight: 1.45, padding: '12px 0' }}>{handoffItemText(item, t)}</li>
            ))}
          </ul>
        )}
        {bottle.note && <p className="bottle-note" style={{ marginTop: 0 }}>{bottle.note}</p>}

        {justSent && <BottleSea mode="leaving" />}
        <div role="group" aria-labelledby="bottle-reply">
          <p id="bottle-reply" role="status" style={{ margin: '4px 0 12px', fontWeight: 700, fontSize: 18 }}>
            {reply ? t('bottles.public.thanks') : t('bottles.public.ask')}
          </p>
          <div className="sf-public__options">
            {REPLIES.map((r) => (
              <button key={r} type="button" className="sf-public__option" style={{ minHeight: 56, fontSize: 18 }} aria-pressed={reply === r} disabled={sending} onClick={() => void send(r)}>
                {t(`bottles.reply.${r}`)}
              </button>
            ))}
          </div>
        </div>
        {reply === 'could_not' && <p className="bottle-muted">{t('bottles.public.couldNot')}</p>}
        {failed && <p role="alert" style={{ margin: 0 }}>{t('bottles.public.error')}</p>}
        <p className="sf-public__privacy">{t('bottles.public.privacy')}</p>
      </div>
    </SharedPageFrame>
  );
}
