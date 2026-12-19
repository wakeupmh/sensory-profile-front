import React, { useEffect, useState } from 'react';
import { Flex } from '@radix-ui/themes';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { borders, colors, shadows, radii, fonts, spacing } from '../../theme/tokens';
import GumroadButton from '../design-system/GumroadButton';
import { GumroadText } from '../design-system/GumroadHeading';
import GumroadModal from '../design-system/GumroadModal';
import DocumentTypeIcon from './DocumentTypeIcon';
import DocumentTypeChips from './DocumentTypeChips';
import { documentApi, appointmentApi, therapyApi, educationPlanApi, schoolCommApi } from '../../services/api';
import {
  canAnalyzeDocument,
  isSupportedAnalyzeMime,
  MAX_ANALYZE_IMAGE_BYTES,
  MAX_ANALYZE_PDF_BYTES,
} from '../../services/api/documents';
import { useAuthContext } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type { DocumentRecord, DocumentResourceType } from '../../types/documents';
import { DOCUMENT_RESOURCE_TYPE_LABELS, formatFileSize } from '../../types/documents';
import './reports.css';

interface ResourceOption {
  id: string;
  label: string;
}

interface DocumentUploadModalProps {
  isOpen: boolean;
  file: File | null;
  childId: string;
  onClose: () => void;
  onUploaded: (document: DocumentRecord, options?: { autoAnalyze?: boolean }) => void;
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  height: '44px',
  padding: '0 12px',
  border: borders.default,
  borderRadius: radii.md,
  fontFamily: fonts.display,
  fontSize: '14px',
  color: colors.ink,
  backgroundColor: 'transparent',
  boxSizing: 'border-box',
  boxShadow: shadows.input,
};

const labelStyle: React.CSSProperties = {
  fontFamily: fonts.display,
  fontSize: '13px',
  fontWeight: 600,
  color: colors.ink,
  marginBottom: '6px',
  display: 'block',
};

async function fetchOptions(
  resourceType: DocumentResourceType,
  childId: string,
  token: string | null,
  lang: string,
  t: TFunction,
): Promise<ResourceOption[]> {
  try {
    switch (resourceType) {
      case 'appointment': {
        const res = await appointmentApi.list(token, { childId });
        return res.data.map((a) => ({
          id: a.id,
          label: `${new Date(a.occurredAt).toLocaleDateString(lang)} — ${a.specialty}`,
        }));
      }
      case 'therapy_session': {
        const res = await therapyApi.getSessions(token, { childId, limit: 30 });
        return res.data.map((s) => ({
          id: s.id,
          label: `${new Date(s.occurredAt).toLocaleDateString(lang)} — ${t(`cGoals.therapyType.${s.therapyType}`, { defaultValue: s.therapyType })}`,
        }));
      }
      case 'education_plan': {
        const plans = await educationPlanApi.list(token, { childId });
        return plans.map((p) => ({ id: p.id, label: `${p.schoolName} — ${t(`cEducation.planType.${p.planType}`, { defaultValue: p.planType })}` }));
      }
      case 'school_comm': {
        const res = await schoolCommApi.list(token, { childId });
        return res.data.map((c) => ({
          id: c.id,
          label: `${new Date(c.occurredAt).toLocaleDateString(lang)} — ${c.subject}`,
        }));
      }
      default:
        return [];
    }
  } catch {
    return [];
  }
}

