import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import GumroadModal from '../design-system/GumroadModal';
import GumroadButton from '../design-system/GumroadButton';
import { GumroadText } from '../design-system/GumroadHeading';
import { useToast } from '../../context/ToastContext';

export const CVV_PHONE = '188';

/** The ready message. Empty "com o quê" falls back to "o resto do dia". */
export function calmHelpMessage(what: string, t: (key: string, opts?: Record<string, unknown>) => string): string {
  const topic = what.trim() || t('calm.help.defaultWhat');
  return t('calm.help.message', { what: topic });
}

/** "Pedir ajuda": hand off to someone, call CVV, or send a ready message. */
export default function CalmHelpSheet({
  open,
  onClose,
  childId,
}: {
  open: boolean;
  onClose: () => void;
  childId?: string;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const [what, setWhat] = useState('');
  const message = calmHelpMessage(what, t);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      toast.success(t('calm.help.copied'));
    } catch {
      toast.info(message);
    }
  };

  const send = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ text: message });
        return;
      } catch (err) {
        // Cancelar a folha de compartilhar não é erro: não copia nada.
        if ((err as { name?: string })?.name === 'AbortError') return;
      }
    }
    await copy();
  };

  return (
    <GumroadModal open={open} onClose={onClose} title={t('calm.help.title')} variant="sheet">
      <div className="calm-help">
        <GumroadText level="body-sm" as="p" className="calm-help__intro">
          {t('calm.help.intro')}
        </GumroadText>

        <div className="calm-help__group">
          {childId ? (
            <GumroadButton variant="secondary" size="md" asChild>
              <Link to={`/children/${encodeURIComponent(childId)}/turno`} style={{ textDecoration: 'none' }} onClick={onClose}>
                {t('calm.help.handoff')}
              </Link>
            </GumroadButton>
          ) : (
            <GumroadButton variant="secondary" size="md" disabled>
              {t('calm.help.handoff')}
            </GumroadButton>
          )}
          <p className="calm-help__hint">{t('calm.help.handoffHint')}</p>
        </div>

        <div className="calm-help__group">
          <a className="calm-help__call" href={`tel:${CVV_PHONE}`}>
            {t('calm.help.call')}
          </a>
          <p className="calm-help__hint">{t('calm.help.callHint')}</p>
        </div>

        <div className="calm-help__group">
          <label className="calm-help__label" htmlFor="calm-help-what">
            {t('calm.help.whatLabel')}
          </label>
          <input
            id="calm-help-what"
            className="calm-help__input"
            value={what}
            maxLength={80}
            onChange={(e) => setWhat(e.target.value)}
            placeholder={t('calm.help.defaultWhat')}
          />
          <p className="calm-help__preview" data-testid="calm-help-message">{message}</p>
          <div className="calm-help__actions">
            <GumroadButton variant="primary" size="md" onClick={() => void send()}>
              {t('calm.help.send')}
            </GumroadButton>
            <GumroadButton variant="secondary" size="md" onClick={() => void copy()}>
              {t('calm.help.copy')}
            </GumroadButton>
          </div>
        </div>
      </div>
    </GumroadModal>
  );
}
