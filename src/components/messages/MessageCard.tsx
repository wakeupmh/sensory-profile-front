import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Flex } from '@radix-ui/themes';
import GumroadButton from '../design-system/GumroadButton';
import { GumroadText } from '../design-system/GumroadHeading';
import DictateButton from '../design-system/DictateButton';
import { colors } from '../../theme/tokens';
import { canShareText, copyText, openWhatsApp, shareText } from './shareActions';

interface MessageCardProps {
  /** Nome curto da situação, usado no rótulo do campo e no título do compartilhamento. */
  title: string;
  /** Texto já preenchido. Quando muda (ex.: os dados da criança chegaram), o rascunho volta a ele. */
  source: string;
}

type Status = { kind: 'copied' | 'copyError' | 'shareUnavailable' } | null;

/**
 * Texto editável com três saídas: copiar, enviar pelo aparelho e abrir no WhatsApp.
 * Cada botão diz o que faz logo abaixo, em texto visível.
 */
export default function MessageCard({ title, source }: MessageCardProps) {
  const { t } = useTranslation();
  const fieldId = useId();
  const [draft, setDraft] = useState(source);
  const [status, setStatus] = useState<Status>(null);

  // Quando a fonte muda (ex.: os dados chegaram depois), o rascunho só a segue
  // se a pessoa ainda não mexeu nele: o que ela digitou não se perde.
  const lastSource = useRef(source);
  useEffect(() => {
    const previous = lastSource.current;
    lastSource.current = source;
    setDraft((current) => (current === previous ? source : current));
  }, [source]);

  const edited = draft !== source;
  const canShare = canShareText();

  const onCopy = async () => {
    const ok = await copyText(draft);
    setStatus(ok ? { kind: 'copied' } : { kind: 'copyError' });
  };

  const onShare = async () => {
    const result = await shareText(draft, title);
    if (result === 'unsupported') setStatus({ kind: 'shareUnavailable' });
    else setStatus(null);
  };

  return (
    <Flex direction="column" gap="3" className="msg-card">
      <div className="msg-card__field-head">
        <label htmlFor={fieldId} className="sr-only">
          {t('messages.card.textLabel', { title })}
        </label>
        <DictateButton
          fieldLabel={t('messages.card.dictate')}
          onText={(text) => setDraft((prev) => (prev.trim() ? `${prev}\n${text}` : text))}
        />
      </div>
      <textarea
        id={fieldId}
        className="msg-card__text"
        value={draft}
        onChange={(e) => {
          setDraft(e.target.value);
          setStatus(null);
        }}
        rows={Math.min(14, Math.max(5, draft.split('\n').length + 1))}
      />

      <div className="msg-card__actions">
        <div className="msg-card__action">
          <GumroadButton variant="primary" size="sm" onClick={onCopy}>
            {t('messages.card.copy')}
          </GumroadButton>
          <span className="msg-card__hint">{t('messages.card.copyHint')}</span>
        </div>
        <div className="msg-card__action">
          <GumroadButton variant="secondary" size="sm" onClick={onShare} disabled={!canShare}>
            {t('messages.card.share')}
          </GumroadButton>
          <span className="msg-card__hint">
            {canShare ? t('messages.card.shareHint') : t('messages.card.shareUnavailable')}
          </span>
        </div>
        <div className="msg-card__action">
          <GumroadButton variant="secondary" size="sm" onClick={() => openWhatsApp(draft)}>
            {t('messages.card.whatsapp')}
          </GumroadButton>
          <span className="msg-card__hint">{t('messages.card.whatsappHint')}</span>
        </div>
        {edited && (
          <div className="msg-card__action">
            <GumroadButton variant="ghost" size="sm" onClick={() => setDraft(source)}>
              {t('messages.card.reset')}
            </GumroadButton>
            <span className="msg-card__hint">{t('messages.card.resetHint')}</span>
          </div>
        )}
      </div>

      <div role="status" aria-live="polite">
        {status?.kind === 'copied' && (
          <GumroadText level="body-sm" as="p" color={colors.ink}>{t('messages.card.copied')}</GumroadText>
        )}
        {status?.kind === 'copyError' && (
          <GumroadText level="body-sm" as="p" color={colors.ink}>{t('messages.card.copyError')}</GumroadText>
        )}
        {status?.kind === 'shareUnavailable' && (
          <GumroadText level="body-sm" as="p" color={colors.ink}>{t('messages.card.shareUnavailable')}</GumroadText>
        )}
      </div>
    </Flex>
  );
}