const DocumentUploadModal: React.FC<DocumentUploadModalProps> = ({ isOpen, file, childId, onClose, onUploaded }) => {
  const { t, i18n } = useTranslation();
  const { getToken } = useAuthContext();
  const toast = useToast();
  const [resourceType, setResourceType] = useState<DocumentResourceType | ''>('');
  const [resourceId, setResourceId] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [options, setOptions] = useState<ResourceOption[]>([]);
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [autoAnalyze, setAutoAnalyze] = useState(true);

  useEffect(() => {
    if (!isOpen) {
      setResourceType('');
      setResourceId('');
      setExpiresAt('');
      setOptions([]);
      setProgress(0);
      setUploading(false);
      setError(null);
      setSuccess(false);
      setAutoAnalyze(true);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!resourceType || !childId) {
      setOptions([]);
      return;
    }
    let cancelled = false;
    (async () => {
      const token = await getToken();
      const opts = await fetchOptions(resourceType, childId, token, i18n.language, t);
      if (!cancelled) setOptions(opts);
    })();
    return () => { cancelled = true; };
  }, [resourceType, childId, getToken, i18n.language, t]);

  if (!file) return null;

  const mimeType = file.type || 'application/octet-stream';
  const fileAnalyzable = canAnalyzeDocument({
    mimeType,
    sizeBytes: file.size,
  });
  const tooLargeForAi = isSupportedAnalyzeMime(mimeType) && !fileAnalyzable;
  const aiLimitLabel = mimeType.toLowerCase() === 'application/pdf'
    ? formatFileSize(MAX_ANALYZE_PDF_BYTES)
    : formatFileSize(MAX_ANALYZE_IMAGE_BYTES);

  const handleUpload = async () => {
    setUploading(true);
    setError(null);
    try {
      const token = await getToken();
      const { document, uploadUrl } = await documentApi.createUploadUrl(token, {
        childId,
        title: file.name,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        resourceType: resourceType || undefined,
        resourceId: resourceType ? resourceId || undefined : undefined,
        expiresAt: expiresAt || undefined,
      });
      await documentApi.uploadToPresignedUrl(uploadUrl, file, setProgress);
      setSuccess(true);
      toast.success(t('cDocuments.uploaded'));
      const shouldAnalyze = fileAnalyzable && autoAnalyze;
      onUploaded(document, { autoAnalyze: shouldAnalyze });
      window.setTimeout(onClose, shouldAnalyze ? 200 : 700);
    } catch {
      setError(t('cDocuments.uploadError'));
    } finally {
      setUploading(false);
    }
  };

  return (
    <GumroadModal
      open={isOpen}
      onClose={onClose}
      title={t('cDocuments.uploadTitle')}
      variant="center"
      maxWidth="460px"
      closeDisabled={uploading}
    >
        <Flex align="center" gap="3" mb="4" style={{ padding: '12px', border: borders.default, borderRadius: radii.md, backgroundColor: colors.surface }}>
          <DocumentTypeIcon mimeType={file.type} size={28} />
          <Flex direction="column" style={{ minWidth: 0 }}>
            <GumroadText level="body-sm" as="span" style={{ fontWeight: 600, wordBreak: 'break-word' }}>{file.name}</GumroadText>
            <GumroadText level="caption" as="span" style={{ opacity: 0.6 }}>{formatFileSize(file.size)}</GumroadText>
          </Flex>
        </Flex>

        <Flex direction="column" gap="3" mb="4">
          <div>
            <label style={labelStyle} htmlFor="docupload-vincular-a">{t('cDocuments.linkRecord')}</label>
            <select id="docupload-vincular-a"
              value={resourceType}
              onChange={(e) => { setResourceType(e.target.value as DocumentResourceType | ''); setResourceId(''); }}
              style={inputStyle}
              disabled={uploading}
            >
              <option value="">{t('cDocuments.none')}</option>
              {(Object.entries(DOCUMENT_RESOURCE_TYPE_LABELS) as [DocumentResourceType, string][]).map(([value, label]) => (
                <option key={value} value={value}>{t(`cDocuments.resourceType.${value}`, { defaultValue: label })}</option>
              ))}
            </select>
          </div>

          {resourceType && (
            <div>
              <label style={labelStyle} htmlFor="docupload-selecione-o">{t('cDocuments.selectRecord')}</label>
              <select id="docupload-selecione-o" value={resourceId} onChange={(e) => setResourceId(e.target.value)} style={inputStyle} disabled={uploading}>
                <option value="">{t('cDocuments.selectPlaceholder')}</option>
                {options.map((opt) => (
                  <option key={opt.id} value={opt.id}>{opt.label}</option>
                ))}
              </select>
              {options.length === 0 && (
                <GumroadText level="caption" as="p" style={{ opacity: 0.6, marginTop: '4px' }}>
                  {t('cDocuments.noRecords')}
                </GumroadText>
              )}
            </div>
          )}

          <DocumentTypeChips disabled={uploading} onPick={(date) => setExpiresAt(date)} />

          <div>
            <label style={labelStyle} htmlFor="docupload-validade">{t('cDocuments.expiryOptional')}</label>
            <input
              id="docupload-validade"
              type="date"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              style={inputStyle}
              disabled={uploading}
            />
            <GumroadText level="caption" as="p" style={{ opacity: 0.6, marginTop: '4px' }}>
              {t('cDocuments.expiryHint')}
            </GumroadText>
          </div>

          {fileAnalyzable ? (
            <label className="report-review__auto-toggle" htmlFor="docupload-auto-analyze">
              <input
                id="docupload-auto-analyze"
                type="checkbox"
                checked={autoAnalyze}
                disabled={uploading}
                onChange={(e) => setAutoAnalyze(e.target.checked)}
              />
              <span>{t('docsQuick.reports.upload.autoAnalyzeLabel')}</span>
            </label>
          ) : tooLargeForAi ? (
            <div
              role="note"
              style={{
                padding: '10px 12px',
                borderRadius: radii.md,
                border: borders.hairline,
                backgroundColor: colors['surface-cream'],
              }}
            >
              <GumroadText level="caption" as="p" style={{ color: colors['ink-muted'] }}>
                {t('docsQuick.reports.upload.tooLargeForAi', { limit: aiLimitLabel })}
              </GumroadText>
            </div>
          ) : null}
        </Flex>

        {uploading && (
          <div style={{ marginBottom: spacing.md }}>
            <div role="progressbar" aria-label={t('cDocuments.uploadProgressAria')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} style={{ width: '100%', height: '18px', border: borders.default, borderRadius: radii.pill, backgroundColor: colors.surface, overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${progress}%`, backgroundColor: success ? colors['brand-mint'] : colors['brand-cyan'], transition: 'width 0.15s ease' }} />
            </div>
            <GumroadText level="caption" as="p" role="status" style={{ marginTop: '4px', opacity: 0.7 }}>
              {success ? t('cDocuments.uploadSuccess') : t('cDocuments.uploadingPct', { progress })}
            </GumroadText>
          </div>
        )}

        {error && (
          <GumroadText level="body-sm" as="p" role="alert" style={{ color: colors.error, marginBottom: spacing.sm }}>
            {error}
          </GumroadText>
        )}

        <Flex gap="2">
          <GumroadButton variant="primary" size="md" onClick={handleUpload} disabled={success} loading={uploading}>
            {uploading ? t('cDocuments.sending') : t('cDocuments.send')}
          </GumroadButton>
          <GumroadButton variant="secondary" size="md" onClick={onClose} disabled={uploading}>
            {t('cDocuments.cancel')}
          </GumroadButton>
        </Flex>
    </GumroadModal>
  );
};

export default DocumentUploadModal;
