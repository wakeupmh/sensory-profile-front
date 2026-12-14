import { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Box, Flex, AlertDialog } from '@radix-ui/themes';
import { ExclamationTriangleIcon } from '@radix-ui/react-icons';
import { documentApi } from '../services/api';
import type { DocumentRecord } from '../types/documents';
import { getExpiryStatus } from '../types/documents';
import { useToast } from '../context/ToastContext';
import { useDomainPage } from '../hooks/useDomainPage';
import { useDomainResource } from '../hooks/useDomainResource';
import { ChildSelector } from '../components/domain/ChildSelector';
import { NoChildrenPage } from '../components/domain/NoChildrenPrompt';
import { ErrorState } from '../components/domain/ErrorState';
import { colors, spacing } from '../theme/tokens';
import GumroadButton from '../components/design-system/GumroadButton';
import GumroadHeading, { GumroadText } from '../components/design-system/GumroadHeading';
import { DocumentsGridSkeleton } from '../components/skeletons/PageSkeletons';
import UploadDropzone from '../components/documents/UploadDropzone';
import DocumentUploadModal from '../components/documents/DocumentUploadModal';
import DocumentCard from '../components/documents/DocumentCard';
import DocumentPreviewModal from '../components/documents/DocumentPreviewModal';
import HorizonGlyph from '../components/domain/HorizonGlyph';
import RequestDocumentCard from '../components/documents/RequestDocumentCard';

const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25MB
const ACCEPTED_PREFIXES = ['application/pdf', 'image/', 'video/'];

