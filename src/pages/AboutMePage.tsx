import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Box, Flex } from '@radix-ui/themes';
import { ArrowLeftIcon, Cross2Icon, PlusIcon } from '@radix-ui/react-icons';
import { useAuthContext } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { aboutApi } from '../services/api';
import { ABOUT_SECTIONS, EMPTY_ABOUT, type AboutContent, type AboutPage, type AboutSection, type AboutSuggestion } from '../types/about';
import { addItem, pendingSuggestions, removeItem } from '../components/about/aboutModel';
import AboutView from '../components/about/AboutView';
import AboutSharePanel from '../components/about/AboutSharePanel';
import GumroadCard from '../components/design-system/GumroadCard';
import GumroadButton from '../components/design-system/GumroadButton';
import DictateButton from '../components/design-system/DictateButton';
import GumroadHeading, { GumroadText } from '../components/design-system/GumroadHeading';
import QuietTag from '../components/domain/QuietTag';
import LoadingSpinner from '../components/LoadingSpinner';
import { colors, radii, spacing } from '../theme/tokens';
import SectionHint from '../components/hints/SectionHint';

const cardStyle: React.CSSProperties = {
  border: `1px solid ${colors['border-subtle']}`,
  borderRadius: radii.xl,
  boxShadow: '0 4px 16px rgba(10, 10, 26, 0.06)',
};

const inputStyle: React.CSSProperties = {
  flex: '1 1 200px',
  minHeight: 44,
  padding: '8px 12px',
  borderRadius: radii.md,
  border: `1px solid ${colors['border-subtle']}`,
  background: colors.surface,
  color: colors.ink,
  fontSize: 16,
  boxSizing: 'border-box',
};

const chipStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 4,
  minHeight: 44,
  padding: '0 4px 0 14px',
  borderRadius: 999,
  background: colors['surface-cream'],
  border: `1px solid ${colors['border-subtle']}`,
  fontSize: 15,
};

