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
import SmartFormWizard from '../components/smart-forms/SmartFormWizard';
import SimpleFillWithHelpers from '../components/smart-forms/helpers/SimpleFillWithHelpers';
import { hasCompiledFlow } from '../components/smart-forms/simpleFlow';
import ConversationFlow from '../components/smart-forms/conversation/ConversationFlow';
import FillModeSwitcher from '../components/smart-forms/FillModeSwitcher';
import { FILL_MODE_KEY, readSavedFillMode, type FillMode } from '../components/smart-forms/fillMode';
import PrintNudgeModal from '../components/smart-forms/PrintNudgeModal';
import { colors, spacing } from '../theme/tokens';
import ArrivalScene from '../components/smart-forms/conversation/ArrivalScene';
import type {
  SmartFormAnswerValue,
  SmartFormLayoutOverride,
  SmartFormPrefillEntry,
  SmartFormSubmissionContext,
} from '../types/smartForms';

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
  const [currentStep, setCurrentStep] = useState(0);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [completing, setCompleting] = useState(false);
  const [printOpen, setPrintOpen] = useState(searchParams.get('print') === '1');
  const [arrived, setArrived] = useState(false);
  const [mode, setMode] = useState<FillMode | null>(readSavedFillMode);
  const chooseMode = (next: FillMode) => {
    setMode(next);
    try {
      localStorage.setItem(FILL_MODE_KEY, next);
    } catch {
      /* storage is optional */
    }
  };

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loadedRef = useRef(false);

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
      setCurrentStep(data.submission.currentStep ?? 0);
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
      currentStep?: number;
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
    setAnswers(nextAnswers);
    const mergedMeta = nextPrefillMeta ?? prefillMeta;
    if (nextPrefillMeta) setPrefillMeta(nextPrefillMeta);

    if (!loadedRef.current) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      void persistPatch({
        answersJson: nextAnswers,
        prefillMetaJson: mergedMeta,
        currentStep,
      });
    }, 2000);
  };

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const handleStepChange = (nextStep: number) => {
    setCurrentStep(nextStep);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    void persistPatch({
      answersJson: answers,
      prefillMetaJson: prefillMeta,
      currentStep: nextStep,
    });
  };

  /** "Continuar depois": the pending autosave goes out now, then back to the forms list. */
  const saveAndLeave = async () => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
      await persistPatch({ answersJson: answers, prefillMetaJson: prefillMeta, currentStep });
    }
    navigate('/forms');
  };

  const handleChangeLayoutOverrides = (next: Record<string, SmartFormLayoutOverride>) => {
    setLayoutOverrides(next);
    void persistPatch({ layoutOverridesJson: next });
  };

  /** `harbour`: guided modes end on the arrival scene instead of a toast and the print dialog. */
  const handleComplete = async (harbour = false) => {
    if (!submissionId) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    setCompleting(true);
    try {
      const token = await getToken();
      await smartFormApi.updateSubmission(token, submissionId, {
        answersJson: answers,
        prefillMetaJson: prefillMeta,
        layoutOverridesJson: layoutOverrides,
        currentStep,
      });
      await smartFormApi.completeSubmission(token, submissionId);
      setSaveStatus('saved');
      if (!harbour) {
        toast.success(t('smartForms.fill.completedToast'));
        setPrintOpen(true);
      } else {
        // Guided modes end in harbour: the scene is the confirmation.
        setArrived(true);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch {
      toast.error(t('smartForms.fill.completeFail'));
    } finally {
      setCompleting(false);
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
  const effectivePageUrls =
    context.pageDownloadUrls.length > 0
      ? context.pageDownloadUrls
      : context.template.sourceMime.startsWith('image/') && context.sourceDownloadUrl
        ? [context.sourceDownloadUrl]
        : [];

  const guided = hasCompiledFlow(context.template.schemaJson);
  const activeMode: FillMode = guided ? (mode ?? 'simple') : 'classic';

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
          {context.submission.title}
        </GumroadHeading>
        {childName && (
          <GumroadText level="body-sm" as="p" color={colors['ink-muted']}>
            {t('smartForms.fill.forChild', { child: childName })}
          </GumroadText>
        )}
      </Box>

      {guided && (
        <Box mb="4">
          <FillModeSwitcher mode={activeMode} onChange={chooseMode} guidedAvailable={guided} />
        </Box>
      )}

      {arrived ? (
        <ArrivalScene childName={childName} onPrint={() => setPrintOpen(true)} onReview={() => setArrived(false)} />
      ) : activeMode === 'simple' ? (
        <SimpleFillWithHelpers
          submission={context.submission}
          onLeave={() => void saveAndLeave()}
          schema={context.template.schemaJson}
          answers={answers}
          prefillMeta={prefillMeta}
          childName={childName}
          pageUrls={effectivePageUrls}
          saveStatus={saveStatus}
          completing={completing}
          onChangeAnswers={handleChangeAnswers}
          onComplete={() => handleComplete(true)}
        />
      ) : activeMode === 'chat' ? (
        <ConversationFlow
          schema={context.template.schemaJson}
          answers={answers}
          prefillMeta={prefillMeta}
          childName={childName}
          saveStatus={saveStatus}
          completing={completing}
          onChangeAnswers={handleChangeAnswers}
          onComplete={() => handleComplete(true)}
        />
      ) : (
        <SmartFormWizard
          schema={context.template.schemaJson}
          answers={answers}
          prefillMeta={prefillMeta}
          initialStep={currentStep}
          pageUrls={effectivePageUrls}
          saveStatus={saveStatus}
          completing={completing}
          onChangeAnswers={handleChangeAnswers}
          onStepChange={handleStepChange}
          onComplete={() => handleComplete(false)}
          onOpenPrint={() => setPrintOpen(true)}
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
        pageUrls={effectivePageUrls}
        onSaveToDocuments={handleSaveToDocuments}
      />
    </Box>
  );
}