export default function DocumentsPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const { children, childrenLoaded, childrenError, reloadChildren, selectedChildId, setSelectedChildId, effectiveChildId, getTokenRef } = useDomainPage();

  const [uploadError, setUploadError] = useState<string | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [previewDoc, setPreviewDoc] = useState<DocumentRecord | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const { data, loading, error, reload: fetchDocuments, setData } = useDomainResource(
    (token) => documentApi.list(token, { childId: effectiveChildId }),
    [effectiveChildId],
    { errorMessage: t('p1Documents.errLoad'), enabled: Boolean(effectiveChildId) },
  );

  const documents = useMemo(() => data ?? [], [data]);
  // Atualização otimista: o upload aparece na hora, sem esperar uma nova
  // busca. Era `setDocuments` antes de a busca virar hook.
  const setDocuments = (update: (previous: DocumentRecord[]) => DocumentRecord[]) =>
    setData((previous) => update(previous ?? []));

  const handleFileSelected = (file: File) => {
    setUploadError(null);
    if (file.size > MAX_FILE_SIZE) {
      setUploadError(t('p1Documents.tooLarge'));
      return;
    }
    if (!ACCEPTED_PREFIXES.some((prefix) => file.type.startsWith(prefix))) {
      setUploadError(t('p1Documents.badType'));
      return;
    }
    setPendingFile(file);
  };

  const handleUploaded = (doc: DocumentRecord) => {
    setDocuments((prev) => [doc, ...prev]);
  };

  const handleUpdated = (doc: DocumentRecord) => {
    setDocuments((prev) => prev.map((d) => (d.id === doc.id ? doc : d)));
    setPreviewDoc(doc);
  };

  const handleDelete = async (id: string) => {
    setDeletingId(null);
    try {
      const token = await getTokenRef.current();
      await documentApi.delete(token, id);
      setDocuments((prev) => prev.filter((d) => d.id !== id));
      toast.success(t('p1Documents.deleted'));
    } catch {
      toast.error(t('p1Documents.deleteFail'));
    }
  };

  const expiringCount = useMemo(
    () => documents.filter((d) => {
      const status = getExpiryStatus(d.expiresAt);
      return status === 'expired' || status === 'expiring-soon';
    }).length,
    [documents],
  );


  if (childrenLoaded && !childrenError && children.length === 0) {
    return <NoChildrenPage title={t('p1Documents.title')} subtitle={t('p1Documents.subtitle')} />;
  }
  return (
    <Box>
      <Flex justify="between" align={{ initial: 'start', sm: 'center' }} mb="6" gap="4" direction={{ initial: 'column', sm: 'row' }}>
        <Box>
          <GumroadHeading level="display-sm" as="h1" style={{ marginBottom: spacing.xs }}>
            {t('p1Documents.title')}
          </GumroadHeading>
          <GumroadText level="body-sm" as="p" style={{ color: colors['ink-muted'] }}>
            {t('p1Documents.subtitle')}
          </GumroadText>
        </Box>
      </Flex>

      <ChildSelector children={children} selectedChildId={selectedChildId} onChange={setSelectedChildId} loading={!childrenLoaded} />

      {effectiveChildId && (
        <RequestDocumentCard
          documents={documents}
          childName={children.find((c) => c.id === effectiveChildId)?.name}
        />
      )}

      {expiringCount > 0 && (
        <div role="alert" className="vela-notice" style={{ marginBottom: spacing.md }}>
          <Flex align="center" gap="2">
            <ExclamationTriangleIcon aria-hidden="true" />
            <GumroadText level="body-sm" as="p">
              {t('p1Documents.expiring', { count: expiringCount })}
            </GumroadText>
          </Flex>
        </div>
      )}

      {childrenError ? (
        <ErrorState message={childrenError} onRetry={reloadChildren} />
      ) : !childrenLoaded ? null : !effectiveChildId ? (
        <div className="vela-learn-empty">
          <GumroadText level="body-md" as="p" style={{ color: colors['ink-muted'] }}>
            {t('p1Documents.selectChild')}
          </GumroadText>
        </div>
      ) : (
        <>
          <Box style={{ marginBottom: spacing.lg }}>
            <UploadDropzone onFileSelected={handleFileSelected} />
            {uploadError && (
              <GumroadText level="body-sm" as="p" style={{ color: colors.error, marginTop: spacing.xs }}>
                {uploadError}
              </GumroadText>
            )}
          </Box>

          {loading ? (
            <DocumentsGridSkeleton />
          ) : error ? (
            <ErrorState message={error} onRetry={fetchDocuments} retryLabel={t('p1Common.retry')} />
          ) : documents.length === 0 ? (
            <div className="vela-learn-empty">
              <Flex direction="column" align="center" gap="3">
                <HorizonGlyph size={52} />
                <GumroadText level="body-sm" as="p" style={{ color: colors['ink-muted'] }}>
                  {t('p1Documents.empty')}
                </GumroadText>
              </Flex>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: '16px' }}>
              {documents.map((doc) => (
                <DocumentCard key={doc.id} document={doc} onOpen={setPreviewDoc} onDelete={setDeletingId} />
              ))}
            </div>
          )}
        </>
      )}

      <DocumentUploadModal
        isOpen={!!pendingFile}
        file={pendingFile}
        childId={effectiveChildId}
        onClose={() => setPendingFile(null)}
        onUploaded={handleUploaded}
      />

      <DocumentPreviewModal document={previewDoc} onClose={() => setPreviewDoc(null)} onUpdated={handleUpdated} />

      <AlertDialog.Root open={!!deletingId} onOpenChange={(open) => !open && setDeletingId(null)}>
        <AlertDialog.Content size="2">
          <AlertDialog.Title>{t('p1Documents.deleteTitle')}</AlertDialog.Title>
          <AlertDialog.Description size="2">
            {t('p1Documents.deleteBody')}
          </AlertDialog.Description>
          <Flex gap="3" mt="4" justify="end">
            <AlertDialog.Cancel>
              <GumroadButton variant="secondary" size="sm">{t('p1Documents.cancel')}</GumroadButton>
            </AlertDialog.Cancel>
            <AlertDialog.Action>
              <GumroadButton variant="danger" size="sm" onClick={() => deletingId && handleDelete(deletingId)}>
                {t('p1Documents.delete')}
              </GumroadButton>
            </AlertDialog.Action>
          </Flex>
        </AlertDialog.Content>
      </AlertDialog.Root>
    </Box>
  );
}