function SectionEditor({
  section, items, onAdd, onRemove,
}: { section: AboutSection; items: string[]; onAdd: (text: string) => void; onRemove: (i: number) => void }) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState('');
  const title = t(`about.sections.${section}`);
  const submit = () => { if (draft.trim()) { onAdd(draft); setDraft(''); } };
  return (
    <GumroadCard color="white" shadow="none" padding="md" style={cardStyle}>
      <GumroadHeading level="title-sm" as="h2" style={{ marginBottom: spacing.xs }}>{title}</GumroadHeading>
      {items.length > 0 && (
        <ul style={{ listStyle: 'none', padding: 0, margin: `0 0 ${spacing.xs}`, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {items.map((item, i) => (
            <li key={`${item}-${i}`} style={chipStyle}>
              <span>{item}</span>
              <button
                type="button"
                className="vela-icon-btn"
                aria-label={t('about.removeItem', { item })}
                onClick={() => onRemove(i)}
                style={{ minWidth: 44, minHeight: 44, background: 'none', border: 0, cursor: 'pointer', color: colors.ink }}
              >
                <Cross2Icon aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={(e) => { e.preventDefault(); submit(); }} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <input
          aria-label={t('about.addLabel', { section: title })}
          placeholder={t(`about.hints.${section}`)}
          value={draft}
          maxLength={300}
          onChange={(e) => setDraft(e.target.value)}
          style={inputStyle}
        />
        <GumroadButton type="submit" variant="secondary" size="md" disabled={!draft.trim()}>
          <PlusIcon aria-hidden="true" /> {t('about.addItem')}
        </GumroadButton>
      </form>
    </GumroadCard>
  );
}

/** /children/:childId/about — editor da página "Quem eu sou". */
export default function AboutMePage() {
  const { t } = useTranslation();
  const { childId } = useParams<{ childId: string }>();
  const { getToken } = useAuthContext();
  const toast = useToast();
  const [page, setPage] = useState<AboutPage | null>(null);
  const [content, setContent] = useState<AboutContent>(EMPTY_ABOUT);
  const [suggestions, setSuggestions] = useState<AboutSuggestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [preview, setPreview] = useState(false);

  const load = useCallback(async () => {
    if (!childId) return;
    setLoading(true);
    setLoadError(false);
    try {
      const token = await getToken();
      const [p, s] = await Promise.all([
        aboutApi.get(token, childId),
        aboutApi.suggestions(token, childId).catch(() => [] as AboutSuggestion[]),
      ]);
      setPage(p);
      setContent(p.content);
      setSuggestions(s);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [childId, getToken]);

  useEffect(() => { void load(); }, [load]);

  const change = (next: AboutContent) => { setContent(next); setDirty(true); };

  const save = async () => {
    if (!childId) return;
    setSaving(true);
    try {
      const saved = await aboutApi.save(await getToken(), childId, content);
      setPage(saved);
      setContent(saved.content);
      setDirty(false);
      toast.success(t('about.saved'));
    } catch {
      toast.error(t('about.saveError'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSpinner />;
  if (loadError || !page || !childId) {
    return (
      <Box p="4">
        <GumroadText level="body-md" as="p" role="alert">{t('about.loadError')}</GumroadText>
        <GumroadButton variant="secondary" size="md" onClick={load}>{t('p2Share.retry')}</GumroadButton>
      </Box>
    );
  }

  const pending = pendingSuggestions(content, suggestions, t);
  const previewPage: AboutPage = { ...page, content };

  return (
    <Box style={{ maxWidth: 760, margin: '0 auto', padding: spacing.md }}>
      <Flex className="about-no-print" align="center" justify="between" gap="2" wrap="wrap" mb="3">
        <Link to={`/children/${childId}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 44, color: colors.ink }}>
          <ArrowLeftIcon aria-hidden="true" /> {t('about.back')}
        </Link>
        <Flex gap="2" wrap="wrap">
          <GumroadButton variant="secondary" size="md" onClick={() => setPreview((v) => !v)}>
            {preview ? t('about.edit') : t('about.preview')}
          </GumroadButton>
          {preview && (
            <GumroadButton variant="secondary" size="md" onClick={() => window.print()}>{t('about.print')}</GumroadButton>
          )}
          <GumroadButton size="md" onClick={save} disabled={saving || !dirty} loading={saving}>
            {saving ? t('about.saving') : t('about.save')}
          </GumroadButton>
        </Flex>
      </Flex>
      <style>{'@media print { .about-no-print { display: none !important; } }'}</style>
      <SectionHint id="about">{t('hints.about')}</SectionHint>

      {preview ? (
        <AboutView page={previewPage} />
      ) : (
        <Flex direction="column" gap="3">
          <div>
            <GumroadHeading level="display-sm" as="h1">{t('about.title')}{page.childName ? ` · ${page.childName}` : ''}</GumroadHeading>
            <GumroadText level="body-md" as="p" color={colors['ink-muted']}>{t('about.lead')}</GumroadText>
          </div>

          {pending.length > 0 && (
            <GumroadCard color="cream" shadow="none" padding="md" style={cardStyle}>
              <GumroadHeading level="title-sm" as="h2">{t('about.suggestTitle')}</GumroadHeading>
              <GumroadText level="body-sm" as="p" color={colors['ink-muted']} style={{ marginBottom: spacing.xs }}>
                {t('about.suggestHint')}
              </GumroadText>
              <Flex gap="2" wrap="wrap">
                {pending.map((s) => (
                  <button
                    key={`${s.section}-${s.label}`}
                    type="button"
                    aria-label={t('about.suggestAdd', { text: s.label })}
                    onClick={() => change(addItem(content, s.section, s.label))}
                    style={{ ...chipStyle, padding: '6px 14px', cursor: 'pointer', background: colors.surface, color: colors.ink, textAlign: 'left' }}
                  >
                    <PlusIcon aria-hidden="true" />
                    <span>
                      {s.label}{' '}
                      <QuietTag>{t(`about.sections.${s.section}`)} · {t(`about.suggest.source.${s.source}`)}</QuietTag>
                    </span>
                  </button>
                ))}
              </Flex>
            </GumroadCard>
          )}

          <GumroadCard color="white" shadow="none" padding="md" style={cardStyle}>
            <label htmlFor="about-intro">
              <GumroadHeading level="title-sm" as="h2" style={{ marginBottom: spacing.xs }}>{t('about.intro')}</GumroadHeading>
            </label>
            <textarea
              id="about-intro"
              value={content.intro}
              maxLength={600}
              placeholder={t('about.introPlaceholder')}
              onChange={(e) => change({ ...content, intro: e.target.value })}
              style={{ ...inputStyle, width: '100%', minHeight: 80, resize: 'vertical' }}
            />
            <DictateButton onText={(text) => change({ ...content, intro: (content.intro ? `${content.intro.trimEnd()} ${text.trim()}` : text.trim()).slice(0, 600) })} fieldLabel={t('about.intro')} />
          </GumroadCard>

          {ABOUT_SECTIONS.map((s) => (
            <SectionEditor
              key={s}
              section={s}
              items={content[s]}
              onAdd={(text) => change(addItem(content, s, text))}
              onRemove={(i) => change(removeItem(content, s, i))}
            />
          ))}

          <AboutSharePanel childId={childId} />
        </Flex>
      )}
    </Box>
  );
}
