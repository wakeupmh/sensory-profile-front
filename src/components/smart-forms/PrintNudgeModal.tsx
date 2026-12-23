import React, { useEffect, useMemo, useState } from 'react';
import { Box, Flex } from '@radix-ui/themes';
import {
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowUpIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  DownloadIcon,
  FileTextIcon,
  ResetIcon,
} from '@radix-ui/react-icons';
import { useTranslation } from 'react-i18next';
import { borders, colors, fonts, radii, spacing } from '../../theme/tokens';
import type {
  SmartFormAnswerValue,
  SmartFormLayoutOverride,
  SmartFormSchema,
} from '../../types/smartForms';
import { useToast } from '../../context/ToastContext';
import GumroadButton from '../design-system/GumroadButton';
import GumroadModal from '../design-system/GumroadModal';
import GumroadHeading, { GumroadText } from '../design-system/GumroadHeading';
import {
  clamp01,
  evaluateOverlayQuality,
  formatSmartFormAnswer,
  generateFilledPdf,
} from './pdfExport';

interface PrintNudgeModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  childName: string;
  schema: SmartFormSchema;
  answers: Record<string, SmartFormAnswerValue>;
  layoutOverrides: Record<string, SmartFormLayoutOverride>;
  onChangeLayoutOverrides: (next: Record<string, SmartFormLayoutOverride>) => void;
  sourceUrl: string | null;
  sourceMime: string;
  sourceFilename?: string;
  pageUrls: string[];
  onSaveToDocuments?: (pdfBlob: Blob) => Promise<void>;
}

interface OverlayExportIssues {
  clippedFields: number;
  acroformOverwritesPrevented: number;
  skipped: number;
}

const NUDGE_STEP = 0.006;

