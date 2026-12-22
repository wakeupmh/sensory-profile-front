import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Box } from '@radix-ui/themes';
import { useAuthContext } from '../context/AuthContext';
import { bottleApi } from '../services/api';
import type { Bottle, BottleShelf } from '../services/api';
import BottleSea from '../components/bottles/BottleSea';
import DictateButton from '../components/design-system/DictateButton';
import GumroadButton from '../components/design-system/GumroadButton';
import GumroadHeading, { GumroadText } from '../components/design-system/GumroadHeading';
import ConfirmRevokeDialog from '../components/sharing/ConfirmRevokeDialog';
import { formatDateTime } from '../utils/date';
import { confirmTap } from '../utils/haptics';

const MAX = 500;

/** /garrafas: guardar um momento bom em uma frase, e abrir de volta quando quiser. */
export default function BottlesPage() {
  const { t, i18n } = useTranslation();
  const { getToken } = useAuthContext();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;

  const [text, setText] = useState('');
  const [shelf, setShelf] = useState<BottleShelf | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [launched, setLaunched] = useState(0);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [opened, setOpened] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    try {
      setShelf(await bottleApi.shelf(await getTokenRef.current()));
      setLoadFailed(false);
    } catch {
      setLoadFailed(true);
    }
  }, []);
  useEffect(() => void load(), [load]);

  const launch = async () => {
    const body = text.trim();
    if (!body || saving) return;
    setSaving(true);
    setProblem(null);
    try {
      const kept = await bottleApi.create(await getTokenRef.current(), body);
      setText('');
      setLaunched((n) => n + 1);
      setShelf((s) => ({ ashore: s?.ashore ?? null, bottles: [kept, ...(s?.bottles ?? [])] }));
      confirmTap();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      // O texto continua no campo: nada do que a pessoa disse se perde.
      setProblem(t('bottles.saveError'));
    } finally {
      setSaving(false);
    }
  };

  const open = async (b: Bottle) => {
    setProblem(null);
    try {
      const { body } = await bottleApi.open(await getTokenRef.current(), b.id);
      setOpened((prev) => ({ ...prev, [b.id]: body }));
    } catch {
      setProblem(t('bottles.openError'));
    }
  };
  const close = (id: string) =>
    setOpened((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  const remove = async (b: Bottle) => {
    setProblem(null);
    try {
      await bottleApi.remove(await getTokenRef.current(), b.id);
      setShelf((s) => s && { ashore: s.ashore?.id === b.id ? null : s.ashore, bottles: s.bottles.filter((x) => x.id !== b.id) });
    } catch {
      setProblem(t('bottles.deleteError'));
    }
  };
  const day = (iso: string) => formatDateTime(iso, i18n.language, { day: 'numeric', month: 'long', year: 'numeric' });
  const ashoreId = shelf?.ashore?.id;
  // A que chegou à praia vem primeiro; as outras, da mais nova para a mais antiga.
  const bottles = [...(shelf?.bottles ?? [])].sort((a, b) => Number(b.id === ashoreId) - Number(a.id === ashoreId));

  return (
    <Box style={{ maxWidth: 640, marginInline: 'auto' }}>
      <GumroadHeading level="display-sm" as="h1" style={{ marginBottom: 14 }}>{t('bottles.title')}</GumroadHeading>
      <BottleSea key={launched} mode={launched ? 'leaving' : ashoreId ? 'ashore' : 'rest'} height={150} />
      <p role="status" className="bottle-muted" style={{ marginTop: 12 }}>
        {launched ? t('bottles.launched') : t('bottles.intro')}
      </p>

      <label className="bottle-label" htmlFor="bottle-text">{t('bottles.fieldLabel')}</label>
      <textarea
        id="bottle-text"
        className="bottle-field"
        value={text}
        maxLength={MAX}
        placeholder={t('bottles.placeholder')}
        aria-describedby="bottle-private"
        onChange={(e) => setText(e.target.value)}
      />
      <DictateButton
        fieldLabel={t('bottles.dictateLabel')}
        onText={(said) => setText((prev) => (prev ? `${prev.trimEnd()} ${said.trim()}` : said.trim()).slice(0, MAX))}
      />
      <p id="bottle-private" className="bottle-muted">{t('bottles.private')}</p>
      {problem && <p role="alert" style={{ margin: '12px 0 0' }}>{problem}</p>}
      <GumroadButton variant="primary" size="md" loading={saving} disabled={!text.trim()} onClick={() => void launch()} style={{ width: '100%', minHeight: 52, marginTop: 16 }}>
        {t('bottles.launch')}
      </GumroadButton>

      {loadFailed && (
        <p role="alert" className="bottle-muted" style={{ marginTop: 28 }}>
          {t('bottles.loadError')}{' '}
          <button type="button" className="vela-quiet-link" onClick={() => void load()}>{t('home.retry')}</button>
        </p>
      )}
      {bottles.length > 0 && (
        <section style={{ marginTop: 32 }}>
          <GumroadHeading level="title-sm" as="h2" style={{ marginBottom: 8 }}>{t('bottles.listTitle')}</GumroadHeading>
          <ul className="bottle-list">
            {bottles.map((b) => {
              const body = opened[b.id];
              return (
                <li key={b.id} className="bottle-row">
                  <div className="bottle-row__line">
                    <GumroadText level="body-md" as="span">
                      {day(b.createdAt)}
                      {b.id === ashoreId && <span className="bottle-tag">{t('bottles.onBeach')}</span>}
                    </GumroadText>
                    <span className="bottle-row__actions">
                      <button
                        type="button"
                        className="vela-quiet-link"
                        aria-expanded={body !== undefined}
                        aria-label={t(body === undefined ? 'bottles.openFrom' : 'bottles.closeFrom', { date: day(b.createdAt) })}
                        onClick={() => (body === undefined ? void open(b) : close(b.id))}
                      >
                        {t(body === undefined ? 'bottles.open' : 'bottles.close')}
                      </button>
                      <ConfirmRevokeDialog
                        trigger={<button type="button" className="vela-quiet-link" aria-label={t('bottles.deleteFrom', { date: day(b.createdAt) })}>{t('bottles.delete')}</button>}
                        who=""
                        what=""
                        title={t('bottles.deleteTitle')}
                        description={t('bottles.deleteBody')}
                        confirmLabel={t('bottles.delete')}
                        onConfirm={() => void remove(b)}
                      />
                    </span>
                  </div>
                  {body !== undefined && <p className="bottle-note">{body}</p>}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </Box>
  );
}
