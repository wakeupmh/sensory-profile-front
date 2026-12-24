import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Box, Flex } from '@radix-ui/themes';
import { ArrowLeftIcon } from '@radix-ui/react-icons';
import { useTranslation } from 'react-i18next';
import { documentApi, smartFormApi } from '../services/api';
import { useAuthContext } from '../context/AuthContext';
import { useDomainPage } from '../hooks/useDomainPage';
import { useToast } from '../context/ToastContext';
import { ErrorState } from '../components/domain/ErrorState';
import LoadingSpinner from '../components/LoadingSpinner';
import GumroadButton from '../components/design-system/GumroadButton';
import GumroadHeading, { GumroadText } from '../components/design-system/GumroadHeading';
import ConversationWithHelpers from '../components/smart-forms/conversation/ConversationWithHelpers';
import PrintNudgeModal from '../components/smart-forms/PrintNudgeModal';
import { extractFailedPageNumbers } from '../components/smart-forms/pdfExport';
import { colors, radii, spacing } from '../theme/tokens';
import ArrivalScene from '../components/smart-forms/conversation/ArrivalScene';
import type {
  SmartFormAnswerValue,
  SmartFormLayoutOverride,
  SmartFormPrefillEntry,
  SmartFormSubmissionContext,
} from '../types/smartForms';

