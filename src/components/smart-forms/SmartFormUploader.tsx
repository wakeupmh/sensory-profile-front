import React, { useEffect, useRef, useState } from 'react';
import { Box, Flex } from '@radix-ui/themes';
import { CameraIcon, CheckCircledIcon, FileTextIcon, UploadIcon } from '@radix-ui/react-icons';
import { useTranslation } from 'react-i18next';
import { borders, colors, fonts, radii, shadows, spacing } from '../../theme/tokens';
import type { InspectedUpload } from './pdfExport';
import { inspectAndRasterizeFiles, SMART_FORM_MAX_BYTES, SMART_FORM_MAX_PAGES } from './pdfExport';
import GumroadButton from '../design-system/GumroadButton';
import GumroadCard from '../design-system/GumroadCard';
import GumroadHeading, { GumroadText } from '../design-system/GumroadHeading';
import GumroadInput from '../design-system/GumroadInput';
import SkyVoyage from './conversation/SkyVoyage';
import { dayPart } from './conversation/companion';
import { overallProgress, type SmartFormParseProgress } from './parseProgress';
import WaitingCompanion from './WaitingCompanion';

export type { SmartFormParseProgress } from './parseProgress';

const REASSURE_COUNT = 4;
const REASSURE_EVERY_MS = 6000;

/** Calm words while the AI reads: they change slowly, and never move on the screen. */
function useRotatingIndex(active: boolean, count: number, everyMs: number): number {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (!active) return undefined;
    const id = window.setInterval(() => setI((n) => (n + 1) % count), everyMs);
    return () => window.clearInterval(id);
  }, [active, count, everyMs]);
  return i;
}

interface SmartFormUploaderProps {
  childName: string;
  progress: SmartFormParseProgress | null;
  error: string | null;
  onStartUpload: (payload: { inspected: InspectedUpload; title: string }) => void;
}

