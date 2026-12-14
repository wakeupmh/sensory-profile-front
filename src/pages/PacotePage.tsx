import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Box, Flex } from '@radix-ui/themes';
import { useDomainPage } from '../hooks/useDomainPage';
import { ChildSelector } from '../components/domain/ChildSelector';
import { NoChildrenPage } from '../components/domain/NoChildrenPrompt';
import GumroadButton from '../components/design-system/GumroadButton';
import GumroadHeading, { GumroadText } from '../components/design-system/GumroadHeading';
import MessageCard from '../components/messages/MessageCard';
import { DomainListSkeleton } from '../components/skeletons/PageSkeletons';
import { useAuthContext } from '../context/AuthContext';
import { documentApi } from '../services/api';
import type { DocumentRecord } from '../types/documents';
import { colors, spacing } from '../theme/tokens';
import { documentDisplayName } from '../components/documents/requestedDocument';
import { DESTINOS, buildPackageMessage, isDestino, suggestDocuments, type Destino } from '../components/papeis/destinos';
import { deliverFiles, prepareFiles } from '../components/papeis/packageShare';
import '../styles/messages.css';

/** "Montar pacote": escolhe para quem é, marca os documentos e manda os arquivos com a frase pronta. */
export default function PacotePage() {
  const { t } = useTranslation();
  const { getToken } = useAuthContext();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const [searchParams, setSearchParams] = useSearchParams();
  const { children, childrenLoaded, selectedChildId, setSelectedChildId, effectiveChildId } = useDomainPage();

  const [destino, setDestino] = useState<Destino | null>(() => {
    const fromUrl = searchParams.get('destino');
    return isDestino(fromUrl) ? fromUrl : null;
  });
  const [docs, setDocs] = useState<DocumentRecord[] | null>(null);
  const [docsError, setDocsError] = useState(false);
  // Só o que a pessoa mexeu fica guardado; o resto segue a sugestão do destino.
  const [touched, setTouched] = useState<Readonly<Record<string, boolean>>>({});
  const [sending, setSending] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const child = children.find((c) => c.id === effectiveChildId) ?? null;

  useEffect(() => {
    if (!effectiveChildId) {
      setDocs(null);
      return;
    }
    let cancelled = false;
    setDocs(null);
    setDocsError(false);
    void (async () => {
      try {
        const list = await documentApi.list(await getTokenRef.current(), { childId: effectiveChildId });
        if (!cancelled) setDocs(list);
      } catch {
        if (!cancelled) setDocsError(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [effectiveChildId]);

  if (childrenLoaded && children.length === 0) {
    return <NoChildrenPage title={t('papeis.pacote.title')} subtitle={t('papeis.pacote.subtitle')} />;
  }

  const chooseDestino = (next: Destino) => {
    setDestino(next);
    setTouched({});
    setStatus(null);
    const params = new URLSearchParams(searchParams);
    params.set('destino', next);
    setSearchParams(params, { replace: true });
  };

  const suggested = new Set(destino && docs ? suggestDocuments(docs, destino).map((d) => d.id) : []);
  const isSelected = (id: string) => (id in touched ? touched[id] : suggested.has(id));
  const selectedDocs = (docs ?? []).filter((d) => isSelected(d.id));
  const message = buildPackageMessage(t, {
    childName: child?.name,
    documentNames: selectedDocs.map((d) => d.title),
    destino,
  });

  const toggleDoc = (id: string) => {
    setStatus(null);
    setTouched((prev) => ({ ...prev, [id]: !isSelected(id) }));
  };

  const handleSend = async () => {
    if (selectedDocs.length === 0 || sending) return;
    setSending(true);
    setStatus(null);
    setProgress({ done: 0, total: selectedDocs.length });
    try {
      const files = await prepareFiles(await getTokenRef.current(), selectedDocs, (done, total) => setProgress({ done, total }));
      const outcome = await deliverFiles(files, message, t('papeis.pacote.messageTitle'));
      if (outcome === 'downloaded') setStatus(t('papeis.pacote.downloaded'));
    } catch {
      setStatus(t('papeis.pacote.shareError'));
    } finally {
      setSending(false);
      setProgress(null);
    }
  };

  const sendLabel = sending && progress
    ? t('papeis.pacote.sending', { done: progress.done, total: progress.total })
    : t('papeis.pacote.send');

  return (
    <Box>
      <Flex direction="column" mb="6" gap="2">
        <GumroadHeading level="display-sm" as="h1" style={{ marginBottom: spacing.xs }}>
          {t('papeis.pacote.title')}
        </GumroadHeading>
        <GumroadText level="body-sm" as="p" color={colors.ink} style={{ opacity: 0.7 }}>
          {t('papeis.pacote.subtitle')}
        </GumroadText>
      </Flex>

      <ChildSelector
        children={children}
        selectedChildId={selectedChildId}
        onChange={setSelectedChildId}
        loading={!childrenLoaded}
      />

      {!childrenLoaded ? (
        <DomainListSkeleton />
      ) : (
        <Flex direction="column" gap="5">
          <section aria-labelledby="pacote-destino-title">
            <h2 id="pacote-destino-title" style={{ fontSize: 16, fontWeight: 600, margin: '0 0 8px' }}>
              {t('papeis.pacote.destinationLegend')}
            </h2>
            <Flex gap="2" wrap="wrap" role="group" aria-labelledby="pacote-destino-title">
              {DESTINOS.map((id) => (
                <GumroadButton
                  key={id}
                  variant={destino === id ? 'primary' : 'secondary'}
                  size="lg"
                  aria-pressed={destino === id}
                  onClick={() => chooseDestino(id)}
                >
                  {t(`papeis.pacote.destinations.${id}`)}
                </GumroadButton>
              ))}
            </Flex>
          </section>

          {!destino && (
            <GumroadText level="body-sm" as="p" color={colors.ink} style={{ opacity: 0.75 }}>
              {t('papeis.pacote.pickFirst')}
            </GumroadText>
          )}

          {destino && child && (
            <section aria-labelledby="pacote-docs-title">
              <h2 id="pacote-docs-title" style={{ fontSize: 16, fontWeight: 600, margin: '0 0 4px' }}>
                {t('papeis.pacote.docsTitle')}
              </h2>
              {docsError && (
                <GumroadText level="body-sm" as="p" color={colors.ink}>{t('papeis.papelada.loadError')}</GumroadText>
              )}
              {!docsError && docs === null && (
                <GumroadText level="body-sm" as="p" color={colors.ink}>{t('papeis.papelada.loading')}</GumroadText>
              )}
              {docs !== null && docs.length === 0 && (
                <Flex direction="column" gap="2">
                  <GumroadText level="body-sm" as="p" color={colors.ink}>{t('papeis.pacote.docsEmpty')}</GumroadText>
                  <GumroadButton variant="secondary" size="md" asChild>
                    <Link to={`/documents?childId=${encodeURIComponent(child.id)}`} style={{ textDecoration: 'none' }}>
                      {t('papeis.pacote.docsLink')}
                    </Link>
                  </GumroadButton>
                </Flex>
              )}
              {docs !== null && docs.length > 0 && (
                <>
                  <GumroadText level="body-sm" as="p" color={colors.ink} style={{ opacity: 0.75, marginBottom: spacing.sm }}>
                    {t('papeis.pacote.docsHint')}
                  </GumroadText>
                  <Flex direction="column" gap="1">
                    {docs.map((doc) => (
                      <label
                        key={doc.id}
                        style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 44, cursor: 'pointer' }}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected(doc.id)}
                          onChange={() => toggleDoc(doc.id)}
                          style={{ width: 20, height: 20 }}
                        />
                        <span>{documentDisplayName(doc.title)}</span>
                      </label>
                    ))}
                  </Flex>
                </>
              )}
            </section>
          )}

          {destino && docs !== null && docs.length > 0 && (
            <section aria-labelledby="pacote-message-title">
              <h2 id="pacote-message-title" style={{ fontSize: 16, fontWeight: 600, margin: '0 0 8px' }}>
                {t('papeis.pacote.messageHeading')}
              </h2>
              <MessageCard title={t('papeis.pacote.messageTitle')} source={message} />

              <Flex direction="column" gap="2" mt="4">
                <GumroadButton
                  variant="primary"
                  size="lg"
                  onClick={() => void handleSend()}
                  disabled={selectedDocs.length === 0 || sending}
                  loading={sending}
                >
                  {sendLabel}
                </GumroadButton>
                {selectedDocs.length === 0 && (
                  <GumroadText level="body-sm" as="p" color={colors.ink}>{t('papeis.pacote.noneSelected')}</GumroadText>
                )}
              </Flex>
            </section>
          )}

          <div role="status" aria-live="polite">
            {status && <GumroadText level="body-sm" as="p" color={colors.ink}>{status}</GumroadText>}
          </div>
        </Flex>
      )}
    </Box>
  );
}
