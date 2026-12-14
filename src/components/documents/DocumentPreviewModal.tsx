import React, { useEffect, useState } from 'react';
import { Box, Flex } from '@radix-ui/themes';
import { useTranslation } from 'react-i18next';
import { DownloadIcon, ExclamationTriangleIcon } from '@radix-ui/react-icons';
import { colors, radii, fonts, spacing } from '../../theme/tokens';
import GumroadButton from '../design-system/GumroadButton';
import { GumroadText } from '../design-system/GumroadHeading';
import GumroadModal from '../design-system/GumroadModal';
import LoadingSpinner from '../LoadingSpinner';
import DocumentTypeChips from './DocumentTypeChips';
import { documentApi } from '../../services/api';
import { useAuthContext } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type { DocumentRecord } from '../../types/documents';
import { getDocumentKind } from '../../types/documents';

interface DocumentPreviewModalProps {
  document: DocumentRecord | null;
  onClose: () => void;
  onUpdated?: (document: DocumentRecord) => void;
}

const DocumentPreviewModal: React.FC<DocumentPreviewModalProps> = ({ document, onClose, onUpdated }) => {
  const { t } = useTranslation();
  const { getToken } = useAuthContext();
  const toast = useToast();
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expiresAtDraft, setExpiresAtDraft] = useState('');
  const [savingExpiry, setSavingExpiry] = useState(false);

  useEffect(() => {
    if (!document) {
      setDownloadUrl(null);
      return;
    }
    setExpiresAtDraft(document.expiresAt ?? '');
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        setError(null);
        const token = await getToken();
        const res = await documentApi.getDownloadUrl(token, document.id);
        if (!cancelled) setDownloadUrl(res.downloadUrl);
      } catch {
        if (!cancelled) setError(t('cDocuments.loadError'));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [document, getToken, t]);

  if (!document) return null;

  const kind = getDocumentKind(document.mimeType);
  const expiryDirty = expiresAtDraft !== (document.expiresAt ?? '');

  const handleDownload = async () => {
    try {
      const token = await getToken();
      const res = await documentApi.getDownloadUrl(token, document.id);
      window.open(res.downloadUrl, '_blank', 'noopener,noreferrer');
    } catch {
      toast.error(t('cDocuments.downloadError'));
    }
  };

  const handleSaveExpiry = async () => {
    setSavingExpiry(true);
    try {
      const token = await getToken();
      const updated = await documentApi.update(token, document.id, { expiresAt: expiresAtDraft || null });
      onUpdated?.(updated);
      toast.success(t('cDocuments.expiryUpdated'));
    } catch {
      toast.error(t('cDocuments.expirySaveError'));
    } finally {
      setSavingExpiry(false);
    }
  };

  return (
    <GumroadModal
      open={document !== null}
      onClose={onClose}
      title={document.title}
      variant="center"
      maxWidth="720px"
    >
        <Flex justify="end" mb="3">
          <GumroadButton variant="secondary" size="sm" onClick={handleDownload}>
            <DownloadIcon aria-hidden="true" /> {t('cDocuments.download')}
          </GumroadButton>
        </Flex>

        <Box mb="3">
          <DocumentTypeChips disabled={savingExpiry} onPick={(date) => setExpiresAtDraft(date)} />
        </Box>

        <Flex
          align="end"
          gap="3"
          wrap="wrap"
          mb="4"
          style={{
            padding: spacing.sm,
            border: `2px solid ${colors.ink}`,
            borderRadius: radii.md,
            backgroundColor: colors.surface,
          }}
        >
          <div style={{ flex: 1, minWidth: '160px' }}>
            <label
              htmlFor="preview-data-validade"
              style={{
                display: 'block',
                fontFamily: fonts.display,
                fontSize: '13px',
                fontWeight: 600,
                color: colors.ink,
                marginBottom: '6px',
              }}
            >
              {t('cDocuments.expiryDate')}
            </label>
            <input
              id="preview-data-validade"
              type="date"
              value={expiresAtDraft}
              onChange={(e) => setExpiresAtDraft(e.target.value)}
              style={{
                width: '100%',
                height: '40px',
                padding: '0 10px',
                border: `2px solid ${colors.ink}`,
                borderRadius: radii.md,
                fontFamily: fonts.display,
                fontSize: '14px',
                color: colors.ink,
                backgroundColor: 'transparent',
                boxSizing: 'border-box',
              }}
            />
          </div>
          <GumroadButton
            variant="primary"
            size="sm"
            onClick={handleSaveExpiry}
            loading={savingExpiry}
            disabled={!expiryDirty || savingExpiry}
          >
            {savingExpiry ? t('cDocuments.saving') : t('cDocuments.save')}
          </GumroadButton>
        </Flex>

        {loading ? (
          <Flex justify="center" py="6"><LoadingSpinner size="large" text={t('cDocuments.loadingPreview')} /></Flex>
        ) : error ? (
          <Flex align="center" gap="2" role="alert" style={{ color: colors.error }}>
            <ExclamationTriangleIcon aria-hidden="true" />
            <GumroadText level="body-md" as="span">{error}</GumroadText>
          </Flex>
        ) : downloadUrl ? (
          kind === 'image' ? (
            <img src={downloadUrl} alt={document.title} style={{ maxWidth: '100%', maxHeight: '70vh', display: 'block', margin: '0 auto', borderRadius: radii.md, border: `2px solid ${colors.ink}` }} />
          ) : kind === 'pdf' ? (
            <iframe
              src={downloadUrl}
              title={document.title}
              sandbox="allow-same-origin allow-scripts"
              style={{ width: '100%', height: '70vh', border: `2px solid ${colors.ink}`, borderRadius: radii.md }}
            />
          ) : kind === 'video' ? (
            <video src={downloadUrl} controls style={{ width: '100%', maxHeight: '70vh', borderRadius: radii.md, border: `2px solid ${colors.ink}` }} />
          ) : (
            <GumroadText level="body-md" as="p" style={{ opacity: 0.7 }}>
              {t('cDocuments.noPreview', { action: t('cDocuments.download') })}
            </GumroadText>
          )
        ) : null}
    </GumroadModal>
  );
};

export default DocumentPreviewModal;
