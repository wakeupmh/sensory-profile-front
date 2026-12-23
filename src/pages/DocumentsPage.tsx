import { useState, useMemo, useRef, useCallback, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Box, Flex, AlertDialog } from '@radix-ui/themes';
import { ExclamationTriangleIcon, ReaderIcon, UploadIcon } from '@radix-ui/react-icons';
import { documentApi } from '../services/api';
import {
  canAnalyzeDocument,
  inferDocumentSpecialty,
  specialtyToFilterKey,
  type ReportAnalysisResult,
  type ReportFilterKey,
} from '../services/api/documents';
import {
  loadAnalyzedReportMeta,
  saveAnalyzedReportMeta,
  type AnalyzedReportMeta,
} from '../services/analyzedReportMeta';
import type { DocumentRecord } from '../types/documents';
import { getExpiryStatus } from '../types/documents';
import { useAuthContext } from '../context/AuthContext';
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
import DocumentUploadModal from '../components/documents/DocumentUploadModal';
import DocumentCard from '../components/documents/DocumentCard';
import DocumentPreviewModal from '../components/documents/DocumentPreviewModal';
import ReportAnalyzeModal from '../components/documents/ReportAnalyzeModal';
import HorizonGlyph from '../components/domain/HorizonGlyph';
import RequestDocumentCard from '../components/documents/RequestDocumentCard';
import '../components/documents/reports.css';

const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25MB
const ACCEPTED_PREFIXES = ['application/pdf', 'image/', 'video/'];

const SPECIALTY_FILTERS: readonly ReportFilterKey[] = [
  'all',
  'fonoaudiologia',
  'terapia_ocupacional',
  'psicologia',
  'neuropediatria',
  'escola',
  'outro',
] as const;

