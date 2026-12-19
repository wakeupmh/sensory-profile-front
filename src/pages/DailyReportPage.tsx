import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertDialog, Box, Flex } from '@radix-ui/themes';
import { SpeakerLoudIcon } from '@radix-ui/react-icons';
import { dailyReportApi, logApi } from '../services/api';
import { todayLocal } from '../utils/date';
import type { DailyReport, SuggestedLog } from '../types/dailyReports';
import type { LogType } from '../types/logs';
import { useDomainPage } from '../hooks/useDomainPage';
import { useDomainResource } from '../hooks/useDomainResource';
import { useTranscriptionPolling } from '../hooks/useTranscriptionPolling';
import { useOutbox } from '../hooks/useOfflineLogQueue';
import { LOG_KIND } from '../services/offlineLogQueue';
import { useToast } from '../context/ToastContext';
import { ChildSelector } from '../components/domain/ChildSelector';
import { NoChildrenPage } from '../components/domain/NoChildrenPrompt';
import { ErrorState } from '../components/domain/ErrorState';
import { colors, spacing } from '../theme/tokens';
import GumroadButton from '../components/design-system/GumroadButton';
import GumroadHeading, { GumroadText } from '../components/design-system/GumroadHeading';
import LoadingSpinner from '../components/LoadingSpinner';
import DailyReportRecorder from '../components/logs/DailyReportRecorder';
import { DailyReportCard, readSuggestedLogs } from '../components/logs/DailyReportCard';
import type { AudioRecording } from '../hooks/useAudioRecorder';
import HorizonGlyph from '../components/domain/HorizonGlyph';

