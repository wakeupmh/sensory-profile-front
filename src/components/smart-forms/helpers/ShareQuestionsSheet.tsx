import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CheckIcon, CopyIcon, Share1Icon } from '@radix-ui/react-icons';
import GumroadModal from '../../design-system/GumroadModal';
import GumroadButton from '../../design-system/GumroadButton';
import { useToast } from '../../../context/ToastContext';
import { confirmTap } from '../../../utils/haptics';

export interface ShareCandidate {
  id: string;
  text: string;
}

interface ShareQuestionsSheetProps {
  open: boolean;
  onClose: () => void;
  childName: string;
  /** Questions that can be sent, the current one first. */
  candidates: ShareCandidate[];
  /** Ticked when the sheet opens. */
  initialIds: string[];
  onCreate: (fieldIds: string[], recipientLabel: string) => Promise<string>;
}

/** Pick who and which questions, get a link, send it. */
export default function ShareQuestionsSheet({ open, onClose, childName, candidates, initialIds, onCreate }: ShareQuestionsSheetProps) {
  const { t } = useTranslation();
  const toast = useToast();
  const [who, setWho] = useState('');
  const [picked, setPicked] = useState<string[]>(initialIds);
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const chips = t('formHelp.share.whoChips', { returnObjects: true }) as unknown as string[];

  useEffect(() => {
    if (!open) return;
    setPicked(initialIds);
    setLink(null);
    setProblem(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const toggle = (id: string) => setPicked((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const create = async () => {
    if (!who.trim()) return setProblem(t('formHelp.share.needWho'));
    if (picked.length === 0) return setProblem(t('formHelp.share.needPick'));
    setProblem(null);
    setBusy(true);
    try {
      const order = candidates.map((c) => c.id).filter((id) => picked.includes(id));
      setLink(await onCreate(order, who.trim()));
      confirmTap();
    } catch {
      toast.error(t('formHelp.share.error'));
    } finally {
      setBusy(false);
    }
  };

  const message = link ? `${t('formHelp.share.shareText', { child: childName || '' })} ${link}` : '';

  const send = async () => {
    if (!link) return;
    try {
      if (navigator.share) {
        await navigator.share({ text: message });
        return;
      }
    } catch {
      /* cancelled share sheet: fall back to copy */
    }
    await copy();
  };

  const copy = async () => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(message);
      toast.success(t('formHelp.share.copied'));
    } catch {
      toast.info(link);
    }
  };

  return (
    <GumroadModal open={open} onClose={onClose} title={t('formHelp.share.title')} variant="sheet" closeDisabled={busy}>
      {link ? (
        <div className="sf-share">
          <p className="sf-share__ready">
            <CheckIcon aria-hidden /> {t('formHelp.share.ready')}
          </p>
          <p className="sf-share__muted">{t('formHelp.share.readyBody')}</p>
          <code className="sf-share__link">{link}</code>
          <div className="sf-share__buttons">
            <GumroadButton variant="primary" onClick={() => void send()} style={{ flex: 1 }}>
              <Share1Icon aria-hidden /> {t('formHelp.share.send')}
            </GumroadButton>
            <GumroadButton variant="secondary" onClick={() => void copy()}>
              <CopyIcon aria-hidden /> {t('formHelp.share.copy')}
            </GumroadButton>
          </div>
        </div>
      ) : (
        <div className="sf-share">
          <p className="sf-share__muted">{t('formHelp.share.intro')}</p>

          <label className="sf-share__label" htmlFor="sf-share-who">{t('formHelp.share.who')}</label>
          <input
            id="sf-share-who"
            className="sf-share__input"
            value={who}
            maxLength={80}
            placeholder={t('formHelp.share.whoPh')}
            onChange={(e) => setWho(e.target.value)}
          />
          <div className="sf-share__chips">
            {chips.map((c) => (
              <button key={c} type="button" className="sf-assist__chip" aria-pressed={who === c} onClick={() => setWho(c)}>
                {c}
              </button>
            ))}
          </div>

          <p className="sf-share__label">{t('formHelp.share.pick')}</p>
          <div className="sf-share__list" role="group" aria-label={t('formHelp.share.pick')}>
            {candidates.map((c) => (
              <label key={c.id} className="sf-share__item">
                <input type="checkbox" checked={picked.includes(c.id)} onChange={() => toggle(c.id)} />
                <span>{c.text}</span>
              </label>
            ))}
          </div>

          {problem && (
            <p className="sf-share__problem" role="alert">
              {problem}
            </p>
          )}
          <GumroadButton variant="primary" onClick={() => void create()} loading={busy} style={{ width: '100%', minHeight: 52 }}>
            {busy ? t('formHelp.share.creating') : `${t('formHelp.share.create')} · ${t('formHelp.share.count', { count: picked.length })}`}
          </GumroadButton>
        </div>
      )}
    </GumroadModal>
  );
}
