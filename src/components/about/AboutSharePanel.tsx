import { useCallback, useEffect, useState } from 'react';
import { Flex } from '@radix-ui/themes';
import { CopyIcon, Link2Icon } from '@radix-ui/react-icons';
import { useTranslation } from 'react-i18next';
import { useAuthContext } from '../../context/AuthContext';
import { aboutApi, aboutShareUrl } from '../../services/api';
import type { AboutShare } from '../../types/about';
import GumroadCard from '../design-system/GumroadCard';
import GumroadButton from '../design-system/GumroadButton';
import GumroadHeading, { GumroadText } from '../design-system/GumroadHeading';
import ConfirmRevokeDialog from '../sharing/ConfirmRevokeDialog';
import { colors, radii, spacing } from '../../theme/tokens';

const EXPIRY_OPTIONS = [null, 7, 30, 90] as const;

async function copy(text: string) {
  try { await navigator.clipboard?.writeText(text); } catch { /* sem área de transferência: o link fica visível */ }
}

/** Links somente leitura da página: criar (com validade opcional), copiar, tirar acesso. */
export default function AboutSharePanel({ childId }: { childId: string }) {
  const { t, i18n } = useTranslation();
  const { getToken } = useAuthContext();
  const [shares, setShares] = useState<AboutShare[]>([]);
  const [expiry, setExpiry] = useState<number | null>(30);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUrl, setLastUrl] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setShares(await aboutApi.listShares(await getToken(), childId));
    } catch {
      setError(t('about.share.error'));
    }
  }, [childId, getToken, t]);

  useEffect(() => { void load(); }, [load]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try { await fn(); } catch { setError(t('about.share.error')); } finally { setBusy(false); }
  };

  const create = () => run(async () => {
    const created = await aboutApi.createShare(await getToken(), childId, expiry);
    const url = aboutShareUrl(created.token);
    setLastUrl(url);
    await copy(url);
    setCopiedId(created.id);
    await load();
  });

  const copyExisting = (id: string) => run(async () => {
    const token = await aboutApi.revealToken(await getToken(), childId, id);
    const url = aboutShareUrl(token);
    setLastUrl(url);
    await copy(url);
    setCopiedId(id);
  });

  const revoke = (id: string) => run(async () => {
    await aboutApi.revokeShare(await getToken(), childId, id);
    setLastUrl(null);
    await load();
  });

  const fmt = (iso: string) => new Date(iso).toLocaleDateString(i18n.language);

  return (
    <GumroadCard color="white" shadow="none" padding="md" style={{ border: `1px solid ${colors['border-subtle']}`, borderRadius: radii.xl }}>
      <GumroadHeading level="title-sm" as="h2" style={{ marginBottom: spacing.xs }}>
        <Link2Icon aria-hidden="true" /> {t('about.share.title')}
      </GumroadHeading>
      <GumroadText level="body-sm" as="p" color={colors['ink-muted']} style={{ marginBottom: spacing.sm }}>
        {t('about.share.hint')}
      </GumroadText>
      <Flex gap="2" align="center" wrap="wrap">
        <label htmlFor="about-expiry" style={{ fontSize: 14 }}>{t('about.share.expiry')}</label>
        <select
          id="about-expiry"
          value={expiry ?? ''}
          onChange={(e) => setExpiry(e.target.value ? Number(e.target.value) : null)}
          style={{ minHeight: 44, borderRadius: radii.md, padding: '0 10px', border: `1px solid ${colors['border-subtle']}`, background: colors.surface, color: colors.ink }}
        >
          {EXPIRY_OPTIONS.map((d) => (
            <option key={d ?? 'never'} value={d ?? ''}>{d ? t('about.share.days', { count: d }) : t('about.share.never')}</option>
          ))}
        </select>
        <GumroadButton size="md" onClick={create} disabled={busy}>{t('about.share.create')}</GumroadButton>
      </Flex>
      {lastUrl && (
        <GumroadText level="body-sm" as="p" style={{ marginTop: spacing.sm, wordBreak: 'break-all' }}>
          {lastUrl}
        </GumroadText>
      )}
      {error && <GumroadText level="body-sm" as="p" role="alert" style={{ marginTop: spacing.sm }}>{error}</GumroadText>}
      {shares.length > 0 && (
        <ul style={{ listStyle: 'none', padding: 0, margin: `${spacing.sm} 0 0` }}>
          {shares.map((s) => (
            <li key={s.id} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, padding: '8px 0', borderTop: `1px solid ${colors['border-subtle']}` }}>
              <span style={{ flex: '1 1 160px', fontSize: 14 }}>
                {s.expiresAt ? t('about.share.until', { date: fmt(s.expiresAt) }) : t('about.share.noExpiry')}
                <span style={{ color: colors['ink-muted'] }}> · {t('about.share.createdAt', { date: fmt(s.createdAt) })}</span>
              </span>
              <GumroadButton variant="secondary" size="sm" onClick={() => copyExisting(s.id)} disabled={busy} style={{ minHeight: 44 }}>
                <CopyIcon aria-hidden="true" /> {copiedId === s.id ? t('about.share.copied') : t('about.share.copy')}
              </GumroadButton>
              <ConfirmRevokeDialog
                who={t('about.share.who')}
                what={t('about.share.what')}
                onConfirm={() => revoke(s.id)}
                trigger={<GumroadButton variant="ghost" size="sm" disabled={busy} style={{ minHeight: 44 }}>{t('about.share.revoke')}</GumroadButton>}
              />
            </li>
          ))}
        </ul>
      )}
    </GumroadCard>
  );
}