/** Fill a smart form as a conversation with the Vela guide, whatever the form's compile state. */
export default function SmartFormFillPage() {
  const { submissionId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { getToken } = useAuthContext();
  const { children } = useDomainPage();
  const toast = useToast();

  const [context, setContext] = useState<SmartFormSubmissionContext | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [answers, setAnswers] = useState<Record<string, SmartFormAnswerValue>>({});
  const [prefillMeta, setPrefillMeta] = useState<Record<string, SmartFormPrefillEntry>>({});
  const [layoutOverrides, setLayoutOverrides] = useState<Record<string, SmartFormLayoutOverride>>({});
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [completing, setCompleting] = useState(false);
  const [retryingPages, setRetryingPages] = useState(false);
  const [printOpen, setPrintOpen] = useState(searchParams.get('print') === '1');
  const [arrived, setArrived] = useState(false);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loadedRef = useRef(false);
  const latestAnswersRef = useRef<Record<string, SmartFormAnswerValue>>({});
  const latestPrefillMetaRef = useRef<Record<string, SmartFormPrefillEntry>>({});
  const latestLayoutOverridesRef = useRef<Record<string, SmartFormLayoutOverride>>({});
  const retryingRef = useRef(false);
  const editedAnswersDuringRetryRef = useRef<Set<string>>(new Set());
  const editedPrefillDuringRetryRef = useRef<Set<string>>(new Set());
  const editedOverridesDuringRetryRef = useRef<Set<string>>(new Set());

  latestAnswersRef.current = answers;
  latestPrefillMetaRef.current = prefillMeta;
  latestLayoutOverridesRef.current = layoutOverrides;

  const loadContext = useCallback(async () => {
    if (!submissionId) return;
    setLoading(true);
    setError(null);
    try {
      const token = await getToken();
      const data = await smartFormApi.getSubmission(token, submissionId);
      setContext(data);
      setAnswers(data.submission.answersJson ?? {});
      setPrefillMeta(data.submission.prefillMetaJson ?? {});
      setLayoutOverrides(data.submission.layoutOverridesJson ?? {});
      loadedRef.current = true;
    } catch {
      setError(t('smartForms.fill.errLoad'));
    } finally {
      setLoading(false);
    }
  }, [submissionId, getToken, t]);

  useEffect(() => {
    void loadContext();
  }, [loadContext]);

  const persistPatch = useCallback(
    async (patch: {
      answersJson?: Record<string, SmartFormAnswerValue>;
      prefillMetaJson?: Record<string, SmartFormPrefillEntry>;
      layoutOverridesJson?: Record<string, SmartFormLayoutOverride>;
    }) => {
      if (!submissionId) return;
      setSaveStatus('saving');
      try {
        const token = await getToken();
        await smartFormApi.updateSubmission(token, submissionId, patch);
        setSaveStatus('saved');
      } catch {
        setSaveStatus('error');
      }
    },
    [submissionId, getToken],
  );

  const handleChangeAnswers = (
    nextAnswers: Record<string, SmartFormAnswerValue>,
    nextPrefillMeta?: Record<string, SmartFormPrefillEntry>,
  ) => {
    if (retryingRef.current) {
      const prevAnswers = latestAnswersRef.current;
      const allKeys = new Set([...Object.keys(prevAnswers), ...Object.keys(nextAnswers)]);
      for (const k of allKeys) {
        if (prevAnswers[k] !== nextAnswers[k]) {
          editedAnswersDuringRetryRef.current.add(k);
        }
      }
      if (nextPrefillMeta) {
        const prevMeta = latestPrefillMetaRef.current;
        const metaKeys = new Set([...Object.keys(prevMeta), ...Object.keys(nextPrefillMeta)]);
        for (const k of metaKeys) {
          if (prevMeta[k] !== nextPrefillMeta[k]) {
            editedPrefillDuringRetryRef.current.add(k);
          }
        }
      }
    }
    setAnswers(nextAnswers);
    const mergedMeta = nextPrefillMeta ?? prefillMeta;
    if (nextPrefillMeta) setPrefillMeta(nextPrefillMeta);

    if (!loadedRef.current) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      debounceRef.current = null;
      void persistPatch({ answersJson: nextAnswers, prefillMetaJson: mergedMeta });
    }, 2000);
  };

  useEffect(() => {
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
        debounceRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (debounceRef.current !== null || saveStatus === 'error' || saveStatus === 'saving') {
        event.preventDefault();
        event.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [saveStatus]);

  /** "Pausar" / "Voltar": the pending autosave goes out now, then back to the forms list. */
  const saveAndLeave = async () => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
      await persistPatch({
        answersJson: latestAnswersRef.current,
        prefillMetaJson: latestPrefillMetaRef.current,
      });
    }
    navigate('/forms');
  };

  const handleChangeLayoutOverrides = (next: Record<string, SmartFormLayoutOverride>) => {
    if (retryingRef.current) {
      const prev = latestLayoutOverridesRef.current;
      const allKeys = new Set([...Object.keys(prev), ...Object.keys(next)]);
      for (const k of allKeys) {
        if (prev[k] !== next[k]) editedOverridesDuringRetryRef.current.add(k);
      }
    }
    setLayoutOverrides(next);
    void persistPatch({ layoutOverridesJson: next });
  };

  /** The conversation ends in harbour: the arrival scene is the confirmation, the print sheet is an option. */
  const handleComplete = async () => {
    if (!submissionId) return;
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    setCompleting(true);
    try {
      const token = await getToken();
      await smartFormApi.updateSubmission(token, submissionId, {
        answersJson: answers,
        prefillMetaJson: prefillMeta,
        layoutOverridesJson: layoutOverrides,
      });
      await smartFormApi.completeSubmission(token, submissionId);
      setSaveStatus('saved');
      setArrived(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      toast.error(t('smartForms.fill.completeFail'));
    } finally {
      setCompleting(false);
    }
  };

  const handleRetryFailedPages = async () => {
    if (!context || !submissionId) return;
    setRetryingPages(true);
    retryingRef.current = true;
    editedAnswersDuringRetryRef.current = new Set();
    editedPrefillDuringRetryRef.current = new Set();
    editedOverridesDuringRetryRef.current = new Set();
    try {
      const token = await getToken();
      if (debounceRef.current !== null || saveStatus === 'error') {
        if (debounceRef.current) {
          clearTimeout(debounceRef.current);
          debounceRef.current = null;
        }
        setSaveStatus('saving');
        await smartFormApi.updateSubmission(token, submissionId, {
          answersJson: latestAnswersRef.current,
          prefillMetaJson: latestPrefillMetaRef.current,
          layoutOverridesJson: latestLayoutOverridesRef.current,
        });
        setSaveStatus('saved');
      }

      let tpl = await smartFormApi.retryFailedPages(token, context.template.id);
      const deadline = Date.now() + 3 * 60_000;
      while (tpl.status === 'parsing' && Date.now() < deadline) {
        await new Promise((r) => setTimeout(r, 1800));
        tpl = await smartFormApi.getTemplate(await getToken(), context.template.id);
      }
      const timedOut = tpl.status === 'parsing';

      const fresh = await smartFormApi.getSubmission(await getToken(), submissionId);
      setContext(fresh);

      const editedAnswers = editedAnswersDuringRetryRef.current;
      const editedPrefill = editedPrefillDuringRetryRef.current;
      const editedOverrides = editedOverridesDuringRetryRef.current;

      setAnswers((prev) => {
        const merged: Record<string, SmartFormAnswerValue> = { ...(fresh.submission.answersJson ?? {}) };
        for (const [k, v] of Object.entries(prev)) {
          if (editedAnswers.has(k) || !(k in merged)) {
            merged[k] = v;
          }
        }
        for (const k of editedAnswers) {
          if (!(k in prev)) delete merged[k];
        }
        return merged;
      });
      setPrefillMeta((prev) => {
        const merged: Record<string, SmartFormPrefillEntry> = { ...(fresh.submission.prefillMetaJson ?? {}) };
        for (const [k, v] of Object.entries(prev)) {
          if (editedPrefill.has(k) || !(k in merged)) {
            merged[k] = v;
          }
        }
        for (const k of editedPrefill) {
          if (!(k in prev)) delete merged[k];
        }
        return merged;
      });
      setLayoutOverrides((prev) => {
        const merged: Record<string, SmartFormLayoutOverride> = {
          ...(fresh.submission.layoutOverridesJson ?? {}),
        };
        for (const [k, v] of Object.entries(prev)) {
          if (editedOverrides.has(k) || !(k in merged)) {
            merged[k] = v;
          }
        }
        for (const k of editedOverrides) {
          if (!(k in prev)) delete merged[k];
        }
        return merged;
      });

      const schemaAfter = fresh.template.schemaJson ?? tpl.schemaJson;
      const remainingFailed = schemaAfter ? extractFailedPageNumbers(schemaAfter) : [];
      if (timedOut) {
        toast.error(t('smartForms.print.retryFailedPagesTimeout'));
      } else if (tpl.status === 'failed') {
        toast.error(t('smartForms.print.retryFailedPagesError'));
      } else if (remainingFailed.length > 0) {
        toast.error(t('smartForms.print.retryFailedPagesPartial', { pages: remainingFailed.join(', ') }));
      } else {
        toast.success(t('smartForms.print.retryFailedPagesDone'));
      }
    } catch {
      toast.error(t('smartForms.print.retryFailedPagesError'));
    } finally {
      retryingRef.current = false;
      setRetryingPages(false);
    }
  };

  const handleSaveToDocuments = async (pdfBlob: Blob) => {
    if (!context) return;
    const token = await getToken();
    const safeTitle = `${context.submission.title} (${t('smartForms.common.filledSuffix')})`;
    const file = new File([pdfBlob], `${safeTitle}.pdf`, { type: 'application/pdf' });
    const { uploadUrl } = await documentApi.createUploadUrl(token, {
      childId: context.submission.childId,
      title: safeTitle,
      mimeType: 'application/pdf',
      sizeBytes: file.size,
    });
    await documentApi.uploadToPresignedUrl(uploadUrl, file);
  };

  if (loading) {
    return (
      <Box py="8" style={{ display: 'flex', justifyContent: 'center' }}>
        <LoadingSpinner size="large" text={t('smartForms.fill.loading')} />
      </Box>
    );
  }

  if (error || !context || !context.template.schemaJson) {
    return <ErrorState message={error ?? t('smartForms.fill.errLoad')} onRetry={loadContext} />;
  }

  const childName = children.find((c) => c.id === context.submission.childId)?.name ?? '';
  const failedPages = extractFailedPageNumbers(context.template.schemaJson);
  const effectivePageUrls =
    context.pageDownloadUrls.length > 0
      ? context.pageDownloadUrls
      : context.template.sourceMime.startsWith('image/') && context.sourceDownloadUrl
        ? [context.sourceDownloadUrl]
        : [];

  return (
    <Box>
      <Flex align="center" gap="3" mb="4">
        <GumroadButton variant="ghost" size="sm" onClick={() => void saveAndLeave()}>
          <ArrowLeftIcon aria-hidden="true" />
          {t('smartForms.common.backToHub')}
        </GumroadButton>
      </Flex>

      <Box mb="6">
        <GumroadHeading level="display-sm" as="h1" style={{ marginBottom: spacing.xs }}>
          {context.submission.title}
        </GumroadHeading>
        {childName && (
          <GumroadText level="body-sm" as="p" color={colors['ink-muted']}>
            {t('smartForms.fill.forChild', { child: childName })}
          </GumroadText>
        )}
      </Box>

      {failedPages.length > 0 && (
        <Box
          role="alert"
          mb="5"
          style={{
            padding: spacing.md,
            borderRadius: radii.md,
            backgroundColor: '#FFF3E8',
            border: '1px solid #C25414',
            color: '#7C2D12',
          }}
        >
          <Flex justify="between" align="center" wrap="wrap" gap="3">
            <Box>
              <GumroadText level="body-sm" as="p" color="#7C2D12" style={{ fontWeight: 700 }}>
                {t('smartForms.print.failedPagesTitle', { pages: failedPages.join(', ') })}
              </GumroadText>
              <GumroadText level="caption" as="p" color="#7C2D12">
                {t('smartForms.print.failedPagesBody')}
              </GumroadText>
            </Box>
            <GumroadButton
              variant="secondary"
              size="sm"
              loading={retryingPages}
              onClick={() => void handleRetryFailedPages()}
            >
              {t('smartForms.print.retryFailedPagesAction')}
            </GumroadButton>
          </Flex>
        </Box>
      )}

      {arrived ? (
        <ArrivalScene childName={childName} onPrint={() => setPrintOpen(true)} onReview={() => setArrived(false)} />
      ) : (
        <ConversationWithHelpers
          submission={context.submission}
          schema={context.template.schemaJson}
          answers={answers}
          prefillMeta={prefillMeta}
          childName={childName}
          saveStatus={saveStatus}
          completing={completing}
          onChangeAnswers={handleChangeAnswers}
          onComplete={handleComplete}
          onLeave={() => void saveAndLeave()}
        />
      )}

      <PrintNudgeModal
        open={printOpen}
        onClose={() => setPrintOpen(false)}
        title={context.submission.title}
        childName={childName}
        schema={context.template.schemaJson}
        answers={answers}
        layoutOverrides={layoutOverrides}
        onChangeLayoutOverrides={handleChangeLayoutOverrides}
        sourceUrl={context.sourceDownloadUrl}
        sourceMime={context.template.sourceMime}
        sourceFilename={context.template.sourceFilename}
        pageUrls={effectivePageUrls}
        onSaveToDocuments={handleSaveToDocuments}
      />
    </Box>
  );
}
