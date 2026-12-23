import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Flex } from '@radix-ui/themes';
import { ArrowLeftIcon } from '@radix-ui/react-icons';
import { useTranslation } from 'react-i18next';
import { smartFormApi } from '../services/api';
import { useDomainPage } from '../hooks/useDomainPage';
import { useToast } from '../context/ToastContext';
import { ChildSelector } from '../components/domain/ChildSelector';
import { NoChildrenPage } from '../components/domain/NoChildrenPrompt';
import { ErrorState } from '../components/domain/ErrorState';
import { colors, spacing } from '../theme/tokens';
import GumroadButton from '../components/design-system/GumroadButton';
import GumroadHeading, { GumroadText } from '../components/design-system/GumroadHeading';
import SmartFormUploader from '../components/smart-forms/SmartFormUploader';
import { foundQuestions, runWithConcurrency, type SmartFormParseProgress } from '../components/smart-forms/parseProgress';
import type { InspectedUpload } from '../components/smart-forms/pdfExport';

const POLL_INTERVAL_MS = 2200;
// A dense page can take a few polls (the server reads the rest of a cut
// reply, retries a passing failure), so a long form has no fixed deadline:
// it only gives up when nothing has moved for a while. Each poll is bounded
// server-side well below this.
const MAX_STALL_MS = 150_000;
const MAX_POLL_WAIT_MS = 20 * 60_000;
const PAGE_UPLOAD_CONCURRENCY = 2;

export default function SmartFormNewPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const toast = useToast();
  const {
    children,
    childrenLoaded,
    childrenError,
    reloadChildren,
    selectedChildId,
    setSelectedChildId,
    effectiveChildId,
    getTokenRef,
  } = useDomainPage();

  const [progress, setProgress] = useState<SmartFormParseProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const unmountedRef = useRef(false);

  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
    };
  }, []);

  const selectedChild = children.find((c) => c.id === effectiveChildId);

  const handleStartUpload = async ({ inspected, title }: { inspected: InspectedUpload; title: string }) => {
    if (!effectiveChildId) return;
    setError(null);
    const totalPages = inspected.pages.length || inspected.pageCount;
    setProgress({ stage: 'uploading', uploadedPages: 0, parsedPages: 0, totalPages });

    try {
      const token = await getTokenRef.current();
      const { template, sourceUploadUrl, pageUploadUrls } = await smartFormApi.requestTemplateUpload(token, {
        title,
        sourceFilename: inspected.sourceFile.name,
        sourceMime: inspected.sourceMime,
        sourceOrigin: inspected.sourceOrigin,
        pageCount: inspected.pageCount,
        sizeBytes: inspected.sourceFile.size,
        acroformFields: inspected.acroformFields,
      });

      await smartFormApi.uploadSourceFile(sourceUploadUrl, inspected.sourceFile);
      await runWithConcurrency(
        inspected.pages,
        PAGE_UPLOAD_CONCURRENCY,
        async (p, idx) => {
          if (pageUploadUrls[idx]) await smartFormApi.uploadPageBlob(pageUploadUrls[idx], p.blob, 'image/jpeg');
        },
        (uploadedPages) => {
          if (!unmountedRef.current) setProgress({ stage: 'uploading', uploadedPages, parsedPages: 0, totalPages });
        },
      );

      setProgress({ stage: 'identifying', parsedPages: 0, totalPages: inspected.pageCount });
      let current = await smartFormApi.startParsing(await getTokenRef.current(), template.id);

      const deadline = Date.now() + MAX_POLL_WAIT_MS;
      const signature = (tpl: typeof current) =>
        `${tpl.status}|${tpl.parsedPagesCount}|${tpl.schemaJson?.compile?.cursor ?? ''}|${tpl.updatedAt}`;
      let lastSignature = signature(current);
      let lastMovedAt = Date.now();
      while (current.status !== 'ready') {
        if (unmountedRef.current) return;
        if (current.status === 'failed') {
          throw new Error(current.errorMessage ?? t('smartForms.upload.errParseFailed'));
        }
        const now = signature(current);
        if (now !== lastSignature) {
          lastSignature = now;
          lastMovedAt = Date.now();
        }
        if (Date.now() > deadline || Date.now() - lastMovedAt > MAX_STALL_MS) {
          throw new Error(t('smartForms.upload.errParseTimeout'));
        }
        const compile = current.schemaJson?.compile;
        const found = foundQuestions(current.schemaJson);
        setProgress(
          current.parsedPagesCount >= current.pageCount && compile?.status === 'pending'
            ? {
                stage: 'translating',
                parsedPages: current.pageCount,
                totalPages: current.pageCount,
                compiledFields: compile.cursor,
                totalFields: compile.total,
                foundQuestions: found,
              }
            : { stage: 'identifying', parsedPages: current.parsedPagesCount, totalPages: current.pageCount, foundQuestions: found },
        );
        await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
        if (unmountedRef.current) return;
        current = await smartFormApi.getTemplate(await getTokenRef.current(), template.id);
      }

      setProgress({ stage: 'prefilling', parsedPages: current.pageCount, totalPages: current.pageCount });
      const submission = await smartFormApi.createSubmission(await getTokenRef.current(), {
        templateId: current.id,
        childId: effectiveChildId,
        title,
      });

      toast.success(t('smartForms.upload.readyToast'));
      navigate(`/forms/${submission.id}`, { replace: true });
    } catch (err) {
      if (unmountedRef.current) return;
      setProgress(null);
      setError(err instanceof Error && err.message ? err.message : t('smartForms.upload.errParseFailed'));
    }
  };

  if (childrenLoaded && !childrenError && children.length === 0) {
    return <NoChildrenPage title={t('smartForms.new.title')} subtitle={t('smartForms.new.subtitle')} />;
  }

  return (
    <Box>
      <Flex align="center" gap="3" mb="4">
        <GumroadButton variant="ghost" size="sm" onClick={() => navigate('/forms')}>
          <ArrowLeftIcon aria-hidden="true" />
          {t('smartForms.common.backToHub')}
        </GumroadButton>
      </Flex>

      <Box mb="6">
        <GumroadHeading level="display-sm" as="h1" style={{ marginBottom: spacing.xs }}>
          {t('smartForms.new.title')}
        </GumroadHeading>
        <GumroadText level="body-sm" as="p" color={colors['ink-muted']}>
          {t('smartForms.new.subtitle')}
        </GumroadText>
      </Box>

      <ChildSelector
        children={children}
        selectedChildId={selectedChildId}
        onChange={setSelectedChildId}
        loading={!childrenLoaded}
      />

      {childrenError ? (
        <ErrorState message={childrenError} onRetry={reloadChildren} />
      ) : !effectiveChildId ? null : (
        <SmartFormUploader
          childName={selectedChild?.name ?? ''}
          progress={progress}
          error={error}
          onStartUpload={handleStartUpload}
        />
      )}
    </Box>
  );
}
