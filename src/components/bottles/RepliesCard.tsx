import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuthContext } from '../../context/AuthContext';
import { repliesApi } from '../../services/api';
import type { ReturnedReply } from '../../services/api';
import type { MomentSlotProps } from '../dashboard/momentSlot';
import { relativeTime } from '../handoff/handoffText';
import './bottles.css';

const SHOWN = 3;

/** Início: o que voltou. Quem recebeu o turno ou parte de um formulário respondeu. */
export default function RepliesCard({ active = true, onAvailability }: MomentSlotProps) {
  const { t, i18n } = useTranslation();
  const { getToken } = useAuthContext();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const reportRef = useRef(onAvailability);
  reportRef.current = onAvailability;
  const [replies, setReplies] = useState<ReturnedReply[]>([]);

  useEffect(() => {
    const ctrl = new AbortController();
    (async () => {
      let found: ReturnedReply[] = [];
      try {
        found = await repliesApi.list(await getTokenRef.current(), ctrl.signal);
      } catch {
        // Opcional no Início: uma falha só o esconde; volta na próxima visita.
      }
      if (ctrl.signal.aborted) return;
      setReplies(found);
      reportRef.current?.(found.length > 0);
    })();
    return () => ctrl.abort();
  }, []);

  if (!active || replies.length === 0) return null;
  const shown = replies.slice(0, SHOWN);

  const seen = async (list: ReturnedReply[]) => {
    const token = await getTokenRef.current();
    // Se falhar, a resposta só aparece de novo na próxima visita.
    await Promise.allSettled(list.map((r) => repliesApi.markSeen(token, r)));
  };

  return (
    <section className="bottle-card" aria-labelledby="replies-title" data-testid="replies-card">
      <h2 id="replies-title" className="bottle-card__title" style={{ marginTop: 0, marginBottom: 8 }}>{t('bottles.replies.title')}</h2>
      <ul className="bottle-list">
        {shown.map((r) => (
          <li key={`${r.kind}-${r.id}`} className="bottle-row">
            <strong>{t(r.kind === 'form' ? 'bottles.replies.form' : `bottles.replies.${r.reply ?? 'read'}`, { who: r.recipientLabel })}</strong>
            <p className="bottle-muted" style={{ marginTop: 2 }}>{r.childFirstName} · {relativeTime(r.at, new Date(), i18n.language)}</p>
            {r.kind === 'form' && r.submissionId && (
              <Link to={`/forms/${encodeURIComponent(r.submissionId)}`} className="vela-quiet-link" style={{ display: 'inline-flex', alignItems: 'center' }} onClick={() => void seen([r])}>
                {t('bottles.replies.openForm')}
              </Link>
            )}
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="vela-quiet-link"
        onClick={() => {
          setReplies([]);
          void seen(shown);
        }}
      >
        {t('bottles.replies.done')}
      </button>
    </section>
  );
}