const PrintNudgeModal: React.FC<PrintNudgeModalProps> = ({
  open,
  onClose,
  title,
  childName,
  schema,
  answers,
  layoutOverrides,
  onChangeLayoutOverrides,
  sourceUrl,
  sourceMime,
  sourceFilename,
  pageUrls,
  onSaveToDocuments,
}) => {
  const { t } = useTranslation();
  const toast = useToast();
  const hasVisualPages = pageUrls.length > 0;
  const overlayQuality = useMemo(
    () =>
      evaluateOverlayQuality({
        sourceMime,
        sourceFilename,
        schema,
        answers,
        layoutOverrides,
        totalPages: pageUrls.length,
      }),
    [sourceMime, sourceFilename, schema, answers, layoutOverrides, pageUrls.length],
  );
  // Always default to safe_packet when visual pages exist; overlay is opt-in only.
  const [mode, setMode] = useState<'safe_packet' | 'overlay' | 'summary'>(() =>
    hasVisualPages ? 'safe_packet' : 'summary',
  );
  const [page, setPage] = useState(1);
  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [savingDoc, setSavingDoc] = useState(false);
  const [overlayIssues, setOverlayIssues] = useState<OverlayExportIssues | null>(null);

  useEffect(() => {
    if (!open || mode !== 'summary') {
      if (document.body.dataset.printTarget === 'smart-form-summary') {
        delete document.body.dataset.printTarget;
      }
      return;
    }
    document.body.dataset.printTarget = 'smart-form-summary';
    return () => {
      if (document.body.dataset.printTarget === 'smart-form-summary') {
        delete document.body.dataset.printTarget;
      }
    };
  }, [open, mode]);

  const allFields = useMemo(
    () => schema.sections.flatMap((s) => s.fields),
    [schema.sections],
  );

  const pageFields = useMemo(
    () =>
      allFields.filter(
        (f) =>
          (layoutOverrides[f.id]?.page ?? f.target?.page ?? 1) === page &&
          answers[f.id] !== undefined &&
          answers[f.id] !== '' &&
          answers[f.id] !== null,
      ),
    [allFields, page, answers, layoutOverrides],
  );

  const selectedField = allFields.find((f) => f.id === selectedFieldId) ?? null;

  const nudgeField = (fieldId: string, dxDelta: number, dyDelta: number, fontDelta = 0) => {
    const prev = layoutOverrides[fieldId] ?? { dx: 0, dy: 0, fontScale: 1 };
    onChangeLayoutOverrides({
      ...layoutOverrides,
      [fieldId]: {
        ...prev,
        dx: Math.max(-0.4, Math.min(0.4, (prev.dx ?? 0) + dxDelta)),
        dy: Math.max(-0.4, Math.min(0.4, (prev.dy ?? 0) + dyDelta)),
        fontScale: Math.max(0.6, Math.min(1.6, (prev.fontScale ?? 1) + fontDelta)),
      },
    });
  };

  const resetFieldNudge = (fieldId: string) => {
    const next = { ...layoutOverrides };
    delete next[fieldId];
    onChangeLayoutOverrides(next);
  };

  const buildPdfBlob = async (): Promise<Blob> => {
    let sourceBytes: Uint8Array | null = null;
    if (sourceUrl) {
      const resp = await fetch(sourceUrl);
      if (!resp.ok) throw new Error('SOURCE_FETCH_FAILED');
      sourceBytes = new Uint8Array(await resp.arrayBuffer());
    }

    let pageImages: Array<{ bytes: Uint8Array; mimeType: string }> | undefined;
    if ((!sourceBytes || sourceMime !== 'application/pdf') && pageUrls.length > 0) {
      pageImages = await Promise.all(
        pageUrls.map(async (url) => {
          const r = await fetch(url);
          if (!r.ok) throw new Error('PAGE_FETCH_FAILED');
          return {
            bytes: new Uint8Array(await r.arrayBuffer()),
            mimeType: r.headers.get('content-type') || 'image/jpeg',
          };
        }),
      );
    }

    const res = await generateFilledPdf({
      sourceBytes,
      sourceMime,
      sourceFilename,
      pageImages,
      schema,
      answers,
      layoutOverrides,
      exportMode: mode === 'overlay' ? 'overlay' : 'safe_packet',
      title,
      childName,
      pageCount: pageUrls.length || undefined,
      flatten: true,
    });
    if (
      res.effectiveMode === 'overlay' &&
      (res.stats.clippedFields > 0 ||
        res.stats.acroformOverwritesPrevented > 0 ||
        res.stats.skipped > 0)
    ) {
      setOverlayIssues({
        clippedFields: res.stats.clippedFields,
        acroformOverwritesPrevented: res.stats.acroformOverwritesPrevented,
        skipped: res.stats.skipped,
      });
    } else {
      setOverlayIssues(null);
    }
    return res.blob;
  };

  const handleDownloadPdf = async () => {
    setExporting(true);
    try {
      const blob = await buildPdfBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const safeName = title.toLowerCase().replace(/[^a-z0-9-_]+/gi, '-').replace(/^-|-$/g, '') || 'formulario';
      a.download = `${safeName}-preenchido.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      toast.success(t('smartForms.print.downloadReady'));
    } catch {
      toast.error(t('smartForms.print.exportFailed'));
    } finally {
      setExporting(false);
    }
  };

  const handlePrint = async () => {
    if (mode === 'summary') {
      document.body.dataset.printTarget = 'smart-form-summary';
      window.print();
      return;
    }
    setExporting(true);
    try {
      const blob = await buildPdfBlob();
      const url = URL.createObjectURL(blob);
      const win = window.open(url, '_blank', 'noopener,noreferrer');
      if (win) {
        win.addEventListener('load', () => {
          try {
            win.print();
          } catch {
            // Browser PDF viewer handles print action if sandboxed
          }
        });
      } else {
        window.print();
      }
    } catch {
      toast.error(t('smartForms.print.exportFailed'));
    } finally {
      setExporting(false);
    }
  };

  const handleSaveToDocs = async () => {
    if (!onSaveToDocuments) return;
    setSavingDoc(true);
    try {
      const blob = await buildPdfBlob();
      await onSaveToDocuments(blob);
      toast.success(t('smartForms.print.savedToDocs'));
    } catch {
      toast.error(t('smartForms.print.saveDocsFailed'));
    } finally {
      setSavingDoc(false);
    }
  };

  return (
    <GumroadModal
      open={open}
      onClose={onClose}
      title={t('smartForms.print.modalTitle')}
      variant="center"
      maxWidth="920px"
    >
      <Flex justify="between" align="center" wrap="wrap" gap="3" mb="4" className="screen-only">
        <Flex gap="2" wrap="wrap">
          {hasVisualPages && (
            <GumroadButton
              variant={mode === 'safe_packet' ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setMode('safe_packet')}
            >
              <FileTextIcon aria-hidden="true" />
              {t('smartForms.print.tabSafePacket')}
            </GumroadButton>
          )}
          {hasVisualPages && (
            <GumroadButton
              variant={mode === 'overlay' ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setMode('overlay')}
            >
              {t('smartForms.print.tabOriginalPdf')}
            </GumroadButton>
          )}
          <GumroadButton
            variant={mode === 'summary' ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => setMode('summary')}
          >
            <FileTextIcon aria-hidden="true" />
            {t('smartForms.print.tabSummarySheet')}
          </GumroadButton>
        </Flex>

        <Flex gap="2" wrap="wrap">
          {hasVisualPages && (
            <GumroadButton variant="secondary" size="sm" loading={exporting} onClick={handleDownloadPdf}>
              <DownloadIcon aria-hidden="true" />
              {t('smartForms.print.downloadPdf')}
            </GumroadButton>
          )}
          {onSaveToDocuments && hasVisualPages && (
            <GumroadButton variant="secondary" size="sm" loading={savingDoc} onClick={handleSaveToDocs}>
              {t('smartForms.print.saveToDocs')}
            </GumroadButton>
          )}
          <GumroadButton variant="primary" size="sm" loading={exporting} onClick={handlePrint}>
            {t('smartForms.print.printNow')}
          </GumroadButton>
        </Flex>
      </Flex>

      {overlayQuality.failedPages.length > 0 && (
        <Box
          role="alert"
          mb="3"
          className="screen-only"
          style={{
            padding: spacing.sm,
            borderRadius: radii.md,
            backgroundColor: '#FFF3E8',
            border: '1px solid #C25414',
            color: '#7C2D12',
          }}
        >
          <GumroadText level="body-sm" as="p" color="#7C2D12" style={{ fontWeight: 700 }}>
            {t('smartForms.print.failedPagesTitle', { pages: overlayQuality.failedPages.join(', ') })}
          </GumroadText>
          <GumroadText level="caption" as="p" color="#7C2D12">
            {t('smartForms.print.failedPagesBody')}
          </GumroadText>
        </Box>
      )}

      {overlayQuality.unreadPages.length > 0 && (
        <Box
          mb="3"
          className="screen-only"
          style={{
            padding: spacing.sm,
            borderRadius: radii.md,
            backgroundColor: colors['surface-cream'],
            border: borders.hairline,
          }}
        >
          <GumroadText level="caption" as="p" color={colors['ink-muted']}>
            {t('smartForms.print.unreadPagesNotice', { pages: overlayQuality.unreadPages.join(', ') })}
          </GumroadText>
        </Box>
      )}

      {mode === 'safe_packet' && hasVisualPages && (
        <Box
          mb="3"
          className="screen-only"
          style={{
            padding: spacing.sm,
            borderRadius: radii.md,
            backgroundColor: colors['surface-cream'],
            border: borders.hairline,
          }}
        >
          <GumroadText level="caption" as="p" color={colors['ink-muted']}>
            {t('smartForms.print.safePacketNotice')}
          </GumroadText>
        </Box>
      )}

      {overlayIssues && mode === 'overlay' && (
        <Box
          role="alert"
          mb="3"
          className="screen-only"
          style={{
            padding: spacing.sm,
            borderRadius: radii.md,
            backgroundColor: '#FFF3E8',
            border: '1px solid #C25414',
            color: '#7C2D12',
          }}
        >
          <GumroadText level="body-sm" as="p" color="#7C2D12" style={{ fontWeight: 700 }}>
            {t('smartForms.print.overlayIssuesTitle')}
          </GumroadText>
          <GumroadText level="caption" as="p" color="#7C2D12">
            {t('smartForms.print.overlayIssuesDetail', {
              details: [
                overlayIssues.clippedFields > 0
                  ? t('smartForms.print.overlayIssueClipped', { count: overlayIssues.clippedFields })
                  : null,
                overlayIssues.acroformOverwritesPrevented > 0
                  ? t('smartForms.print.overlayIssueOverwrites', { count: overlayIssues.acroformOverwritesPrevented })
                  : null,
                overlayIssues.skipped > 0
                  ? t('smartForms.print.overlayIssueSkipped', { count: overlayIssues.skipped })
                  : null,
              ]
                .filter(Boolean)
                .join(' · '),
            })}
          </GumroadText>
        </Box>
      )}

      {mode === 'overlay' && hasVisualPages ? (
        <Box>
          <Flex
            justify="between"
            align="center"
            wrap="wrap"
            gap="2"
            mb="3"
            className="screen-only"
            style={{
              padding: spacing.sm,
              borderRadius: radii.md,
              backgroundColor: colors['surface-cream'],
              border: borders.hairline,
            }}
          >
            <GumroadText level="caption" as="span" color={colors['ink-muted']}>
              {selectedField
                ? t('smartForms.print.nudgeActive', { label: selectedField.label })
                : t('smartForms.print.nudgeHint')}
            </GumroadText>

            {selectedField && (
              <Flex align="center" gap="1" wrap="wrap">
                <GumroadButton variant="secondary" size="sm" aria-label={t('smartForms.print.nudgeLeft')} onClick={() => nudgeField(selectedField.id, -NUDGE_STEP, 0)} style={{ padding: '0 8px', height: '30px' }}>
                  <ArrowLeftIcon aria-hidden="true" />
                </GumroadButton>
                <GumroadButton variant="secondary" size="sm" aria-label={t('smartForms.print.nudgeUp')} onClick={() => nudgeField(selectedField.id, 0, -NUDGE_STEP)} style={{ padding: '0 8px', height: '30px' }}>
                  <ArrowUpIcon aria-hidden="true" />
                </GumroadButton>
                <GumroadButton variant="secondary" size="sm" aria-label={t('smartForms.print.nudgeDown')} onClick={() => nudgeField(selectedField.id, 0, NUDGE_STEP)} style={{ padding: '0 8px', height: '30px' }}>
                  <ArrowDownIcon aria-hidden="true" />
                </GumroadButton>
                <GumroadButton variant="secondary" size="sm" aria-label={t('smartForms.print.nudgeRight')} onClick={() => nudgeField(selectedField.id, NUDGE_STEP, 0)} style={{ padding: '0 8px', height: '30px' }}>
                  <ArrowRightIcon aria-hidden="true" />
                </GumroadButton>
                <GumroadButton variant="secondary" size="sm" onClick={() => nudgeField(selectedField.id, 0, 0, -0.1)} style={{ padding: '0 8px', height: '30px' }}>
                  A-
                </GumroadButton>
                <GumroadButton variant="secondary" size="sm" onClick={() => nudgeField(selectedField.id, 0, 0, 0.1)} style={{ padding: '0 8px', height: '30px' }}>
                  A+
                </GumroadButton>
                <GumroadButton variant="ghost" size="sm" onClick={() => resetFieldNudge(selectedField.id)} aria-label={t('smartForms.print.resetNudge')} style={{ padding: '0 8px', height: '30px' }}>
                  <ResetIcon aria-hidden="true" />
                </GumroadButton>
              </Flex>
            )}
          </Flex>

          {pageUrls.length > 1 && (
            <Flex justify="center" align="center" gap="3" mb="3" className="screen-only">
              <GumroadButton variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} aria-label={t('smartForms.preview.prevPage')} style={{ minHeight: '44px', minWidth: '44px', padding: '0 10px' }}>
                <ChevronLeftIcon aria-hidden="true" />
              </GumroadButton>
              <GumroadText level="caption" as="span" style={{ fontWeight: 700 }}>
                {t('smartForms.preview.pageCounter', { current: page, total: pageUrls.length })}
              </GumroadText>
              <GumroadButton variant="secondary" size="sm" disabled={page >= pageUrls.length} onClick={() => setPage((p) => p + 1)} aria-label={t('smartForms.preview.nextPage')} style={{ minHeight: '44px', minWidth: '44px', padding: '0 10px' }}>
                <ChevronRightIcon aria-hidden="true" />
              </GumroadButton>
            </Flex>
          )}

          <div
            className="paper-surface"
            style={{
              position: 'relative',
              width: '100%',
              backgroundColor: '#FFFFFF',
              border: borders.default,
              borderRadius: radii.md,
              overflow: 'hidden',
            }}
          >
            <img
              src={pageUrls[page - 1]}
              alt={t('smartForms.preview.pageAlt', { page })}
              style={{ width: '100%', height: 'auto', display: 'block' }}
            />

            {pageFields.map((field) => {
              const override = layoutOverrides[field.id];
              const rawValue = answers[field.id];
              const isSelected = selectedFieldId === field.id;
              const selectedValues = Array.isArray(rawValue) ? rawValue.map(String) : [String(rawValue)];
              const matchedOptions = (field.options ?? []).filter((o) => o.box && selectedValues.includes(o.value));

              if (matchedOptions.length > 0) {
                return matchedOptions.map((opt) => {
                  const box = opt.box!;
                  return (
                    <button
                      key={`${field.id}-${opt.value}`}
                      type="button"
                      onClick={() => setSelectedFieldId(field.id)}
                      title={field.label}
                      style={{
                        position: 'absolute',
                        left: `${clamp01(box.x + (override?.dx ?? 0)) * 100}%`,
                        top: `${clamp01(box.y + (override?.dy ?? 0)) * 100}%`,
                        width: `${Math.max(0.02, box.w) * 100}%`,
                        height: `${Math.max(0.02, box.h) * 100}%`,
                        border: isSelected ? '2px solid #0E7490' : '1px dashed rgba(14,116,144,0.4)',
                        backgroundColor: 'rgba(78, 205, 196, 0.18)',
                        color: '#0A0A1A',
                        fontWeight: 800,
                        fontSize: `${13 * (override?.fontScale ?? 1)}px`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: 0,
                        cursor: 'pointer',
                      }}
                    >
                      ✓
                    </button>
                  );
                });
              }

              if (!field.target?.box) return null;
              const box = field.target.box;
              const text = formatSmartFormAnswer(field, rawValue);
              const isSig = field.type === 'signature' && typeof rawValue === 'string' && rawValue.startsWith('data:image/');

              return (
                <button
                  key={field.id}
                  type="button"
                  onClick={() => setSelectedFieldId(field.id)}
                  title={field.label}
                  style={{
                    position: 'absolute',
                    left: `${clamp01(box.x + (override?.dx ?? 0)) * 100}%`,
                    top: `${clamp01(box.y + (override?.dy ?? 0)) * 100}%`,
                    width: `${Math.max(0.04, box.w) * 100}%`,
                    height: `${Math.max(0.025, box.h) * 100}%`,
                    border: isSelected ? '2px solid #0E7490' : '1px dashed rgba(14,116,144,0.45)',
                    backgroundColor: 'rgba(255, 255, 255, 0.78)',
                    color: '#0A0A1A',
                    fontFamily: fonts.body,
                    fontSize: `${11 * (override?.fontScale ?? 1)}px`,
                    lineHeight: 1.2,
                    textAlign: 'left',
                    padding: '2px 4px',
                    overflow: 'hidden',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'flex-start',
                  }}
                >
                  {isSig ? (
                    <img src={String(rawValue)} alt={field.label} style={{ maxHeight: '100%', maxWidth: '100%', objectFit: 'contain' }} />
                  ) : (
                    <span>{text}</span>
                  )}
                </button>
              );
            })}
          </div>
        </Box>
      ) : (
        <div
          className="paper-surface smart-form-print-sheet"
          style={{
            backgroundColor: '#FFFFFF',
            color: '#0A0A1A',
            border: '2px solid #0A0A1A',
            borderRadius: radii.md,
            padding: spacing.lg,
          }}
        >
          <Flex justify="between" align="start" pb="3" mb="4" style={{ borderBottom: '2px solid #0A0A1A' }}>
            <Box>
              <GumroadHeading level="title-lg" as="h2" color="#0A0A1A">
                {title}
              </GumroadHeading>
              <GumroadText level="body-sm" as="p" color="#525268">
                {t('smartForms.print.sheetSubtitle', { child: childName })}
              </GumroadText>
            </Box>
            <GumroadText level="caption" as="span" color="#525268">
              Vela · {new Date().toLocaleDateString()}
            </GumroadText>
          </Flex>

          <Flex direction="column" gap="4">
            {schema.sections.map((sec) => (
              <Box key={sec.id}>
                <GumroadHeading level="title-sm" as="h3" color="#0A0A1A" style={{ marginBottom: spacing.xs }}>
                  {sec.title}
                </GumroadHeading>
                <div style={{ display: 'grid', gap: '8px' }}>
                  {sec.fields.map((field) => {
                    const rawValue = answers[field.id];
                    const isSig = field.type === 'signature' && typeof rawValue === 'string' && rawValue.startsWith('data:image/');
                    const formatted = formatSmartFormAnswer(field, rawValue);
                    return (
                      <div
                        key={field.id}
                        className="smart-form-print-field"
                        style={{
                          padding: '8px 12px',
                          border: '1px solid #D4D4D8',
                          borderRadius: '8px',
                          backgroundColor: '#FFFEF5',
                        }}
                      >
                        <div style={{ fontSize: '12px', fontWeight: 700, color: '#525268' }}>{field.label}</div>
                        <div style={{ fontSize: '14px', fontWeight: 500, color: '#0A0A1A', marginTop: '2px' }}>
                          {isSig ? (
                            <img src={String(rawValue)} alt={field.label} style={{ maxHeight: '60px' }} />
                          ) : (
                            formatted || '—'
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Box>
            ))}
          </Flex>
        </div>
      )}
    </GumroadModal>
  );
};

export default PrintNudgeModal;