function makeIdempotencyKey(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random()}`;
}

export default function DailyReportPage() {
  const { t } = useTranslation();
  const { children, childrenLoaded, childrenError, reloadChildren, selectedChildId, setSelectedChildId, effectiveChildId, getTokenRef } = useDomainPage();
  const { submit } = useOutbox();
  const toast = useToast();

  const [recorderOpen, setRecorderOpen] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [savingLog, setSavingLog] = useState<string | null>(null);
  const [savedLogs, setSavedLogs] = useState<Set<string>>(new Set());
  const [deleting, setDeleting] = useState<DailyReport | null>(null);
  const [retrying, setRetrying] = useState<string | null>(null);
  const [audioUrls, setAudioUrls] = useState<Record<string, string>>({});
  const [loadingAudio, setLoadingAudio] = useState<string | null>(null);
  const [adjustedData, setAdjustedData] = useState<Record<string, Record<string, unknown>>>({});
  const [editingSuggestion, setEditingSuggestion] = useState<string | null>(null);
  const [savingTranscript, setSavingTranscript] = useState(false);
  // Sono/humor já registrados no dia do relato, por relato. Falha de busca = sem aviso.
  const [existingTypes, setExistingTypes] = useState<Record<string, LogType[]>>({});
  const checkedReports = useRef<Set<string>>(new Set());

  const { data, loading, error, reload: fetchReports, setData } = useDomainResource(
    (token) => dailyReportApi.list(token, effectiveChildId!),
    [effectiveChildId],
    { errorMessage: t('p1Daily.errLoad'), enabled: !!effectiveChildId },
  );
  const reports = data ?? [];
  const setReports = useCallback(
    (update: (previous: DailyReport[]) => DailyReport[]) => setData((previous) => update(previous ?? [])),
    [setData],
  );

  const pollTimedOut = useTranscriptionPolling(reports, setReports, getTokenRef);

  // Uma vez por relato pronto: vê se já existe sono/humor da criança naquele dia, para avisar antes de duplicar.
  useEffect(() => {
    for (const report of reports) {
      if (report.status !== 'ready' || checkedReports.current.has(report.id)) continue;
      const types = [...new Set(readSuggestedLogs(report).map((s) => s.logType))].filter(
        (type): type is LogType => type === 'sleep' || type === 'mood',
      );
      if (types.length === 0) continue;
      checkedReports.current.add(report.id);
      void (async () => {
        try {
          const token = await getTokenRef.current();
          const dayStart = new Date(`${report.reportDate}T00:00:00`).toISOString();
          const dayEnd = new Date(`${report.reportDate}T23:59:59.999`).toISOString();
          const found = await Promise.all(
            types.map(async (logType) => {
              const page = await logApi.getLogs(token, {
                childId: report.childId,
                logType,
                from: dayStart,
                to: dayEnd,
                limit: 5,
              });
              return (page.data ?? []).length > 0 ? logType : null;
            }),
          );
          setExistingTypes((prev) => ({
            ...prev,
            [report.id]: found.filter((type): type is LogType => type !== null),
          }));
        } catch {
          /* silencioso: sem o aviso, o registro continua possível */
        }
      })();
    }
  }, [reports, getTokenRef]);

  const handleFinishRecording = async (recording: AudioRecording) => {
    const token = await getTokenRef.current();
    const { report, uploadUrl } = await dailyReportApi.create(token, {
      childId: effectiveChildId,
      reportDate: todayLocal(),
      mimeType: recording.mimeType,
      sizeBytes: recording.blob.size,
    });
    await dailyReportApi.uploadAudio(uploadUrl, recording.blob, recording.mimeType);
    const started = await dailyReportApi.startTranscription(token, report.id);
    setReports((prev) => [started, ...prev.filter((r) => r.id !== started.id)]);
    toast.info(t('p1Daily.uploaded'), t('p1Daily.uploadedDesc'));
  };

  const handleRetry = async (report: DailyReport) => {
    setRetrying(report.id);
    try {
      const token = await getTokenRef.current();
      const updated = await dailyReportApi.startTranscription(token, report.id);
      setReports((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    } catch {
      toast.error(t('p1Daily.retryFail'));
    } finally {
      setRetrying(null);
    }
  };

  const handlePlayAudio = async (report: DailyReport) => {
    if (audioUrls[report.id]) return;
    setLoadingAudio(report.id);
    try {
      const token = await getTokenRef.current();
      const { url } = await dailyReportApi.getAudioUrl(token, report.id);
      setAudioUrls((prev) => ({ ...prev, [report.id]: url }));
    } catch {
      toast.error(t('p1Daily.audioFail'));
    } finally {
      setLoadingAudio(null);
    }
  };

  const handleDelete = async (report: DailyReport) => {
    setDeleting(null);
    try {
      const token = await getTokenRef.current();
      await dailyReportApi.remove(token, report.id);
      setReports((prev) => prev.filter((r) => r.id !== report.id));
      toast.success(t('p1Daily.removed'));
    } catch {
      toast.error(t('p1Daily.removeFail'));
    }
  };

  const handleConfirmLog = async (report: DailyReport, suggestion: SuggestedLog, index: number) => {
    const key = `${report.id}:${index}`;
    const payload = {
      childId: report.childId,
      logType: suggestion.logType,
      occurredAt: new Date(`${report.reportDate}T12:00:00`).toISOString(),
      data: (adjustedData[key] ?? suggestion.data ?? {}) as never,
      notes: suggestion.notes ?? null,
    };
    const idempotencyKey = makeIdempotencyKey();
    setSavingLog(key);
    try {
      const outcome = await submit(
        LOG_KIND,
        payload,
        (token) => logApi.createLog(token, payload, { idempotencyKey }),
        { idempotencyKey },
      );
      setSavedLogs((prev) => new Set(prev).add(key));
      setEditingSuggestion((prev) => (prev === key ? null : prev));
      if (outcome.queued) {
        toast.info(t('p1Daily.logQueued'));
      } else {
        toast.success(t('p1Daily.logSaved'));
      }
    } catch {
      toast.error(t('p1Daily.logSaveFail'));
    } finally {
      setSavingLog(null);
    }
  };

  const handleSaveTranscript = async (report: DailyReport, draft: string): Promise<boolean> => {
    const transcript = draft.trim();
    if (!transcript) {
      toast.error(t('p1Daily.transcriptEmpty'));
      return false;
    }
    setSavingTranscript(true);
    try {
      const token = await getTokenRef.current();
      const updated = await dailyReportApi.updateTranscript(token, report.id, transcript);
      setReports((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      const prefix = `${report.id}:`;
      setSavedLogs((prev) => {
        const next = new Set(prev);
        for (const k of next) if (k.startsWith(prefix)) next.delete(k);
        return next;
      });
      setAdjustedData((prev) => {
        const next = { ...prev };
        for (const k of Object.keys(next)) if (k.startsWith(prefix)) delete next[k];
        return next;
      });
      setEditingSuggestion((prev) => (prev?.startsWith(prefix) ? null : prev));
      toast.success(
        updated.structured
          ? t('p1Daily.transcriptUpdated')
          : t('p1Daily.transcriptUpdatedNoSummary'),
      );
      return true;
    } catch {
      toast.error(t('p1Daily.transcriptSaveFail'));
      return false;
    } finally {
      setSavingTranscript(false);
    }
  };

  const todaysReport = reports.find((r) => r.reportDate === todayLocal());


  if (childrenLoaded && !childrenError && children.length === 0) {
    return <NoChildrenPage title={t('p1Daily.title')} subtitle={t('p1Daily.subtitle')} />;
  }
  return (
    <Box>
      <Box mb="6">
        <GumroadHeading level="display-sm" as="h1" style={{ marginBottom: spacing.xs }}>
          {t('p1Daily.title')}
        </GumroadHeading>
        <GumroadText level="body-sm" as="p" color={colors.ink} style={{ opacity: 0.7 }}>
          {t('p1Daily.subtitle')}
        </GumroadText>
      </Box>

      <ChildSelector children={children} selectedChildId={selectedChildId} onChange={setSelectedChildId} loading={!childrenLoaded} />

      {loading ? (
        <section className="vela-paper vela-paper--center">
          <LoadingSpinner size="large" text={t('p1Daily.loadingReports')} />
        </section>
      ) : error ? (
        <ErrorState message={error} onRetry={fetchReports} retryLabel={t('p1Common.retry')} />
      ) : childrenError ? (
        <ErrorState message={childrenError} onRetry={reloadChildren} />
      ) : !childrenLoaded ? null : reports.length === 0 ? (
        <section className="vela-paper vela-paper--center">
          <Flex direction="column" align="center" gap="4">
            <HorizonGlyph size={56} />
            <Box>
              <GumroadHeading level="title-md" as="h3" style={{ marginBottom: spacing.xs }}>
                {t('p1Daily.emptyTitle')}
              </GumroadHeading>
              <GumroadText level="body-sm" as="p" style={{ opacity: 0.7 }}>
                {t('p1Daily.emptyBody')}
              </GumroadText>
            </Box>
            <GumroadButton variant="primary" size="md" onClick={() => setRecorderOpen(true)} disabled={!effectiveChildId}>
              {t('p1Daily.recordToday')}
            </GumroadButton>
          </Flex>
        </section>
      ) : (
        <Flex direction="column" gap="3">
          {reports.map((report) => (
            <DailyReportCard
              key={report.id}
              report={report}
              expanded={expandedId === report.id}
              onToggleExpand={() => setExpandedId((prev) => (prev === report.id ? null : report.id))}
              pollTimedOut={pollTimedOut}
              retrying={retrying === report.id}
              onRetry={() => handleRetry(report)}
              audioUrl={audioUrls[report.id]}
              loadingAudio={loadingAudio === report.id}
              onPlayAudio={() => handlePlayAudio(report)}
              onAudioError={() => {
                setAudioUrls((prev) => {
                  const next = { ...prev };
                  delete next[report.id];
                  return next;
                });
                toast.error(t('p1Daily.audioExpired'));
              }}
              onRequestDelete={() => setDeleting(report)}
              savedLogs={savedLogs}
              existingLogTypes={existingTypes[report.id]}
              savingLogKey={savingLog}
              adjustedData={adjustedData}
              editingSuggestionKey={editingSuggestion}
              onToggleEditSuggestion={(key) => setEditingSuggestion((prev) => (prev === key ? null : key))}
              onAdjustSuggestion={(key, next) => setAdjustedData((prev) => ({ ...prev, [key]: next }))}
              onConfirmLog={(suggestion, index) => handleConfirmLog(report, suggestion, index)}
              onSaveTranscript={(draft) => handleSaveTranscript(report, draft)}
              savingTranscript={savingTranscript}
            />
          ))}
        </Flex>
      )}

      {effectiveChildId && (
        <button
          type="button"
          onClick={() => setRecorderOpen(true)}
          aria-label={t('p1Daily.recordAria')}
          className="vela-daily__fab"
          style={{
            position: 'fixed',
            bottom: 'calc(84px + env(safe-area-inset-bottom, 0px))',
            right: '20px',
            width: '56px',
            height: '56px',
            borderRadius: '9999px',
            backgroundColor: '#FFFFFF',
            color: colors.ink,
            
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 100,
          }}
        >
          <SpeakerLoudIcon width={24} height={24} aria-hidden="true" />
        </button>
      )}

      <DailyReportRecorder
        isOpen={recorderOpen}
        onClose={() => setRecorderOpen(false)}
        onFinish={handleFinishRecording}
        reportDate={todayLocal()}
        replaces={todaysReport ?? null}
      />

      <AlertDialog.Root open={!!deleting} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialog.Content size="2">
          <AlertDialog.Title>{t('p1Daily.deleteTitle')}</AlertDialog.Title>
          <AlertDialog.Description size="2">
            {deleting?.status === 'ready'
              ? t('p1Daily.deleteReady')
              : t('p1Daily.deleteOther')}
          </AlertDialog.Description>
          <Flex gap="3" mt="4" justify="end">
            <AlertDialog.Cancel>
              <GumroadButton variant="secondary" size="sm">{t('p1Daily.cancel')}</GumroadButton>
            </AlertDialog.Cancel>
            <AlertDialog.Action>
              <GumroadButton variant="danger" size="sm" onClick={() => deleting && handleDelete(deleting)}>
                {t('p1Daily.delete')}
              </GumroadButton>
            </AlertDialog.Action>
          </Flex>
        </AlertDialog.Content>
      </AlertDialog.Root>
    </Box>
  );
}