const SmartFormUploader: React.FC<SmartFormUploaderProps> = ({
  childName,
  progress,
  error,
  onStartUpload,
}) => {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [inspecting, setInspecting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [inspected, setInspected] = useState<InspectedUpload | null>(null);
  const [title, setTitle] = useState('');

  useEffect(() => {
    return () => {
      inspected?.pages.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    };
  }, [inspected]);

  // Photos taken one at a time with the camera accumulate into one multi-page form.
  const [cameraPhotos, setCameraPhotos] = useState<File[]>([]);
  const reassure = useRotatingIndex(progress !== null, REASSURE_COUNT, REASSURE_EVERY_MS);

  const handleCameraPhoto = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const nextPhotos = [...cameraPhotos, ...Array.from(fileList)].slice(0, SMART_FORM_MAX_PAGES);
    setCameraPhotos(nextPhotos);
    void handleFiles(nextPhotos);
  };

  const handleFiles = async (fileList: FileList | File[] | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    setLocalError(null);
    setInspecting(true);
    try {
      const next = await inspectAndRasterizeFiles(files);
      inspected?.pages.forEach((p) => URL.revokeObjectURL(p.previewUrl));
      setInspected(next);
      const baseName = next.sourceFile.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ');
      setTitle(baseName || t('smartForms.upload.defaultTitle'));
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      if (code === 'FILE_TOO_LARGE') setLocalError(t('smartForms.upload.errTooLarge', { mb: Math.round(SMART_FORM_MAX_BYTES / 1024 / 1024) }));
      else if (code === 'TOO_MANY_PAGES') setLocalError(t('smartForms.upload.errTooManyPages', { max: SMART_FORM_MAX_PAGES }));
      else if (code === 'MIXED_PDF_AND_IMAGES') setLocalError(t('smartForms.upload.errMixedFiles'));
      else setLocalError(t('smartForms.upload.errUnsupported'));
    } finally {
      setInspecting(false);
    }
  };

  if (progress) {
    const stages: Array<{ key: SmartFormParseProgress['stage']; label: string }> = [
      { key: 'uploading', label: t('smartForms.upload.stageReading') },
      { key: 'identifying', label: t('smartForms.upload.stageIdentifying') },
      { key: 'translating', label: t('smartForms.upload.stageTranslating') },
      { key: 'prefilling', label: t('smartForms.upload.stagePrefilling', { child: childName.trim() || t('smartForms.simple.theChild') }) },
    ];
    const activeIdx = stages.findIndex((s) => s.key === progress.stage);

    return (
      <GumroadCard color="cream" shadow="md" padding="xl">
        <Flex direction="column" align="center" gap="4" style={{ maxWidth: '480px', margin: '0 auto', textAlign: 'center' }}>
          <Box style={{ width: '100%' }}>
            <SkyVoyage progress={overallProgress(progress)} dayPart={dayPart(new Date())} label={t('smartForms.upload.voyageAria')} />
          </Box>
          <Box>
            <GumroadHeading level="title-lg" as="h2">
              {t('smartForms.upload.parsingTitle')}
            </GumroadHeading>
            <GumroadText level="body-sm" as="p" color={colors['ink-muted']} style={{ marginTop: '4px' }}>
              {progress.stage === 'uploading' && progress.totalPages > 0
                ? t('smartForms.upload.uploadProgress', { done: progress.uploadedPages ?? 0, total: progress.totalPages })
                : progress.stage === 'identifying' && progress.totalPages > 0
                ? t('smartForms.upload.pagesProgress', {
                    parsed: Math.min(progress.parsedPages + 1, progress.totalPages),
                    total: progress.totalPages,
                  })
                : progress.stage === 'translating' && progress.totalFields
                  ? t('smartForms.upload.translateProgress', { done: progress.compiledFields ?? 0, total: progress.totalFields })
                  : t('smartForms.upload.parsingSubtitle')}
            </GumroadText>
          </Box>

          <GumroadText key={reassure} level="body-sm" as="p" aria-live="off" className="sf-reassure" color={colors['ink-muted']}>
            {t(`smartForms.upload.reassure${reassure + 1}`)}
          </GumroadText>

          <WaitingCompanion progress={progress} pages={inspected?.pages ?? []} childName={childName} />

          <Flex direction="column" gap="2" style={{ width: '100%', textAlign: 'left' }}>
            {stages.map((s, idx) => {
              const done = idx < activeIdx;
              const current = idx === activeIdx;
              return (
                <Flex
                  key={s.key}
                  className={current ? 'sf-stage--current' : undefined}
                  align="center"
                  gap="2"
                  style={{
                    padding: '10px 14px',
                    borderRadius: radii.md,
                    border: current ? `2px solid ${colors.accent}` : borders.hairline,
                    backgroundColor: done || current ? colors.surface : 'transparent',
                    opacity: idx > activeIdx ? 0.55 : 1,
                  }}
                >
                  <CheckCircledIcon
                    aria-hidden="true"
                    style={{ color: done ? colors.success : current ? colors.accent : colors['ink-muted'] }}
                  />
                  <GumroadText level="body-sm" as="span" style={{ fontWeight: current ? 700 : 500 }}>
                    {s.label}
                  </GumroadText>
                </Flex>
              );
            })}
          </Flex>

        </Flex>
      </GumroadCard>
    );
  }

  return (
    <Flex direction="column" gap="4">
      <div
        role="button"
        tabIndex={0}
        aria-label={t('smartForms.upload.dropzoneAria')}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void handleFiles(e.dataTransfer.files);
        }}
        style={{
          border: `2px dashed ${dragging ? colors.accent : colors.border}`,
          borderRadius: radii.xl,
          padding: spacing.xl,
          textAlign: 'center',
          cursor: 'pointer',
          backgroundColor: dragging ? colors['accent-soft'] : colors['surface-cream'],
          transition: 'background-color 0.15s ease, border-color 0.15s ease',
        }}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept="application/pdf,image/*"
          style={{ display: 'none' }}
          onChange={(e) => {
            setCameraPhotos([]);
            void handleFiles(e.target.files);
          }}
        />
        <UploadIcon width={34} height={34} aria-hidden="true" style={{ marginBottom: '10px', color: colors.ink }} />
        <GumroadHeading level="title-md" as="h2">
          {inspecting ? t('smartForms.upload.inspecting') : t('smartForms.upload.dropzoneTitle')}
        </GumroadHeading>
        <GumroadText level="body-sm" as="p" color={colors['ink-muted']} style={{ marginTop: '6px' }}>
          {t('smartForms.upload.dropzoneHint', { maxPages: SMART_FORM_MAX_PAGES })}
        </GumroadText>
      </div>

      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        style={{ display: 'none' }}
        onChange={(e) => {
          handleCameraPhoto(e.target.files);
          e.target.value = '';
        }}
      />
      <GumroadButton
        variant="secondary"
        onClick={() => cameraRef.current?.click()}
        disabled={inspecting || cameraPhotos.length >= SMART_FORM_MAX_PAGES}
        style={{ width: '100%', minHeight: '52px' }}
      >
        <CameraIcon aria-hidden="true" />
        {cameraPhotos.length === 0
          ? t('smartForms.upload.takePhoto')
          : t('smartForms.upload.takeAnotherPhoto', { count: cameraPhotos.length })}
      </GumroadButton>

      {(localError || error) && (
        <GumroadCard color="salmon" shadow="sm" padding="sm" role="alert">
          <GumroadText level="body-sm" as="p" style={{ fontWeight: 700 }}>
            {localError ?? error}
          </GumroadText>
        </GumroadCard>
      )}

      {inspected && (
        <GumroadCard color="white" shadow="md" padding="lg">
          <Flex direction="column" gap="4">
            <Flex align="center" justify="between" wrap="wrap" gap="2">
              <Flex align="center" gap="2">
                <FileTextIcon width={20} height={20} aria-hidden="true" />
                <GumroadHeading level="title-sm" as="h3">
                  {inspected.sourceFile.name}
                </GumroadHeading>
              </Flex>
              <span
                style={{
                  fontFamily: fonts.display,
                  fontSize: '12px',
                  fontWeight: 700,
                  padding: '4px 10px',
                  borderRadius: radii.pill,
                  backgroundColor: colors['accent-soft'],
                  color: colors['accent-ink'],
                }}
              >
                {inspected.hasAcroform
                  ? t('smartForms.upload.acroformBadge', { pages: inspected.pageCount })
                  : t('smartForms.upload.pagesBadge', { pages: inspected.pageCount })}
              </span>
            </Flex>

            <Flex gap="2" style={{ overflowX: 'auto', paddingBottom: '4px' }}>
              {inspected.pages.map((p) => (
                <div
                  key={p.pageNumber}
                  style={{
                    flexShrink: 0,
                    width: '84px',
                    borderRadius: radii.sm,
                    overflow: 'hidden',
                    border: borders.hairline,
                    boxShadow: shadows['card-sm'],
                    backgroundColor: '#FFFFFF',
                  }}
                >
                  <img
                    src={p.previewUrl}
                    alt={t('smartForms.preview.pageAlt', { page: p.pageNumber })}
                    style={{ width: '100%', height: '108px', objectFit: 'cover', display: 'block' }}
                  />
                </div>
              ))}
            </Flex>

            <GumroadInput
              label={t('smartForms.upload.titleLabel')}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />

            <Flex justify="end">
              <GumroadButton
                variant="primary"
                size="md"
                disabled={!title.trim()}
                onClick={() => onStartUpload({ inspected, title: title.trim() })}
              >
                {t('smartForms.upload.startMagicParse')}
              </GumroadButton>
            </Flex>
          </Flex>
        </GumroadCard>
      )}
    </Flex>
  );
};

export default SmartFormUploader;
