import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Box, Flex } from '@radix-ui/themes';
import { ArrowLeftIcon } from '@radix-ui/react-icons';
import { useAuthContext } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { childApi, handoffApi } from '../services/api';
import type { CareHandoff, HandoffDraft } from '../types/handoff';
import GumroadCard from '../components/design-system/GumroadCard';
import GumroadButton from '../components/design-system/GumroadButton';
import DictateButton from '../components/design-system/DictateButton';
import GumroadHeading, { GumroadText } from '../components/design-system/GumroadHeading';
import LoadingSpinner from '../components/LoadingSpinner';
import { handoffItemText, handoffPlainText } from '../components/handoff/handoffText';
import { colors, radii, spacing } from '../theme/tokens';
import SendBottle from '../components/handoff/SendBottle';
import SectionHint from '../components/hints/SectionHint';

const NOTE_MAX = 1000;
const firstName = (name: string) => name.trim().split(/\s+/)[0] || name;
const clock = (iso: string, lang: string) =>
  new Intl.DateTimeFormat(lang, { hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
const stamp = (iso: string, lang: string) =>
  new Intl.DateTimeFormat(lang, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));

const cardStyle: React.CSSProperties = {
  border: `1px solid ${colors['border-subtle']}`,
  borderRadius: radii.xl,
  boxShadow: '0 4px 16px rgba(10, 10, 26, 0.06)',
};

const textareaStyle: React.CSSProperties = {
  width: '100%',
  minHeight: 88,
  padding: '10px 12px',
  borderRadius: radii.md,
  border: `1px solid ${colors['border-subtle']}`,
  background: colors.surface,
  color: colors.ink,
  fontSize: 16,
  fontFamily: 'inherit',
  boxSizing: 'border-box',
  resize: 'vertical',
};

/** /children/:childId/turno: passar o turno para quem chega. */
export default function HandoffPage() {
  const { t, i18n } = useTranslation();
  const { childId } = useParams<{ childId: string }>();
  const { getToken } = useAuthContext();
  // A referência evita recarregar a cada render: o getToken do contexto muda de identidade.
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const toast = useToast();
  const lang = i18n.language;

  const [childName, setChildName] = useState<string>('');
  const [draft, setDraft] = useState<HandoffDraft | null>(null);
  const [recent, setRecent] = useState<CareHandoff[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [created, setCreated] = useState<CareHandoff | null>(null);

  const load = useCallback(async () => {
    if (!childId) return;
    setLoading(true);
    setLoadError(false);
    try {
      const token = await getTokenRef.current();
      const [child, d, list] = await Promise.all([
        childApi.get(childId, token),
        handoffApi.draft(token, childId),
        handoffApi.list(token, childId, 5),
      ]);
      setChildName(child.name);
      setDraft(d);
      setRecent(list);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [childId]);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async () => {
    if (!childId || saving) return;
    setSaving(true);
    setSaveError(false);
    try {
      const token = await getTokenRef.current();
      const saved = await handoffApi.create(token, childId, note.trim() || null);
      setCreated(saved);
      setRecent((prev) => [saved, ...prev].slice(0, 5));
    } catch {
      setSaveError(true);
    } finally {
      setSaving(false);
    }
  };

  const plainText = (h: CareHandoff) =>
    handoffPlainText({
      t,
      name: firstName(childName),
      items: h.summary.items,
      note: h.note,
      sinceText: clock(h.periodStart, lang),
    });

  const copy = async (h: CareHandoff) => {
    try {
      await navigator.clipboard.writeText(plainText(h));
      toast.success(t('handoff.copied'));
    } catch {
      toast.error(t('handoff.saveError'));
    }
  };

  const share = async (h: CareHandoff) => {
    try {
      await navigator.share({ title: t('handoff.title'), text: plainText(h) });
    } catch {
      // Cancelar a folha de compartilhamento não é erro.
    }
  };

  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  if (!childId) return null;

  const intro = draft?.previousHandoffAt
    ? t('handoff.intro', { since: clock(draft.previousHandoffAt, lang) })
    : t('handoff.introFallback');

  return (
    <Box style={{ maxWidth: 640, margin: '0 auto', padding: `${spacing.md} 0` }}>
      <Link
        to={`/children/${encodeURIComponent(childId)}`}
        style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 44, color: colors['ink-muted'], textDecoration: 'none' }}
      >
        <ArrowLeftIcon aria-hidden="true" /> {t('handoff.back')}
      </Link>

      <GumroadHeading level="display-sm" as="h1" style={{ margin: `${spacing.sm} 0 ${spacing.lg}` }}>
        {t('handoff.title')}
      </GumroadHeading>
      <SectionHint id="handoff">{t('hints.handoff')}</SectionHint>

      {loading && (
        <Flex justify="center" py="6">
          <LoadingSpinner />
        </Flex>
      )}

      {!loading && loadError && (
        <GumroadCard color="white" shadow="none" padding="md" style={cardStyle}>
          <p role="alert" style={{ margin: 0, color: colors.ink }}>{t('handoff.loadError')}</p>
          <GumroadButton type="button" variant="secondary" size="md" onClick={() => void load()} style={{ marginTop: spacing.sm }}>
            {t('handoff.retry')}
          </GumroadButton>
        </GumroadCard>
      )}

      {!loading && !loadError && draft && !created && (
        <GumroadCard color="white" shadow="none" padding="md" style={cardStyle}>
          <GumroadText level="body-md" as="p" color={colors.ink} style={{ margin: 0 }}>{intro}</GumroadText>

          <h2 style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: colors['ink-muted'], margin: `${spacing.md} 0 ${spacing.xs}` }}>
            {t('handoff.summaryTitle')}
          </h2>
          {draft.summary.items.length === 0 ? (
            <p style={{ margin: 0, color: colors['ink-muted'] }}>{t('handoff.empty')}</p>
          ) : (
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 6 }}>
              {draft.summary.items.map((item, i) => (
                <li key={`${item.key}-${i}`} style={{ color: colors.ink, lineHeight: 1.5 }}>
                  {handoffItemText(item, t)}
                </li>
              ))}
            </ul>
          )}

          <label htmlFor="handoff-note" style={{ display: 'block', margin: `${spacing.lg} 0 ${spacing.xs}`, color: colors.ink, fontWeight: 600 }}>
            {t('handoff.noteLabel')}
          </label>
          <textarea
            id="handoff-note"
            value={note}
            maxLength={NOTE_MAX}
            rows={3}
            placeholder={t('handoff.notePlaceholder')}
            onChange={(e) => setNote(e.target.value)}
            style={textareaStyle}
          />
          <DictateButton onText={(text) => setNote((prev) => (prev ? `${prev.trimEnd()} ${text.trim()}` : text.trim()).slice(0, 1000))} fieldLabel={t('handoff.noteLabel')} />

          {saveError && (
            <p role="alert" style={{ margin: `${spacing.sm} 0 0`, color: colors.ink }}>{t('handoff.saveError')}</p>
          )}

          <GumroadButton
            type="button"
            variant="primary"
            size="md"
            onClick={() => void submit()}
            disabled={saving}
            style={{ marginTop: spacing.md, width: '100%' }}
          >
            {saving ? t('handoff.submitting') : t('handoff.submit')}
          </GumroadButton>
        </GumroadCard>
      )}

      {created && (
        <GumroadCard color="white" shadow="none" padding="md" style={cardStyle}>
          <GumroadHeading level="title-sm" as="h2" style={{ margin: 0 }}>{t('handoff.done')}</GumroadHeading>
          <p style={{ margin: `${spacing.xs} 0 ${spacing.md}`, color: colors['ink-muted'] }}>{t('handoff.doneHint')}</p>
          <Flex gap="3" wrap="wrap">
            <GumroadButton type="button" variant="secondary" size="md" onClick={() => void copy(created)}>
              {t('handoff.copy')}
            </GumroadButton>
            {canShare && (
              <GumroadButton type="button" variant="secondary" size="md" onClick={() => void share(created)}>
                {t('handoff.share')}
              </GumroadButton>
            )}
          </Flex>
          <Link
            to={`/children/${encodeURIComponent(childId)}`}
            style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, marginTop: spacing.sm, color: colors.ink, fontWeight: 600 }}
          >
            {t('handoff.back')}
          </Link>
        </GumroadCard>
      )}

      {!loading && !loadError && <SendBottle childId={childId} childName={firstName(childName)} handoff={created} />}

      {!loading && !loadError && recent.length > 0 && (
        <Box mt="6">
          <h2 style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: colors['ink-muted'], margin: `0 0 ${spacing.sm}` }}>
            {t('handoff.recentTitle')}
          </h2>
          <Flex direction="column" gap="3">
            {recent.map((h) => (
              <GumroadCard key={h.id} color="white" shadow="none" padding="md" style={cardStyle}>
                <GumroadText level="body-sm" as="p" color={colors['ink-muted']} style={{ margin: 0 }}>
                  {stamp(h.createdAt, lang)}
                  {h.authorName ? ` · ${t('handoff.last.by', { name: h.authorName })}` : ''}
                </GumroadText>
                <ul style={{ listStyle: 'none', padding: 0, margin: `${spacing.xs} 0 0`, display: 'grid', gap: 4 }}>
                  {h.summary.items.map((item, i) => (
                    <li key={`${item.key}-${i}`} style={{ color: colors.ink, fontSize: 15 }}>{handoffItemText(item, t)}</li>
                  ))}
                </ul>
                {h.note && (
                  <p style={{ margin: `${spacing.xs} 0 0`, color: colors.ink, fontSize: 15 }}>
                    <strong>{t('handoff.last.note')}:</strong> {h.note}
                  </p>
                )}
              </GumroadCard>
            ))}
          </Flex>
        </Box>
      )}
    </Box>
  );
}