function timelineMonthKey(iso: string): string {
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(`${iso}T12:00:00`) : new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '0000-00';
  const y = parsed.getFullYear();
  const m = String(parsed.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function formatMonthLabel(monthKey: string, lang: string): string {
  if (monthKey === '0000-00') return '';
  const [y, m] = monthKey.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, 1);
  return date.toLocaleDateString(lang, { month: 'long', year: 'numeric' });
}

export default function DocumentsPage() {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const { children, childrenLoaded, childrenError, reloadChildren, selectedChildId, setSelectedChildId, effectiveChildId, getTokenRef } = useDomainPage();

  const { session } = useAuthContext();
  const userId = session?.user?.id ?? null;
  const quickFileInputRef = useRef<HTMLInputElement>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [previewDoc, setPreviewDoc] = useState<DocumentRecord | null>(null);
  const [analyzingDoc, setAnalyzingDoc] = useState<DocumentRecord | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<ReportFilterKey>('all');
  const [analyzedMetaById, setAnalyzedMetaById] = useState<Record<string, AnalyzedReportMeta>>(
    () => loadAnalyzedReportMeta(userId),
  );

  useEffect(() => {
    setAnalyzedMetaById(loadAnalyzedReportMeta(userId));
  }, [userId]);

  const updateAnalyzedMeta = useCallback(
    (updater: (prev: Record<string, AnalyzedReportMeta>) => Record<string, AnalyzedReportMeta>) => {
      setAnalyzedMetaById((prev) => {
        const next = updater(prev);
        saveAnalyzedReportMeta(userId, next);
        return next;
      });
    },
    [userId],
  );

  const { data, loading, error, reload: fetchDocuments, setData } = useDomainResource(
    (token) => documentApi.list(token, { childId: effectiveChildId }),
    [effectiveChildId],
    { errorMessage: t('p1Documents.errLoad'), enabled: Boolean(effectiveChildId) },
  );

  const documents = useMemo(() => data ?? [], [data]);
  const selectedChild = useMemo(
    () => children.find((c) => c.id === effectiveChildId) ?? null,
    [children, effectiveChildId],
  );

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

  const handleUploaded = (doc: DocumentRecord, options?: { autoAnalyze?: boolean }) => {
    setDocuments((prev) => [doc, ...prev]);
    if (options?.autoAnalyze && canAnalyzeDocument(doc)) {
      setAnalyzingDoc(doc);
    }
  };

  const handleUpdated = (doc: DocumentRecord) => {
    setDocuments((prev) => prev.map((d) => (d.id === doc.id ? doc : d)));
    setPreviewDoc(doc);
  };

  const handleAnalyzed = useCallback((docId: string, result: ReportAnalysisResult) => {
    updateAnalyzedMeta((prev) => ({
      ...prev,
      [docId]: {
        specialty: result.specialty,
        reportDate: result.reportDate,
        applied: prev[docId]?.applied ?? false,
      },
    }));
  }, [updateAnalyzedMeta]);

  const handleApplied = useCallback((docId: string, result: ReportAnalysisResult) => {
    updateAnalyzedMeta((prev) => ({
      ...prev,
      [docId]: {
        specialty: result.specialty,
        reportDate: result.reportDate,
        applied: true,
      },
    }));
  }, [updateAnalyzedMeta]);

  const handleDelete = async (id: string) => {
    setDeletingId(null);
    try {
      const token = await getTokenRef.current();
      await documentApi.delete(token, id);
      setDocuments((prev) => prev.filter((d) => d.id !== id));
      updateAnalyzedMeta((prev) => {
        if (!(id in prev)) return prev;
        const next = { ...prev };
        delete next[id];
        return next;
      });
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

  const filterCounts = useMemo(() => {
    const counts: Record<ReportFilterKey, number> = {
      all: documents.length,
      fonoaudiologia: 0,
      terapia_ocupacional: 0,
      psicologia: 0,
      neuropediatria: 0,
      escola: 0,
      outro: 0,
    };
    for (const doc of documents) {
      const spec = analyzedMetaById[doc.id]?.specialty ?? inferDocumentSpecialty(doc);
      counts[specialtyToFilterKey(spec)] += 1;
    }
    return counts;
  }, [documents, analyzedMetaById]);

  const filteredDocuments = useMemo(() => {
    if (activeFilter === 'all') return documents;
    return documents.filter((doc) => {
      const spec = analyzedMetaById[doc.id]?.specialty ?? inferDocumentSpecialty(doc);
      return specialtyToFilterKey(spec) === activeFilter;
    });
  }, [documents, activeFilter, analyzedMetaById]);

  // Group into calm chronological month/year timeline buckets (newest first)
  const timelineGroups = useMemo(() => {
    const getSortDate = (doc: DocumentRecord) =>
      analyzedMetaById[doc.id]?.reportDate || doc.createdAt || '';

    const sorted = [...filteredDocuments].sort((a, b) => {
      const da = new Date(getSortDate(a)).getTime() || 0;
      const db = new Date(getSortDate(b)).getTime() || 0;
      return db - da;
    });

    const buckets = new Map<string, DocumentRecord[]>();
    for (const doc of sorted) {
      const key = timelineMonthKey(getSortDate(doc));
      const existing = buckets.get(key);
      if (existing) existing.push(doc);
      else buckets.set(key, [doc]);
    }

    return Array.from(buckets.entries()).map(([monthKey, items]) => ({
      monthKey,
      label: formatMonthLabel(monthKey, i18n.language) || t('docsQuick.reports.timeline.undated'),
      items,
    }));
  }, [filteredDocuments, analyzedMetaById, i18n.language, t]);

  if (childrenLoaded && !childrenError && children.length === 0) {
    return <NoChildrenPage title={t('p1Documents.title')} subtitle={t('p1Documents.subtitle')} />;
  }

  return (
    <Box>
      <Flex justify="between" align={{ initial: 'start', sm: 'center' }} mb="5" gap="4" direction={{ initial: 'column', sm: 'row' }}>
        <Box>
          <GumroadHeading level="display-sm" as="h1" style={{ marginBottom: spacing.xs }}>
            {t('p1Documents.title')}
          </GumroadHeading>
          <GumroadText level="body-sm" as="p" style={{ color: colors['ink-muted'] }}>
            {t('p1Documents.subtitle')}
          </GumroadText>
        </Box>
      </Flex>

      {/* Warm Mar vivo Hero / CTA Card */}
      <section
        className="reports-hero"
        aria-label={t('docsQuick.reports.hero.title')}
        // Um só lugar para enviar: o botão, ou o arquivo solto em cima do cartão.
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const file = e.dataTransfer.files?.[0];
          if (file && effectiveChildId) handleFileSelected(file);
        }}
      >
        <div className="reports-hero__inner">
          <div>
            <span className="reports-hero__eyebrow">
              <ReaderIcon width={12} height={12} aria-hidden="true" />
              {t('docsQuick.reports.hero.eyebrow')}
            </span>
            <GumroadHeading level="title-lg" as="h2" className="reports-hero__title">
              {t('docsQuick.reports.hero.title')}
            </GumroadHeading>
            <GumroadText level="body-sm" as="p" className="reports-hero__subtitle">
              {t('docsQuick.reports.hero.subtitle')}
            </GumroadText>
          </div>
          <div className="reports-hero__actions">
            <div className="reports-hero__sail" aria-hidden="true">
              <HorizonGlyph size={56} />
            </div>
            <input
              ref={quickFileInputRef}
              type="file"
              accept="application/pdf,image/*,video/*"
              style={{ display: 'none' }}
              tabIndex={-1}
              aria-hidden="true"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFileSelected(file);
                e.target.value = '';
              }}
            />
            <GumroadButton
              variant="primary"
              size="md"
              disabled={!effectiveChildId}
              onClick={() => quickFileInputRef.current?.click()}
            >
              <UploadIcon width={16} height={16} aria-hidden="true" />
              {t('docsQuick.reports.hero.cta')}
            </GumroadButton>
          </div>
        </div>
      </section>

      <ChildSelector children={children} selectedChildId={selectedChildId} onChange={setSelectedChildId} loading={!childrenLoaded} />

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
          {uploadError && (
            <GumroadText level="body-sm" as="p" role="alert" style={{ color: colors.error, marginBottom: spacing.lg }}>
              {uploadError}
            </GumroadText>
          )}

          {/* Specialty filter chips */}
          {documents.length > 0 && (
            <div
              className="reports-filters"
              role="group"
              aria-label={t('docsQuick.reports.filters.ariaLabel')}
            >
              {SPECIALTY_FILTERS.map((key) => {
                const isActive = activeFilter === key;
                const count = filterCounts[key];
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={isActive}
                    className="reports-chip"
                    onClick={() => setActiveFilter(key)}
                  >
                    <span>{t(`docsQuick.reports.filters.${key}`)}</span>
                    <span className="reports-chip__count">({count})</span>
                  </button>
                );
              })}
            </div>
          )}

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
          ) : filteredDocuments.length === 0 ? (
            <div className="vela-learn-empty">
              <Flex direction="column" align="center" gap="3">
                <GumroadText level="body-sm" as="p" style={{ color: colors['ink-muted'] }}>
                  {t('docsQuick.reports.filters.emptyFiltered')}
                </GumroadText>
                <GumroadButton variant="secondary" size="sm" onClick={() => setActiveFilter('all')}>
                  {t('docsQuick.reports.filters.clear')}
                </GumroadButton>
              </Flex>
            </div>
          ) : (
            <div className="reports-timeline" style={{ marginBottom: spacing.xl }}>
              {timelineGroups.map((group) => (
                <section key={group.monthKey} className="reports-timeline__group" aria-label={group.label}>
                  <div className="reports-timeline__heading">
                    <span className="reports-timeline__dot" aria-hidden="true" />
                    <span className="reports-timeline__label">{group.label}</span>
                  </div>
                  <div className="reports-timeline__grid">
                    {group.items.map((doc) => {
                      const meta = analyzedMetaById[doc.id];
                      return (
                        <DocumentCard
                          key={doc.id}
                          document={doc}
                          onOpen={setPreviewDoc}
                          onDelete={setDeletingId}
                          onAnalyze={setAnalyzingDoc}
                          specialtyOverride={meta?.specialty}
                          reportDateOverride={meta?.reportDate}
                          analyzed={meta?.applied}
                        />
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}

          <RequestDocumentCard
            documents={documents}
            childName={selectedChild?.name}
          />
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

      <ReportAnalyzeModal
        document={analyzingDoc}
        childId={effectiveChildId}
        childName={selectedChild?.name}
        onClose={() => setAnalyzingDoc(null)}
        onAnalyzed={handleAnalyzed}
        onApplied={handleApplied}
      />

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
