import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { Flex } from '@radix-ui/themes';
import { useTranslation } from 'react-i18next';
import { CalendarIcon } from '@radix-ui/react-icons';
import { calendarFeedApi } from '../../services/api';
import { useAuthContext } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { colors, spacing } from '../../theme/tokens';
import GumroadButton from '../design-system/GumroadButton';
import GumroadHeading, { GumroadText } from '../design-system/GumroadHeading';

/** https://… vira webcal://… (o que as agendas do celular e do computador abrem). */
export function toWebcalUrl(url: string): string {
  return url.replace(/^https?:\/\//, 'webcal://');
}

/** Google Agenda aceita a URL assinada pelo parâmetro cid, já codificada. */
export function googleCalendarAddUrl(url: string): string {
  return `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(toWebcalUrl(url))}`;
}

export default function CalendarFeedCard() {
  const { t } = useTranslation();
  const { getToken } = useAuthContext();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmRegenerate, setConfirmRegenerate] = useState(false);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const token = await getToken();
      const data = await calendarFeedApi.get(token);
      setUrl(data.url ?? null);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    void load();
  }, [load]);

  /** Cria a assinatura ou gera um link novo (o antigo deixa de funcionar). */
  const generate = async () => {
    setBusy(true);
    try {
      const token = await getToken();
      const data = await calendarFeedApi.create(token);
      setUrl(data.url ?? null);
      setConfirmRegenerate(false);
      setCopied(false);
    } catch {
      toast.error(t('integrations.calendar.error'));
    } finally {
      setBusy(false);
    }
  };

  const disable = async () => {
    setBusy(true);
    try {
      const token = await getToken();
      await calendarFeedApi.remove(token);
      setUrl(null);
      setConfirmRegenerate(false);
      setCopied(false);
      toast.success(t('integrations.calendar.disabled'));
    } catch {
      toast.error(t('integrations.calendar.error'));
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      toast.error(t('integrations.calendar.copyError'));
    }
  };

  const quietAction: CSSProperties = { textDecoration: 'underline', padding: '0 4px' };

  return (
    <section className="vs-calm-card" style={{ marginTop: spacing.lg }}>
      <Flex align="center" gap="2" mb="3">
        <CalendarIcon />
        <GumroadHeading level="title-md" as="h2">{t('integrations.calendar.title')}</GumroadHeading>
      </Flex>

      {loading ? (
        <GumroadText level="body-sm" as="p" role="status" style={{ opacity: 0.6 }}>
          {t('integrations.calendar.loading')}
        </GumroadText>
      ) : loadError ? (
        <Flex direction="column" gap="2" align="start">
          <GumroadText level="body-sm" as="p" role="alert" style={{ color: colors['brand-salmon'] }}>
            {t('integrations.calendar.loadError')}
          </GumroadText>
          <GumroadButton variant="secondary" size="sm" onClick={() => void load()}>
            {t('integrations.calendar.retry')}
          </GumroadButton>
        </Flex>
      ) : !url ? (
        <>
          <GumroadText level="body-sm" as="p" style={{ opacity: 0.7, marginBottom: spacing.md }}>
            {t('integrations.calendar.description')}
          </GumroadText>
          <GumroadButton variant="primary" size="md" onClick={generate} loading={busy} disabled={busy}>
            {t('integrations.calendar.activate')}
          </GumroadButton>
        </>
      ) : (
        <>
          <Flex gap="2" wrap="wrap" mb="3">
            <GumroadButton variant="primary" size="md" asChild>
              <a href={googleCalendarAddUrl(url)} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none' }}>
                {t('integrations.calendar.addGoogle')}
              </a>
            </GumroadButton>
            <GumroadButton variant="secondary" size="md" asChild>
              <a href={toWebcalUrl(url)} style={{ textDecoration: 'none' }}>
                {t('integrations.calendar.addApple')}
              </a>
            </GumroadButton>
            <GumroadButton variant="secondary" size="md" onClick={copy}>
              {t('integrations.calendar.copy')}
            </GumroadButton>
          </Flex>
          <GumroadText level="caption" as="p" role="status" style={{ minHeight: '1em', marginBottom: spacing.sm }}>
            {copied ? t('integrations.calendar.copied') : ''}
          </GumroadText>

          <GumroadText level="caption" as="p" style={{ opacity: 0.7, marginBottom: spacing.md }}>
            {t('integrations.calendar.privacy')}
          </GumroadText>

          {confirmRegenerate ? (
            <Flex direction="column" gap="2" align="start">
              <GumroadText level="body-sm" as="p">{t('integrations.calendar.regenerateConfirm')}</GumroadText>
              <Flex gap="2" wrap="wrap">
                <GumroadButton variant="danger" size="sm" onClick={generate} loading={busy} disabled={busy}>
                  {t('integrations.calendar.regenerateYes')}
                </GumroadButton>
                <GumroadButton variant="ghost" size="sm" onClick={() => setConfirmRegenerate(false)} disabled={busy}>
                  {t('integrations.calendar.cancel')}
                </GumroadButton>
              </Flex>
            </Flex>
          ) : (
            <Flex gap="3" wrap="wrap">
              <button type="button" onClick={() => setConfirmRegenerate(true)} disabled={busy}
                style={{ ...quietAction, background: 'none', border: 'none', color: colors.ink, cursor: 'pointer', fontSize: '13px' }}>
                {t('integrations.calendar.regenerate')}
              </button>
              <button type="button" onClick={disable} disabled={busy}
                style={{ ...quietAction, background: 'none', border: 'none', color: colors.ink, cursor: 'pointer', fontSize: '13px' }}>
                {t('integrations.calendar.disable')}
              </button>
            </Flex>
          )}
        </>
      )}
    </section>
  );
}
