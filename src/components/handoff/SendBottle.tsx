import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuthContext } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { handoffBottleApi } from '../../services/api';
import type { HandoffBottle } from '../../services/api';
import type { CareHandoff, HandoffItemKind } from '../../types/handoff';
import { formatDateTime } from '../../utils/date';
import GumroadButton from '../design-system/GumroadButton';
import GumroadHeading from '../design-system/GumroadHeading';
import { copyText, openWhatsApp } from '../messages/shareActions';
import ConfirmRevokeDialog from '../sharing/ConfirmRevokeDialog';
import { handoffItemText } from './handoffText';
import '../bottles/bottles.css';

/** Crises e anotações dos registros não estão aqui: o servidor também as recusa. */
const SENDABLE: readonly HandoffItemKind[] = ['sleep', 'meal', 'mood', 'medication'];

/**
 * "Mandar em uma garrafa": um link para quem chega ler sem conta e responder
 * com um toque. Cada opção mostra exatamente as palavras que saem do app.
 */
export default function SendBottle({ childId, childName, handoff }: { childId: string; childName: string; handoff: CareHandoff | null }) {
  const { t, i18n } = useTranslation();
  const { getToken } = useAuthContext();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const toast = useToast();

  const [sent, setSent] = useState<HandoffBottle[]>([]);
  // A equipe lê os turnos, mas só a família manda para fora: o servidor diz quem é quem.
  const [allowed, setAllowed] = useState(false);
  const [who, setWho] = useState('');
  const [picked, setPicked] = useState<ReadonlySet<HandoffItemKind>>(new Set(['sleep', 'meal', 'mood']));
  const [withNote, setWithNote] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [link, setLink] = useState<{ id: string; url: string; who: string } | null>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const list = await handoffBottleApi.list(await getTokenRef.current(), childId, signal);
      if (signal?.aborted) return;
      setSent(list);
      setAllowed(true);
    } catch {
      /* sem acesso para mandar, ou fora do ar: copiar e compartilhar continuam ali */
    }
  }, [childId]);
  useEffect(() => {
    const ctrl = new AbortController();
    void load(ctrl.signal);
    return () => ctrl.abort();
  }, [load]);

  if (!allowed) return null;

  const groups = SENDABLE
    .map((kind) => ({ kind, items: handoff?.summary.items.filter((i) => i.kind === kind) ?? [] }))
    .filter((g) => g.items.length > 0);
  const kinds = groups.map((g) => g.kind).filter((k) => picked.has(k));
  const includeNote = withNote && Boolean(handoff?.note);
  const hasContent = kinds.length > 0 || includeNote;

  const create = async () => {
    if (!handoff || busy) return;
    if (!who.trim()) return setProblem(t('bottles.send.needWho'));
    if (!hasContent) return setProblem(t('bottles.send.needSomething'));
    setProblem(null);
    setBusy(true);
    try {
      const { token, ...bottle } = await handoffBottleApi.create(await getTokenRef.current(), childId, handoff.id, {
        recipientLabel: who.trim(), kinds, includeNote,
      });
      setLink({ id: bottle.id, url: `${window.location.origin}/g/${token}`, who: bottle.recipientLabel });
      setSent((prev) => [bottle, ...prev]);
    } catch {
      setProblem(t('bottles.send.error'));
    } finally {
      setBusy(false);
    }
  };
  const revoke = async (id: string) => {
    try {
      await handoffBottleApi.remove(await getTokenRef.current(), childId, id);
      setSent((prev) => prev.filter((b) => b.id !== id));
      if (link?.id === id) setLink(null);
    } catch {
      toast.error(t('bottles.send.revokeError'));
    }
  };
  const copy = async (url: string) => {
    if (await copyText(url)) toast.success(t('bottles.send.copied'));
    else toast.error(t('bottles.send.copyError'));
  };
  const toggle = (kind: HandoffItemKind) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (!next.delete(kind)) next.add(kind);
      return next;
    });
  const when = (iso: string) => formatDateTime(iso, i18n.language, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const status = (b: HandoffBottle) => {
    if (b.reply) return t(`bottles.reply.${b.reply}`);
    return new Date(b.expiresAt) <= new Date() ? t('bottles.send.expired') : t('bottles.send.waiting', { when: when(b.expiresAt) });
  };

  return (
    <>
      {handoff && !link && (groups.length > 0 || handoff.note) && (
        <section aria-label={t('bottles.send.title')} style={{ marginTop: 28 }}>
          <GumroadHeading level="title-md" as="h2">{t('bottles.send.title')}</GumroadHeading>
          <p className="bottle-muted">{t('bottles.send.intro')}</p>

          <label className="bottle-label" htmlFor="bottle-who">{t('bottles.send.who')}</label>
          <input id="bottle-who" className="bottle-field" style={{ minHeight: 48 }} value={who} maxLength={80} placeholder={t('bottles.send.whoPlaceholder')} autoComplete="off" onChange={(e) => setWho(e.target.value)} />

          <fieldset style={{ border: 0, margin: '18px 0 0', padding: 0 }}>
            <legend className="bottle-label" style={{ margin: '0 0 6px', padding: 0 }}>{t('bottles.send.what')}</legend>
            {groups.map(({ kind, items }) => (
              <label key={kind} className="bottle-pick">
                <input type="checkbox" checked={picked.has(kind)} onChange={() => toggle(kind)} />
                <span>{items.map((item, i) => <span key={i}>{handoffItemText(item, t)}</span>)}</span>
              </label>
            ))}
            {handoff.note && (
              <label className="bottle-pick">
                <input type="checkbox" checked={withNote} onChange={() => setWithNote((v) => !v)} />
                <span>{t('bottles.send.note', { text: handoff.note })}</span>
              </label>
            )}
          </fieldset>
          <p className="bottle-muted">{t('bottles.send.never')}</p>
          {problem && <p role="alert" style={{ margin: '12px 0 0' }}>{problem}</p>}
          <GumroadButton variant="primary" size="md" loading={busy} onClick={() => void create()} style={{ width: '100%', minHeight: 52, marginTop: 14 }}>
            {t('bottles.send.create')}
          </GumroadButton>
        </section>
      )}

      {link && (
        <section aria-label={t('bottles.send.ready', { who: link.who })} style={{ marginTop: 28 }}>
          <GumroadHeading level="title-md" as="h2">{t('bottles.send.ready', { who: link.who })}</GumroadHeading>
          <p className="bottle-muted">{t('bottles.send.readyHint')}</p>
          <div className="bottle-actions">
            <GumroadButton variant="primary" size="md" onClick={() => openWhatsApp(t('bottles.send.message', { name: childName, url: link.url }))}>
              {t('bottles.send.whatsapp')}
            </GumroadButton>
            <button type="button" className="vela-quiet-link" onClick={() => void copy(link.url)}>{t('bottles.send.copy')}</button>
          </div>
        </section>
      )}

      {sent.length > 0 && (
        <section style={{ marginTop: 28 }}>
          <GumroadHeading level="title-sm" as="h2" style={{ marginBottom: 8 }}>{t('bottles.send.sentTitle')}</GumroadHeading>
          <ul className="bottle-list">
            {sent.map((b) => (
              <li key={b.id} className="bottle-row">
                <div className="bottle-row__line">
                  <span>
                    <strong>{b.recipientLabel}</strong>
                    <span className="bottle-muted" style={{ display: 'block', marginTop: 2 }}>{status(b)}</span>
                  </span>
                  <ConfirmRevokeDialog
                    trigger={<button type="button" className="vela-quiet-link" aria-label={t('bottles.send.revokeFrom', { who: b.recipientLabel })}>{t('bottles.send.revoke')}</button>}
                    who={b.recipientLabel}
                    what=""
                    title={t('bottles.send.revokeTitle')}
                    description={t('bottles.send.revokeBody', { who: b.recipientLabel })}
                    confirmLabel={t('bottles.send.revoke')}
                    onConfirm={() => void revoke(b.id)}
                  />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
